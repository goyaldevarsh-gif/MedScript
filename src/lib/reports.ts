import type { Prescription, RepItem } from './types';

export type RepKind = RepItem['kind'];
export const REP_KINDS: { k: RepKind; l: string }[] = [
  { k: 'xray', l: 'X-ray' }, { k: 'mri', l: 'MRI' }, { k: 'ct', l: 'CT' }, { k: 'usg', l: 'USG' }, { k: 'blood', l: 'Blood' }, { k: 'other', l: 'Other' },
];
export const repLabel = (k: RepKind) => REP_KINDS.find((x) => x.k === k)?.l || 'Report';

/** one-tap finding phrases, added to the text */
export const FINDINGS: Record<Exclude<RepKind, 'blood'>, string[]> = {
  xray: ['No fracture seen', 'Fracture line seen', 'Joint space reduced', 'Osteophytes', 'Alignment normal', 'Callus formation', 'Union seen', 'Implant in situ, position good', 'Soft tissue swelling', 'Osteopenia', 'KL grade 1', 'KL grade 2', 'KL grade 3', 'KL grade 4'],
  mri: ['ACL tear', 'Partial ACL tear', 'Medial meniscus tear', 'Lateral meniscus tear', 'Cartilage damage', 'Bone marrow oedema', 'Joint effusion', 'Rotator cuff tear', 'Disc bulge', 'Nerve root compression', 'No significant abnormality'],
  ct: ['Fracture comminuted', 'Intra-articular extension', 'Displacement', 'Union seen', 'Non-union', 'No significant abnormality'],
  usg: ['Effusion', 'Tendon thickening', 'Partial tear', 'Full thickness tear', 'Collection', 'No significant abnormality'],
  other: [],
};

type Sex = string | undefined;
export interface Blood { k: string; name: string; unit: string; lo?: number; hi?: number; mlo?: number; mhi?: number; flo?: number; fhi?: number }
/** typical adult ranges. The lab's own range may differ, so the doctor always has the last word. */
export const BLOOD: Blood[] = [
  { k: 'hb', name: 'Hb', unit: 'g/dL', mlo: 13, mhi: 17, flo: 12, fhi: 15 },
  { k: 'tlc', name: 'TLC', unit: '/cmm', lo: 4000, hi: 11000 },
  { k: 'esr', name: 'ESR', unit: 'mm/hr', mhi: 15, fhi: 20, lo: 0 },
  { k: 'crp', name: 'CRP', unit: 'mg/L', lo: 0, hi: 6 },
  { k: 'uric', name: 'Uric acid', unit: 'mg/dL', mlo: 3.5, mhi: 7.2, flo: 2.6, fhi: 6 },
  { k: 'vitd', name: 'Vit D', unit: 'ng/mL', lo: 30, hi: 100 },
  { k: 'b12', name: 'B12', unit: 'pg/mL', lo: 200, hi: 900 },
  { k: 'ca', name: 'Calcium', unit: 'mg/dL', lo: 8.5, hi: 10.5 },
  { k: 'hba1c', name: 'HbA1c', unit: '%', lo: 0, hi: 5.6 },
  { k: 'ra', name: 'RA factor', unit: 'IU/mL', lo: 0, hi: 14 },
  { k: 'creat', name: 'Creatinine', unit: 'mg/dL', mlo: 0.7, mhi: 1.3, flo: 0.6, fhi: 1.1 },
];
export const bloodOf = (k: string) => BLOOD.find((b) => b.k === k);

const isF = (sex: Sex) => /^f/i.test((sex || '').trim());
function range(b: Blood, sex: Sex): { lo?: number; hi?: number } {
  const f = isF(sex);
  const lo = (f ? b.flo : b.mlo) ?? b.lo; const hi = (f ? b.fhi : b.mhi) ?? b.hi;
  return { lo, hi };
}
const num = (v: string | undefined) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : NaN; };

