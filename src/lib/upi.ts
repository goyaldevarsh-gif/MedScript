/* Pay-by-scan. A plain UPI link (no payment gateway): the patient's own UPI app opens with the amount filled, and the money goes straight
   to the doctor's account. MedScript cannot see whether the patient paid, so the doctor still taps "Received" on the bill. */
export const UPI_RE = /^[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9]{1,31}$/i;
export const validUpi = (id: string) => UPI_RE.test((id || '').trim());

export function upiLink(o: { id: string; name?: string; amount?: number; note?: string }): string {
  const q: string[] = [`pa=${encodeURIComponent(o.id.trim())}`];
  const pn = (o.name || '').replace(/[^\w .&'-]/g, '').trim().slice(0, 40); if (pn) q.push(`pn=${encodeURIComponent(pn)}`);
  if (o.amount && o.amount > 0) q.push(`am=${(Math.round(o.amount * 100) / 100).toFixed(2)}`);
  q.push('cu=INR');
  const tn = (o.note || '').replace(/[^\w .-]/g, '').trim().slice(0, 40); if (tn) q.push(`tn=${encodeURIComponent(tn)}`);
  return `upi://pay?${q.join('&')}`;
}

/** the QR picture (data URL) for a UPI link */
export async function upiQr(link: string, size = 320): Promise<string> {
  const QR = await import('qrcode');
  return QR.toDataURL(link, { width: size, margin: 1, errorCorrectionLevel: 'M' });
}
