import type { AppSettings, Invoice } from './types';
import { catLabel, lineTotal, totals } from './billing';
import { upiLink, upiQr, validUpi } from './upi';

const rs = (n: number) => 'Rs. ' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const dmy = (d: string) => (d ? new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

/** A5 bill / receipt. Plain and printable: clinic, patient, lines, totals, payments. */
export async function buildBillPdf(inv: Invoice, s: AppSettings): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const W = 148; const M = 10; let y = 14;
  const clinic = s.clinics.find((c) => c.id === (inv.clinicId || s.defaultClinicId)) || s.clinics[0];
  const dn = s.doctor.fullName.trim(); const drName = dn ? (/^dr/i.test(dn) ? dn : 'Dr. ' + dn) : '';
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(clinic?.name || drName || 'Clinic', M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); y += 5;
  if (drName) { doc.text([drName, s.doctor.qualifications].filter(Boolean).join(', '), M, y); y += 4; }
  const addr = [clinic?.address, clinic?.phone && 'Ph: ' + clinic.phone].filter(Boolean).join('  |  ');
  if (addr) { doc.text(doc.splitTextToSize(addr, W - 2 * M), M, y); y += 4; }
  doc.setDrawColor(150); doc.line(M, y, W - M, y); y += 6;
  const t = totals(inv);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(t.due <= 0 && !inv.cancelled ? 'RECEIPT' : 'BILL', M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(`${inv.invNo}   Date: ${dmy(inv.date)}`, W - M, y, { align: 'right' }); y += 6;
  doc.text(`Patient: ${inv.patient.name}${inv.patient.age ? ', ' + inv.patient.age : ''}${inv.patient.sex ? ' / ' + inv.patient.sex : ''}`, M, y); y += 4.5;
  if (inv.patient.pid || inv.patient.phone) { doc.text([inv.patient.pid && 'ID: ' + inv.patient.pid, inv.patient.phone && 'Ph: ' + inv.patient.phone].filter(Boolean).join('   '), M, y); y += 4.5; }
  y += 2; doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5);
  doc.text('Item', M, y); doc.text('Qty', 92, y, { align: 'right' }); doc.text('Rate', 112, y, { align: 'right' }); doc.text('Amount', W - M, y, { align: 'right' });
  y += 2; doc.line(M, y, W - M, y); y += 4.5; doc.setFont('helvetica', 'normal');
  for (const l of inv.lines.filter((x) => x.name.trim() || x.rate)) {
    const nm = doc.splitTextToSize(`${l.name || catLabel(l.cat)}`, 70);
    doc.text(nm, M, y); doc.text(String(l.qty), 92, y, { align: 'right' }); doc.text(rs(l.rate), 112, y, { align: 'right' }); doc.text(rs(lineTotal(l)), W - M, y, { align: 'right' });
    y += 4.4 * nm.length + 0.8; if (y > 170) { doc.addPage(); y = 14; }
  }
  doc.line(M, y, W - M, y); y += 5;
  const row = (a: string, b: string, bold = false) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.text(a, 92, y, { align: 'right' }); doc.text(b, W - M, y, { align: 'right' }); y += 4.8; };
  if (inv.discount > 0) { row('Subtotal', rs(t.sub)); row('Discount', '- ' + rs(inv.discount)); }
  row('Total', rs(t.total), true);
  for (const p of inv.payments) row(`${p.amount < 0 ? 'Refunded' : 'Paid'} (${p.mode}, ${dmy(p.date)})`, rs(Math.abs(p.amount)));
  row(t.due > 0 ? 'Balance due' : t.due < 0 ? 'To refund' : 'Balance', rs(Math.abs(t.due)), true);
  if (!inv.cancelled && t.due > 0 && validUpi(s.upiId || '')) {
    try {
      const id = (s.upiId || '').trim();
      const img = await upiQr(upiLink({ id, name: clinic?.name || drName, amount: t.due, note: inv.invNo || 'Bill' }), 300);
      if (y > 160) { doc.addPage(); y = 14; }
      y += 2; doc.addImage(img, 'PNG', M, y, 28, 28);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('Pay by UPI', M + 32, y + 8);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(`Scan with any UPI app, or pay to ${id}`, M + 32, y + 13);
      doc.text(`Amount: ${rs(t.due)}`, M + 32, y + 18); y += 30;
    } catch { /* the bill still prints without the QR */ }
  }
  if (inv.cancelled) { doc.setTextColor(200, 30, 30); doc.setFontSize(18); doc.text('CANCELLED', W / 2, 100, { align: 'center', angle: 25 }); doc.setTextColor(0); }
  doc.setFontSize(7.5); doc.setTextColor(120); doc.text('Computer generated bill.', M, 200); doc.setTextColor(0);
  return doc.output('blob');
}
