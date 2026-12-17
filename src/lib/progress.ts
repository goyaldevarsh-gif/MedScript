import type { Assessment, Prescription } from './types';
import { visitTs } from './followup';
import { romClean } from './assess';

/** scores where a LOWER number means better (disability / pain indices); every other listed score is higher-is-better */
const LOWER_BETTER = /dash|prwe|oswestry|odi/i;
export type Trend = 'better' | 'same' | 'worse';
export interface Change { label: string; from: number; to: number; diff: number; trend: Trend; at: number; unit?: string }

const num = (v?: string) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const trendOf = (diff: number, lowerBetter: boolean): Trend => (diff === 0 ? 'same' : (diff < 0) === lowerBetter ? 'better' : 'worse');
const fin = (r: Prescription) => r.status === 'final';

/** Compares this visit with the latest earlier visit that has the SAME measure (pain VAS, or the same named score). Nothing is returned when only one visit has it. */
export function compareVisit(cur: Assessment | undefined, others: Prescription[], now: number, selfId?: string): Change[] {
  const out: Change[] = []; if (!cur) return out;
  const before = others.filter((r) => fin(r) && r.id !== selfId && visitTs(r) < now).sort((a, b) => visitTs(b) - visitTs(a));
  if (cur.vas != null) { const p = before.find((r) => r.assess?.vas != null); if (p) { const d = cur.vas - p.assess!.vas!; out.push({ label: 'Pain (VAS)', from: p.assess!.vas!, to: cur.vas, diff: d, trend: trendOf(d, true), at: visitTs(p) }); } }
  for (const m of romClean(cur)) { const k = m.move.trim().toLowerCase(); const cd = num(m.deg); if (cd == null) continue; const p = before.find((r) => romClean(r.assess).some((x) => x.move.trim().toLowerCase() === k && num(x.deg) != null)); if (p) { const pd = num(romClean(p.assess).find((x) => x.move.trim().toLowerCase() === k)!.deg)!; const d = cd - pd; out.push({ label: m.move.trim() + ' ROM', from: pd, to: cd, diff: d, trend: trendOf(d, false), at: visitTs(p), unit: '°' }); } }
  const nm = cur.score?.name?.trim().toLowerCase(); const cv = num(cur.score?.value);
  if (nm && cv != null) { const p = before.find((r) => r.assess?.score?.name?.trim().toLowerCase() === nm && num(r.assess.score.value) != null); if (p) { const pv = num(p.assess!.score!.value)!; const d = cv - pv; out.push({ label: cur.score!.name.trim(), from: pv, to: cv, diff: d, trend: trendOf(d, LOWER_BETTER.test(nm)), at: visitTs(p) }); } }
  return out;
}

/** Trend lines over all visits of a patient (oldest to newest): VAS, and the most recent score that has at least two readings. */
export function seriesOf(rxs: Prescription[]): { label: string; values: number[] }[] {
  const f = rxs.filter(fin).sort((a, b) => visitTs(a) - visitTs(b)); const out: { label: string; values: number[] }[] = [];
  const v = f.map((r) => r.assess?.vas).filter((x): x is number => x != null); if (v.length >= 2) out.push({ label: 'Pain (VAS)', values: v });
  const last = [...f].reverse().find((r) => r.assess?.score?.name?.trim()); const nm = last?.assess?.score?.name.trim().toLowerCase();
  if (nm) { const s = f.filter((r) => r.assess?.score?.name?.trim().toLowerCase() === nm).map((r) => num(r.assess!.score!.value)).filter((x): x is number => x != null); if (s.length >= 2) out.push({ label: last!.assess!.score!.name.trim(), values: s }); }
  return out;
}
