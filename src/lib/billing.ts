import type { InvCat, InvLine, Invoice, InvPayment, Prescription } from './types';
import { uid } from './util';
import { kindLabel } from './procedures';

export const CATS: { k: InvCat; l: string }[] = [
  { k: 'opd', l: 'OPD fee' }, { k: 'medicine', l: 'Medicine' }, { k: 'brace', l: 'Brace / stock item' },
  { k: 'plaster', l: 'Plaster / splint' }, { k: 'procedure', l: 'Procedure' }, { k: 'surgery', l: 'Surgery' }, { k: 'other', l: 'Other' },
];
export const catLabel = (k: InvCat) => CATS.find((c) => c.k === k)?.l || k;
export const MODES: InvPayment['mode'][] = ['Cash', 'UPI', 'Card', 'Other'];
export const inr = (n: number) => '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const lineTotal = (l: InvLine) => (Number(l.qty) || 0) * (Number(l.rate) || 0);

export function totals(inv: Pick<Invoice, 'lines' | 'discount' | 'payments'>) {
  const sub = inv.lines.reduce((a, l) => a + lineTotal(l), 0);
  const total = Math.max(0, sub - (Number(inv.discount) || 0));
  const paid = inv.payments.reduce((a, p) => a + (Number(p.amount) || 0), 0);
  return { sub, total, paid, due: Math.round((total - paid) * 100) / 100 };
}
export type InvStatus = 'cancelled' | 'paid' | 'partial' | 'pending' | 'refund due';
export function statusOf(inv: Invoice): InvStatus {
  if (inv.cancelled) return 'cancelled';
  const t = totals(inv);
  if (t.due < 0) return 'refund due';
  if (t.total === 0 || t.due === 0) return 'paid';
  return t.paid > 0 ? 'partial' : 'pending';
}
/** INV-2612-0007: year+month of the bill date, then a running number that never repeats */
export function nextInvNo(existing: string[], date: string): string {
  const pre = `INV-${date.slice(2, 4)}${date.slice(5, 7)}-`;
  const max = existing.filter((n) => n.startsWith(pre)).reduce((m, n) => Math.max(m, parseInt(n.slice(pre.length), 10) || 0), 0);
  return pre + String(max + 1).padStart(4, '0');
}
export const priceKey = (cat: string, name: string) => `${cat}:${name.trim().toLowerCase()}`;
/** rates the doctor typed earlier, remembered by name so the next bill needs no typing */
export type Prices = Record<string, number>;
/** a clinic can have its own rate for an item; stored as "<clinicId>|<cat:name>" next to the common one */
export const clinicKey = (clinic: string | undefined, k: string) => (clinic ? `${clinic}|${k}` : k);
export const learnPrices = (prices: Prices, lines: InvLine[], clinic?: string): Prices => {
  const out = { ...prices };
  for (const l of lines) if (l.name.trim() && l.rate > 0) { const k = priceKey(l.cat, l.name); const ck = clinicKey(clinic, k); out[clinic && out[ck] !== undefined ? ck : k] = l.rate; }
  return out;
};
/** the name as the doctor typed it, kept next to the rate so the Masters list shows it nicely */
export const learnNames = (names: Record<string, string>, lines: InvLine[]): Record<string, string> => {
  const out = { ...names }; for (const l of lines) if (l.name.trim() && l.rate > 0) out[priceKey(l.cat, l.name)] = l.name.trim(); return out;
};
export const rateFor = (prices: Prices, cat: string, name: string, clinic?: string) => { const k = priceKey(cat, name); return (clinic && prices[clinicKey(clinic, k)]) || prices[k] || 0; };

/** first draft of a bill: OPD fee (new or follow-up) + whatever was done at that visit (plaster, injection, dressing...) */
export function linesFromRx(rx: Prescription | undefined, followUp: boolean, prices: Prices, clinic?: string, free = false): InvLine[] {
  const opdName = followUp ? 'OPD follow-up' : 'OPD consultation (new)';
  const lines: InvLine[] = [{ id: uid(), cat: 'opd', name: opdName, qty: 1, rate: followUp && free ? 0 : rateFor(prices, 'opd', opdName, clinic) }];
  for (const p of rx?.procedures || []) {
    const cat: InvCat = p.kind === 'plaster' ? 'plaster' : 'procedure';
    const name = [kindLabel(p.kind), p.drug || p.site].filter(Boolean).join(' - ');
    lines.push({ id: uid(), cat, name, qty: 1, rate: rateFor(prices, cat, name, clinic) });
  }
  return lines;
}

