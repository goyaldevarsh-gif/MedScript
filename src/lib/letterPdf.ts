import type { DoctorSnapshot } from './types';
import { imageSize } from './imaging';
import { phoneList } from './phone';

const NAVY: [number, number, number] = [16, 36, 58];
const TEAL: [number, number, number] = [58, 134, 200];
const GREY: [number, number, number] = [90, 100, 115];
const clean = (s: string) => (s || '').replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF–—‘’“”•…]/g, '');
const drName = (n: string) => (!n.trim() ? '' : /^dr\.?\s/i.test(n) ? n.trim() : 'Dr. ' + n.trim());

export interface LetterPdfIn { snap: DoctorSnapshot; title: string; paragraphs: string[]; dateText: string; patientLine: string; letterhead?: boolean }
/** A one-page letter on the doctor's own header (or blank space for a pre-printed letterhead), with signature and stamp. */
export async function buildLetterPdf(i: LetterPdfIn): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const { snap } = i; const clinic = snap.clinic; const PW = 210, PH = 297, M = 18, CW = PW - 2 * M;
  doc.setProperties({ title: i.title, author: drName(snap.doctor.fullName) || 'MedScript', creator: 'MedScript' });
  const lhCfg = clinic.letterhead; const on = i.letterhead ?? lhCfg?.on;
  const LH = on && lhCfg ? { top: Math.min(90, Math.max(0, lhCfg.top)), bottom: Math.min(60, Math.max(0, lhCfg.bottom)) } : null;
  const font = (st: 'normal' | 'bold' | 'italic', sz: number, col: [number, number, number] = NAVY) => { doc.setFont('helvetica', st); doc.setFontSize(sz); doc.setTextColor(col[0], col[1], col[2]); };
  const wrap = (t: string, w: number) => doc.splitTextToSize(clean(t), w) as string[];
  let y = 0;
  if (LH) y = LH.top + 4;
  else {
    doc.setFillColor(...NAVY); doc.rect(0, 0, PW, 1.6, 'F'); doc.setFillColor(...TEAL); doc.rect(0, 1.6, PW, 0.8, 'F');
    const dP = phoneList(snap.doctor.phone, snap.doctor.morePhones); const cP = phoneList(clinic.phone, clinic.morePhones);
    let lx = M, ly = 11, hLogo = 0;
    if (snap.layout && clinic.logo) {
      try { const sz = await imageSize(clinic.logo); const box = { w: 34, h: 22 }; const k = Math.min(box.w / sz.w, box.h / sz.h); doc.addImage(clinic.logo, 'PNG', M, 11 + (box.h - sz.h * k) / 2, sz.w * k, sz.h * k, undefined, 'FAST'); lx = M + box.w + 4; hLogo = box.h; } catch { /* an unreadable logo must not stop the letter */ }
    }
    if (clinic.name) { font('bold', 12.5); wrap(clinic.name, 84 - (lx - M)).forEach((l) => { doc.text(l, lx, ly + 4.6); ly += 5.2; }); }
    font('normal', 8.4, GREY); if (cP.length) { doc.text(cP.join('  |  '), lx, ly + 4); ly += 4; } if (clinic.email) { doc.text(clean(clinic.email), lx, ly + 4); ly += 4; }
    let ry = 11;
    const right = (t: string, st: 'bold' | 'normal', sz: number, col: [number, number, number], gap: number) => { font(st, sz, col); wrap(t, 90).forEach((l) => doc.text(l, PW - M, ry + sz * 0.3528 * 0.9, { align: 'right' })); ry += gap; };
    right(drName(snap.doctor.fullName) || 'Doctor name not set', 'bold', 16, NAVY, 7);
    if (snap.doctor.qualifications) right(snap.doctor.qualifications, 'normal', 9, [70, 82, 100], 4.4);
    if (snap.doctor.specialty) right(snap.doctor.specialty, 'bold', 8, TEAL, 4.4);
    if (snap.doctor.regNo) right(`Reg. No. ${snap.doctor.regNo}${snap.doctor.regCouncil ? ' (' + snap.doctor.regCouncil + ')' : ''}`, 'bold', 8.6, NAVY, 4.4);
    if (dP.length) right(dP.join('  |  '), 'normal', 8.6, GREY, 4.4);
    y = Math.max(ly, ry, 11 + hLogo) + 2; doc.setDrawColor(...TEAL); doc.setLineWidth(0.5); doc.line(M, y, PW - M, y); y += 9;
    if (clinic.address) { font('normal', 8, GREY); const ad = wrap(clinic.address, CW); ad.forEach((l, n) => doc.text(l, PW / 2, PH - 8 - (ad.length - 1 - n) * 3.6, { align: 'center' })); }
  }
  // title and date
  font('bold', 14); doc.text(clean(i.title), PW / 2, y + 4, { align: 'center' }); const tw = doc.getTextWidth(clean(i.title)); doc.setDrawColor(...NAVY); doc.setLineWidth(0.3); doc.line(PW / 2 - tw / 2, y + 5.6, PW / 2 + tw / 2, y + 5.6); y += 12;
  font('normal', 10.5); doc.text(`Date: ${i.dateText}`, PW - M, y, { align: 'right' });
  if (i.patientLine) { font('bold', 10.5); doc.text(clean(i.patientLine), M, y); } y += 10;
  // body
  for (const p of i.paragraphs) { font('normal', 11.5); for (const ln of wrap(p, CW)) { doc.text(ln, M, y); y += 6.4; } y += 3.4; }
  // signature and stamp
  y = Math.max(y + 12, 0); const bottom = PH - (LH ? Math.max(8, LH.bottom) + 6 : 18);
  if (y > bottom - 34) y = Math.max(y, bottom - 34);
  const sx = PW - M - 62; let sy = y;
  const sig = snap.signature; const sealUrl = snap.seal.mode === 'uploaded' ? snap.seal.uploaded : snap.seal.mode === 'generated' ? snap.sealDataUrl : '';
  if (sealUrl) { try { const z = await imageSize(sealUrl); const w = Math.min(snap.seal.widthMm || 30, 40), h = w * (z.h / z.w); doc.addImage(sealUrl, 'PNG', M, sy, w, h, undefined, 'FAST'); } catch { /* skip an unreadable stamp */ } }
  if (sig.dataUrl) { try { const z = await imageSize(sig.dataUrl); let w = Math.min(sig.widthMm || 40, 56), h = w * (z.h / z.w); if (h > 20) { h = 20; w = h * (z.w / z.h); } doc.addImage(sig.dataUrl, 'PNG', sx, sy, w, h, undefined, 'FAST'); sy += h; } catch { sy += 14; } } else sy += 14;
  doc.setDrawColor(...GREY); doc.setLineWidth(0.3); doc.line(sx, sy + 1, PW - M, sy + 1);
  font('bold', 10.5); doc.text(clean(drName(snap.doctor.fullName)), sx, sy + 6);
  font('normal', 9, GREY); let ty = sy + 10.4; if (snap.doctor.qualifications) { wrap(snap.doctor.qualifications, 62).forEach((l) => { doc.text(l, sx, ty); ty += 4; }); } if (snap.doctor.regNo) doc.text(clean(`Reg. No. ${snap.doctor.regNo}`), sx, ty);
  return doc.output('blob');
}