export type Flag = 'low' | 'high' | 'ok' | '';
export function flagOf(k: string, val: string | undefined, sex: Sex): Flag {
  const b = bloodOf(k); const n = num(val); if (!b || Number.isNaN(n)) return '';
  const { lo, hi } = range(b, sex);
  if (lo !== undefined && lo > 0 && n < lo) return 'low';
  if (hi !== undefined && n > hi) return 'high';
  return 'ok';
}
export const flagWord = (f: Flag) => (f === 'low' ? 'Low' : f === 'high' ? 'High' : '');
export function rangeText(k: string, sex: Sex): string {
  const b = bloodOf(k); if (!b) return '';
  const { lo, hi } = range(b, sex);
  if (lo !== undefined && lo > 0 && hi !== undefined) return `${lo}-${hi}`;
  if (hi !== undefined) return `up to ${hi}`;
  if (lo !== undefined) return `above ${lo}`;
  return '';
}

/** "Hb 10.2 g/dL (Low), ESR 40 (High), CRP 3" */
export function bloodLine(vals: Record<string, string> | undefined, sex: Sex): string {
  return BLOOD.filter((b) => (vals?.[b.k] ?? '').trim() !== '').map((b) => {
    const v = vals![b.k].trim(); const w = flagWord(flagOf(b.k, v, sex));
    return `${b.name} ${v} ${b.unit}${w ? ` (${w})` : ''}`;
  }).join(', ');
}
/** one short line: "Low: Hb, Vit D. High: ESR. Rest normal." */
export function bloodSummary(vals: Record<string, string> | undefined, sex: Sex): string {
  const done = BLOOD.filter((b) => (vals?.[b.k] ?? '').trim() !== '' && flagOf(b.k, vals![b.k], sex));
  if (!done.length) return '';
  const names = (f: Flag) => done.filter((b) => flagOf(b.k, vals![b.k], sex) === f).map((b) => b.name);
  const low = names('low'); const high = names('high'); const ok = names('ok');
  const parts = [low.length ? `Low: ${low.join(', ')}.` : '', high.length ? `High: ${high.join(', ')}.` : ''].filter(Boolean);
  if (!parts.length) return 'All values in the usual range.';
  return `${parts.join(' ')}${ok.length ? ' Rest in the usual range.' : ''}`;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dateShort(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return '';
  return `${+m[3]} ${MON[+m[2] - 1] || ''}`;
}
export const hasRep = (r?: RepItem) => !!r && (r.text.trim() !== '' || Object.values(r.vals || {}).some((v) => String(v).trim() !== ''));

/** text of one report: blood numbers first, then what the doctor wrote */
export function repText(r: RepItem, sex: Sex): string {
  const body = [r.kind === 'blood' ? bloodLine(r.vals, sex) : '', r.text.trim()].filter(Boolean).join('. ');
  if (!body) return '';
  return `${repLabel(r.kind)}${r.date ? ` ${dateShort(r.date)}` : ''}: ${body}`;
}
export function repsText(rx: Pick<Prescription, 'reports' | 'patient'>): string {
  return (rx.reports?.items || []).filter(hasRep).map((r) => repText(r, rx.patient?.sex)).filter(Boolean).join('\n');
}

export interface BloodChange { name: string; unit: string; from: number; to: number; trend: 'better' | 'same' | 'worse'; at: string }
const dist = (b: Blood, sex: Sex, n: number) => { const { lo, hi } = range(b, sex); if (lo !== undefined && lo > 0 && n < lo) return lo - n; if (hi !== undefined && n > hi) return n - hi; return 0; };
/** compare this visit's blood values with the most recent earlier report that has the same test */
export function compareBlood(cur: RepItem | undefined, earlier: { date: string; vals?: Record<string, string> }[], sex: Sex): BloodChange[] {
  if (!cur || cur.kind !== 'blood') return [];
  const out: BloodChange[] = [];
  for (const b of BLOOD) {
    const to = num(cur.vals?.[b.k]); if (Number.isNaN(to)) continue;
    const prev = earlier.find((e) => !Number.isNaN(num(e.vals?.[b.k]))); if (!prev) continue;
    const from = num(prev.vals?.[b.k]); const d0 = dist(b, sex, from); const d1 = dist(b, sex, to);
    const trend = d1 < d0 ? 'better' : d1 > d0 ? 'worse' : 'same';
    out.push({ name: b.name, unit: b.unit, from, to, trend, at: dateShort(prev.date) });
  }
  return out;
}