/** The doctor's free follow-up rule: a return visit within `days` days of the last visit (same day counts) carries no OPD fee. 0 or empty = rule off. */
export function isFreeFollowUp(lastVisit: number, thisVisit: number, days?: number): boolean {
  if (!days || days < 1 || !lastVisit || !thisVisit || thisVisit < lastVisit) return false;
  const day = (t: number) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  return Math.round((day(thisVisit) - day(lastVisit)) / 86400000) <= days;
}

/** the WhatsApp line for a bill that still has a balance; the UPI id is added when the doctor has set one */
export function dueMessage(name: string, due: number, invNo: string, date: string, upiId?: string): string {
  return `Hello ${name}, a gentle reminder: balance of ${inr(due)} is pending for ${invNo} (${date}). ${upiId ? `You can pay by UPI to ${upiId}. ` : 'Please pay when you can. '}Thank you.`;
}

/** day-end: money received on a date by mode, plus what was billed that day by category */
export function dayEnd(invs: Invoice[], date: string) {
  const byMode: Record<string, number> = {}; let collected = 0; let billed = 0; const byCat: Partial<Record<InvCat, number>> = {};
  for (const inv of invs) {
    if (inv.cancelled) continue;
    for (const p of inv.payments) if (p.date === date) { byMode[p.mode] = (byMode[p.mode] || 0) + p.amount; collected += p.amount; }
    if (inv.date === date) {
      const t = totals(inv); billed += t.total;
      const f = t.sub ? t.total / t.sub : 1; // discount spread over the lines
      for (const l of inv.lines) byCat[l.cat] = (byCat[l.cat] || 0) + lineTotal(l) * f;
    }
  }
  return { byMode, collected, billed, byCat };
}
/** stock used by a bill, per stock item */
export const stockUse = (inv?: Pick<Invoice, 'lines' | 'cancelled'>): Record<string, number> => {
  const m: Record<string, number> = {}; if (!inv || inv.cancelled) return m;
  for (const l of inv.lines) if (l.stockId) m[l.stockId] = (m[l.stockId] || 0) + (Number(l.qty) || 0); return m;
};

/** numbers for a date range (inclusive, YYYY-MM-DD): billed by bill date, collected by payment date */
export function rangeReport(invs: Invoice[], from: string, to: string, refOf: (patientId: string) => string = () => '') {
  const byCat: Partial<Record<InvCat, number>> = {}; const byMode: Record<string, number> = {}; const byRef: Record<string, number> = {};
  let billed = 0, collected = 0, due = 0, count = 0;
  for (const inv of invs) {
    if (inv.cancelled) continue;
    for (const p of inv.payments) if (p.date >= from && p.date <= to) { byMode[p.mode] = (byMode[p.mode] || 0) + p.amount; collected += p.amount; }
    if (inv.date < from || inv.date > to) continue;
    const t = totals(inv); billed += t.total; count++; if (t.due > 0) due += t.due;
    const f = t.sub ? t.total / t.sub : 1;
    for (const l of inv.lines) byCat[l.cat] = (byCat[l.cat] || 0) + lineTotal(l) * f;
    const r = refOf(inv.patientId).trim() || 'Not noted'; byRef[r] = (byRef[r] || 0) + t.total;
  }
  return { billed, collected, due, count, byCat, byMode, byRef };
}

/** common items to price in one go (name, category) so nobody types the usual list from scratch */
export const PRESET_FEES: [InvCat, string][] = [
  ['opd', 'OPD consultation (new)'], ['opd', 'OPD follow-up'],
  ['plaster', 'POP below knee'], ['plaster', 'POP above knee'], ['plaster', 'POP forearm slab'], ['plaster', 'POP back slab'], ['plaster', 'POP cast (full arm)'],
  ['brace', 'Knee brace'], ['brace', 'Ankle brace'], ['brace', 'Wrist splint'], ['brace', 'Cervical collar'], ['brace', 'LS belt'], ['brace', 'Arm pouch'],
  ['procedure', 'Dressing'], ['procedure', 'Suturing'], ['procedure', 'Suture removal'], ['procedure', 'Intra-articular injection'], ['procedure', 'Joint aspiration'], ['procedure', 'PRP injection'],
];
