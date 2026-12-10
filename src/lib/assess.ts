import type { Assessment, Prescription, Side } from './types';

export const UL: [string, string][] = [['C5', 'Shoulder abd'], ['C6', 'Elbow flex / wrist ext'], ['C7', 'Elbow ext / wrist flex'], ['C8', 'Finger flex'], ['T1', 'Finger abd']];
export const LL: [string, string][] = [['L2', 'Hip flex'], ['L3', 'Knee ext'], ['L4', 'Ankle DF'], ['L5', 'EHL'], ['S1', 'Plantar flex']];
export const DIGITS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
export const GRADES = ['5', '4', '3', '2', '1', '0'];
export const SENS = ['N', 'R', 'A']; // Normal / Reduced / Absent
export const SENS_WORD: Record<string, string> = { N: 'normal', R: 'reduced', A: 'absent' };
export const SCORES = ['Oxford Knee', 'KOOS', 'IKDC', 'Lysholm', 'Harris Hip', 'Oxford Hip', 'DASH', 'QuickDASH', 'PRWE', 'Constant-Murley', 'ASES', 'AOFAS', 'Oswestry (ODI)', 'Tegner'];

/** next value in the list; after the last it goes back to empty ("not assessed") */
export function cycle(cur: string | undefined, list: string[]): string {
  if (!cur) return list[0];
  const i = list.indexOf(cur);
  return i < 0 || i === list.length - 1 ? '' : list[i + 1];
}
export const sidesFor = (s: Side | undefined): ('R' | 'L')[] => (s === 'Right' ? ['R'] : s === 'Left' ? ['L'] : ['R', 'L']);
export const guessLimb = (txt: string): 'upper' | 'lower' => (/shoulder|clavic|humer|elbow|forearm|radius|ulna|wrist|scaph|carpal|hand|finger|thumb|metacarp|phalan|cervical|brachial|colles|rotator|supracondylar/i.test(txt) ? 'upper' : 'lower');

const ymd = (d: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : NaN; };
/** days since surgery on the given moment; null when no valid date */
export function podOn(date: string | undefined, at: number): number | null {
  const t = date ? ymd(date) : NaN; if (isNaN(t)) return null;
  const a = new Date(at); return Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() - t) / 86400000);
}
export function surgeryLine(a: Assessment | undefined, at: number): string {
  const s = a?.surgery; if (!s || (!s.what.trim() && !s.date)) return '';
  const n = podOn(s.date, at); const dt = s.date ? new Date(ymd(s.date)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const pod = n === null ? '' : n < 0 ? `${-n} days to surgery` : n === 0 ? 'Day of surgery' : n < 14 ? `POD ${n}` : n < 84 ? `POD ${n} (${Math.floor(n / 7)} wk)` : `POD ${n} (${Math.floor(n / 30.4)} mo)`;
  return [pod, [s.what.trim(), dt && `on ${dt}`, s.implant?.trim() && `(${s.implant.trim()})`].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
}

export const hasFindings = (a?: Assessment) => !!a && [a.motor, a.sens, a.twopd].some((m) => m && Object.values(m).some(Boolean)) || (a?.vas != null) || !!a?.score?.value?.trim();
export const hasAssess = (a?: Assessment) => hasFindings(a) || !!(a?.surgery && (a.surgery.what.trim() || a.surgery.date));

/** one readable line: abnormal things first, normal results kept short */
export function assessText(a: Assessment | undefined, at: number, sides: ('R' | 'L')[] = ['R', 'L']): string {
  if (!a) return '';
  const out: string[] = []; const sl = surgeryLine(a, at); if (sl) out.push(sl);
  const lab = (sd: 'R' | 'L') => (sd === 'R' ? 'Rt' : 'Lt');
  const used = sides.filter((sd) => Object.keys({ ...a.motor, ...a.sens, ...a.twopd }).some((k) => k.endsWith('-' + sd) && (a.motor?.[k] || a.sens?.[k] || a.twopd?.[k])));
  const many = used.length > 1;
  for (const sd of used) {
    const pre = many ? lab(sd) + ' ' : '';
    const m = Object.entries(a.motor || {}).filter(([k, v]) => v && k.endsWith('-' + sd)).map(([k, v]) => [k.slice(0, -2), v] as const);
    if (m.length) { const bad = m.filter(([, v]) => v !== '5'); out.push(!bad.length ? `${pre}power 5/5 (${m.map((x) => x[0]).join(', ')})` : `${pre}power ${bad.map(([c, v]) => `${c} ${v}/5`).join(', ')}${m.length > bad.length ? ' (others 5/5)' : ''}`); }
    const se = Object.entries(a.sens || {}).filter(([k, v]) => v && k.endsWith('-' + sd)).map(([k, v]) => [k.slice(0, -2), v] as const);
    if (se.length) { const bad = se.filter(([, v]) => v !== 'N'); out.push(!bad.length ? `${pre}sensation intact` : `${pre}sensation ${bad.map(([c, v]) => `${c} ${SENS_WORD[v]}`).join(', ')}`); }
    const tp = Object.entries(a.twopd || {}).filter(([k, v]) => v?.trim() && k.endsWith('-' + sd)).map(([k, v]) => `${k.slice(0, -2)} ${v.trim()}`);
    if (tp.length) out.push(`${pre}2PD ${tp.join(', ')} mm`);
  }
  if (a.vas != null) out.push(`VAS ${a.vas}/10`);
  if (a.score?.value?.trim()) out.push(`${a.score.name || 'Score'} ${a.score.value.trim()}`);
  return out.join('; ');
}
export const rxAssessText = (rx: Prescription, at: number) => assessText(rx.assess, at, sidesFor(rx.clinical.side));
