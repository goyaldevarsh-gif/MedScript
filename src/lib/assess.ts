import type { Assessment, Prescription, Side } from './types';

export const UL: [string, string][] = [['C5', 'Shoulder abd'], ['C6', 'Elbow flex / wrist ext'], ['C7', 'Elbow ext / wrist flex'], ['C8', 'Finger flex'], ['T1', 'Finger abd']];
export const LL: [string, string][] = [['L2', 'Hip flex'], ['L3', 'Knee ext'], ['L4', 'Ankle DF'], ['L5', 'EHL'], ['S1', 'Plantar flex']];
/** Single muscles, grouped by nerve, for the hand: only the ones tapped are added to the card. */
export const MUSCLES: Record<string, [string, string][]> = {
  Median: [['FPL', 'Thumb IP flex'], ['FDP II', 'Index DIP flex'], ['FDP III', 'Middle DIP flex'], ['FDS', 'PIP flex'], ['APB', 'Thumb abd'], ['Opponens', 'Thumb opp']],
  Ulnar: [['FDP IV', 'Ring DIP flex'], ['FDP V', 'Little DIP flex'], ['FDI', 'Index abd'], ['Adductor pollicis', 'Thumb add (Froment)'], ['ADM', 'Little abd'], ['Interossei', 'Finger add/abd']],
  Radial: [['EPL', 'Thumb ext'], ['EIP', 'Index ext'], ['EDC', 'Finger MCP ext'], ['ECRL/B', 'Wrist ext'], ['APL/EPB', 'Thumb abd/ext'], ['Brachioradialis', 'Elbow flex']],
};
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
/** Which body region the diagnosis is about, so the assessment card shows only what that region needs. */
export type Region = 'hand' | 'shoulder' | 'elbow' | 'hip' | 'knee' | 'foot' | 'spine' | 'other';
export type Sec = 'motor' | 'sens' | 'twopd' | 'score' | 'surgery';
export interface Preset { label: string; limb: 'upper' | 'lower'; rows?: string[]; sec: Sec[]; score?: string }
export const PRESETS: Record<Region, Preset> = {
  hand: { label: 'Hand / wrist', limb: 'upper', rows: ['C6', 'C7', 'C8', 'T1'], sec: ['twopd'], score: 'QuickDASH' },
  shoulder: { label: 'Shoulder', limb: 'upper', rows: ['C5', 'C6', 'C7'], sec: ['motor'], score: 'Constant-Murley' },
  elbow: { label: 'Elbow / arm', limb: 'upper', rows: ['C5', 'C6', 'C7', 'C8'], sec: ['motor'], score: 'DASH' },
  hip: { label: 'Hip / pelvis', limb: 'lower', rows: ['L2', 'L3', 'L4'], sec: ['motor'], score: 'Harris Hip' },
  knee: { label: 'Knee', limb: 'lower', rows: ['L2', 'L3', 'L4'], sec: ['motor'], score: 'Oxford Knee' },
  foot: { label: 'Leg / ankle / foot', limb: 'lower', rows: ['L4', 'L5', 'S1'], sec: ['motor'], score: 'AOFAS' },
  spine: { label: 'Spine', limb: 'lower', sec: ['motor', 'sens'], score: 'Oswestry (ODI)' },
  other: { label: 'General', limb: 'lower', sec: [] },
};
export function regionOf(txt: string): Region {
  const t = txt.toLowerCase();
  if (/spine|cervical|lumbar|disc|vertebr|sciatica|radiculo|myelopath|spondyl/.test(t)) return 'spine';
  if (/shoulder|clavic|rotator|acromio|glenoh|proximal humer|ac joint/.test(t)) return 'shoulder';
  if (/hand|finger|thumb|metacarp|phalan|wrist|scaph|carpal|colles|distal radius|trigger|dupuytren|mallet|de quervain/.test(t)) return 'hand';
  if (/elbow|forearm|humer|radius|ulna|olecranon|supracondylar|brachial/.test(t)) return 'elbow';
  if (/hip|femoral neck|intertroch|acetab|pelvi|femur|trochant|thr\b/.test(t)) return 'hip';
  if (/knee|patell|plateau|acl|pcl|menisc|condyl|tkr|tka|quadricep/.test(t)) return 'knee';
  if (/ankle|foot|calcan|talus|talar|toe|metatars|achilles|malleol|pilon|tibia|fibula|leg|plantar/.test(t)) return 'foot';
  return 'other';
}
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

export const ROM_MOVES: Record<Region, string[]> = {
  hand: ['Wrist flexion', 'Wrist extension', 'Finger TAM'], shoulder: ['Shoulder flexion', 'Abduction', 'External rotation', 'Internal rotation'], elbow: ['Elbow flexion', 'Elbow extension', 'Supination', 'Pronation'],
  hip: ['Hip flexion', 'Abduction', 'Internal rotation', 'External rotation'], knee: ['Knee flexion', 'Knee extension'], foot: ['Ankle dorsiflexion', 'Plantarflexion'],
  spine: ['Lumbar flexion', 'Lumbar extension'], other: ['Flexion', 'Extension'],
};
export const romClean = (a?: Assessment) => (a?.rom || []).filter((r) => r.move.trim() && r.deg.trim());
export const hasFindings = (a?: Assessment) => !!a && romClean(a).length > 0 || !!a && [a.motor, a.sens, a.twopd].some((m) => m && Object.values(m).some(Boolean)) || (a?.vas != null) || !!a?.score?.value?.trim();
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
  const rm = romClean(a); if (rm.length) out.push(`ROM ${rm.map((r) => `${r.move.trim()} ${r.deg.trim()}°`).join(', ')}`);
  if (a.vas != null) out.push(`VAS ${a.vas}/10`);
  if (a.score?.value?.trim()) out.push(`${a.score.name || 'Score'} ${a.score.value.trim()}`);
  return out.join('; ');
}
export const rxAssessText = (rx: Prescription, at: number) => assessText(rx.assess, at, sidesFor(rx.clinical.side));
