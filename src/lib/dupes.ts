import type { Patient } from './types';

const d10 = (x?: string) => (x || '').replace(/\D/g, '').slice(-10);
const nm = (x?: string) => (x || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Saved patients that may be the same person as a patient about to be added by hand.
    Same 10-digit mobile: listed (a family often shares one phone, so the doctor decides).
    Same name: listed only when the phones do not clearly differ. Never blocks; the caller just asks. */
export function findSimilar<T extends Pick<Patient, 'name' | 'phone'>>(saved: T[], draft: Pick<Patient, 'name' | 'phone'>): { p: T; why: 'phone' | 'name' }[] {
  const ph = d10(draft.phone); const n = nm(draft.name); const out: { p: T; why: 'phone' | 'name' }[] = [];
  for (const p of saved) {
    const pp = d10(p.phone);
    if (ph.length === 10 && pp === ph) out.push({ p, why: 'phone' });
    else if (n && nm(p.name) === n && !(ph.length === 10 && pp.length === 10)) out.push({ p, why: 'name' });
  }
  return out.sort((a, b) => (a.why === b.why ? 0 : a.why === 'phone' ? -1 : 1)).slice(0, 4);
}
