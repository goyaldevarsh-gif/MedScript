/** Ortho OPD scores. Plain formulas with the working shown. Inputs outside the usual range return null so nothing wrong is ever added to a note. */
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const ok = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi;

export type Activity = { v: number; band: string };
const dasBand = (v: number): string => (v < 2.6 ? 'Remission' : v <= 3.2 ? 'Low disease activity' : v <= 5.1 ? 'Moderate disease activity' : 'High disease activity');

/** DAS28 with ESR: tender joints (0-28), swollen joints (0-28), ESR mm/h, patient global health 0-100 */
export function das28Esr(tjc: number, sjc: number, esr: number, gh: number): Activity | null {
  if (!(ok(tjc, 0, 28) && ok(sjc, 0, 28) && ok(esr, 1, 200) && ok(gh, 0, 100))) return null;
  const v = r2(0.56 * Math.sqrt(tjc) + 0.28 * Math.sqrt(sjc) + 0.7 * Math.log(esr) + 0.014 * gh); return { v, band: dasBand(v) };
}
/** DAS28 with CRP (mg/L) */
export function das28Crp(tjc: number, sjc: number, crp: number, gh: number): Activity | null {
  if (!(ok(tjc, 0, 28) && ok(sjc, 0, 28) && ok(crp, 0, 500) && ok(gh, 0, 100))) return null;
  const v = r2(0.56 * Math.sqrt(tjc) + 0.28 * Math.sqrt(sjc) + 0.36 * Math.log(crp + 1) + 0.014 * gh + 0.96); return { v, band: dasBand(v) };
}
/** CDAI: tender + swollen joints (0-28 each) + patient global (0-10) + doctor global (0-10). No blood test needed. */
export function cdai(tjc: number, sjc: number, pga: number, dga: number): Activity | null {
  if (!(ok(tjc, 0, 28) && ok(sjc, 0, 28) && ok(pga, 0, 10) && ok(dga, 0, 10))) return null;
  const v = r1(tjc + sjc + pga + dga); return { v, band: v <= 2.8 ? 'Remission' : v <= 10 ? 'Low disease activity' : v <= 22 ? 'Moderate disease activity' : 'High disease activity' };
}

/** Beighton hypermobility: 9 points. Positive from 6 (child), 5 (adult), 4 (over 50). */
export const BEIGHTON = [
  { k: 'pinkyR', l: 'Right little finger bends back past 90°' }, { k: 'pinkyL', l: 'Left little finger bends back past 90°' },
  { k: 'thumbR', l: 'Right thumb touches the forearm' }, { k: 'thumbL', l: 'Left thumb touches the forearm' },
  { k: 'elbR', l: 'Right elbow hyperextends past 10°' }, { k: 'elbL', l: 'Left elbow hyperextends past 10°' },
  { k: 'kneeR', l: 'Right knee hyperextends past 10°' }, { k: 'kneeL', l: 'Left knee hyperextends past 10°' },
  { k: 'palm', l: 'Palms flat on the floor, knees straight' },
] as const;
export function beighton(n: number, ageYears: number): { score: number; cut: number; positive: boolean } | null {
  if (!ok(n, 0, 9)) return null; const cut = ageYears > 0 && ageYears < 18 ? 6 : ageYears > 50 ? 4 : 5; return { score: n, cut, positive: n >= cut };
}

/** Insall-Salvati: patellar tendon length / patella length on a lateral knee X-ray. */
export function insall(tendon: number, patella: number): { v: number; label: string } | null {
  if (!(tendon > 0 && patella > 0 && tendon < 200 && patella < 200)) return null;
  const v = r2(tendon / patella); return { v, label: v < 0.8 ? 'Patella baja (low-riding)' : v > 1.2 ? 'Patella alta (high-riding)' : 'Normal (0.8 to 1.2)' };
}

/** Ottawa ankle and foot rules: does this injury need an X-ray? */
export function ottawaAnkle(a: { ankle: boolean; mid: boolean; lat: boolean; med: boolean; mt5: boolean; nav: boolean; cant: boolean }): { xray: string[]; text: string } {
  const xray: string[] = [];
  if (a.ankle && (a.lat || a.med || a.cant)) xray.push('ankle');
  if (a.mid && (a.mt5 || a.nav || a.cant)) xray.push('foot');
  return { xray, text: xray.length ? `X-ray the ${xray.join(' and ')}` : a.ankle || a.mid ? 'No X-ray needed by this rule' : 'Tick where the pain is' };
}
/** Ottawa knee rules (age 18 or more): any one finding means X-ray. */
export function ottawaKnee(a: { age55: boolean; patella: boolean; fibula: boolean; flex: boolean; cant: boolean }): { xray: boolean; why: string[] } {
  const why = ([['age 55 or more', a.age55], ['isolated patella tenderness', a.patella], ['tenderness at fibular head', a.fibula], ['cannot bend to 90°', a.flex], ['cannot take 4 steps', a.cant]] as [string, boolean][]).filter(([, v]) => v).map(([t]) => t);
  return { xray: why.length > 0, why };
}

/** Oxford Knee / Hip score: the total (0-48) read as a band. Enter the total the patient scored. */
export function oxfordBand(total: number): string | null {
  if (!ok(total, 0, 48)) return null; return total >= 40 ? 'Satisfactory joint function' : total >= 30 ? 'Mild to moderate problems' : total >= 20 ? 'Moderate to severe problems' : 'Severe problems, may need surgery';
}

/* ---------- body size and surgery ---------- */
/** Mosteller BSA (m²), Devine ideal weight, Boer lean weight, Mifflin-St Jeor resting energy (kcal/day) */
export function bodySize(kg: number, cm: number, male: boolean, age: number): { bsa: number; ibw: number; lbw: number; bmr: number | null } | null {
  if (!(ok(kg, 2, 300) && ok(cm, 40, 250))) return null;
  const inchOver60 = Math.max(0, cm / 2.54 - 60);
  const ibw = r1((male ? 50 : 45.5) + 2.3 * inchOver60);
  const lbw = r1(male ? 0.407 * kg + 0.267 * cm - 19.2 : 0.252 * kg + 0.473 * cm - 48.3);
  const bmr = age > 0 ? Math.round(10 * kg + 6.25 * cm - 5 * age + (male ? 5 : -161)) : null;
  return { bsa: r2(Math.sqrt((cm * kg) / 3600)), ibw, lbw, bmr };
}
/** blood lost, estimated from the Hb fall: blood volume x (Hb before - Hb after) / average Hb */
export function ebl(kg: number, female: boolean, hbPre: number, hbPost: number): { ebv: number; ml: number } | null {
  if (!(kg > 0 && ok(hbPre, 3, 25) && ok(hbPost, 3, 25))) return null;
  const ebv = Math.round(kg * (female ? 65 : 70)); const avg = (hbPre + hbPost) / 2;
  return { ebv, ml: Math.max(0, Math.round((ebv * (hbPre - hbPost)) / avg)) };
}
/** tourniquet time: the usual 2 hour limit */
export function tourniquet(min: number): string | null {
  if (!ok(min, 0, 600)) return null;
  return min < 60 ? 'Well within the usual limit' : min < 90 ? 'Within the usual limit' : min < 120 ? 'Approaching 2 hours: consider releasing for reperfusion' : 'Over 2 hours: release and allow 10 to 20 minutes of reperfusion before re-inflating';
}
/** mid-parental (genetic target) height in cm, with the usual 8.5 cm range */
export function midParental(father: number, mother: number, boy: boolean): { target: number; lo: number; hi: number } | null {
  if (!(ok(father, 120, 230) && ok(mother, 120, 230))) return null;
  const t = r1((father + mother + (boy ? 13 : -13)) / 2); return { target: t, lo: r1(t - 8.5), hi: r1(t + 8.5) };
}

/* ---------- X-ray measurements: type the angle you measured, get the band ---------- */
export interface Measure { k: string; name: string; unit: string; group: string; bands: [number, string][]; last: string; note?: string }
export const MEASURES: Measure[] = [
  { k: 'hka', group: 'Alignment', name: 'HKA angle (hip-knee-ankle)', unit: '°', bands: [[-3, 'Varus (more than 3°)'], [3.01, 'Normal (within 3°)']], last: 'Valgus (more than 3°)', note: 'Type varus as a minus number and valgus as a plus number.' },
  { k: 'mad', group: 'Alignment', name: 'MAD (mechanical axis deviation)', unit: 'mm', bands: [[1, 'Lateral to normal (valgus)'], [15.01, 'Normal (1 to 15 mm medial)']], last: 'More medial (varus)', note: 'Distance of the mechanical axis from the knee centre. Medial is plus, lateral is minus.' },
  { k: 'mldfa', group: 'Alignment', name: 'mLDFA (mechanical lateral distal femoral angle)', unit: '°', bands: [[85, 'Femoral valgus (under 85°)'], [90.01, 'Normal (85 to 90°)']], last: 'Femoral varus (over 90°)' },
  { k: 'mpta', group: 'Alignment', name: 'MPTA (mechanical medial proximal tibial angle)', unit: '°', bands: [[85, 'Tibial varus (under 85°)'], [90.01, 'Normal (85 to 90°)']], last: 'Tibial valgus (over 90°)' },
  { k: 'jlca', group: 'Alignment', name: 'JLCA (joint line convergence angle)', unit: '°', bands: [[0, 'Check the measurement (negative)'], [2.01, 'Normal (0 to 2°)']], last: 'Increased (over 2°): cartilage loss or ligament laxity' },
  { k: 'aldfa', group: 'Alignment', name: 'aLDFA (anatomical lateral distal femoral angle)', unit: '°', bands: [[79, 'Below normal (under 79°)'], [83.01, 'Normal (79 to 83°)']], last: 'Above normal (over 83°)' },
  { k: 'ampta', group: 'Alignment', name: 'aMPTA (anatomical medial proximal tibial angle)', unit: '°', bands: [[85, 'Below normal (under 85°)'], [90.01, 'Normal (85 to 90°)']], last: 'Above normal (over 90°)' },
  { k: 'cd', group: 'Knee and patella', name: 'Caton-Deschamps index', unit: '', bands: [[0.6, 'Patella baja (under 0.6)'], [0.8, 'Low-normal (0.6 to 0.8)'], [1.21, 'Normal (0.8 to 1.2)']], last: 'Patella alta (over 1.2)' },
  { k: 'bp', group: 'Knee and patella', name: 'Blackburne-Peel ratio', unit: '', bands: [[0.5, 'Patella baja (under 0.5)'], [1.01, 'Normal (0.5 to 1.0)']], last: 'Patella alta (over 1.0)' },
  { k: 'tttg', group: 'Knee and patella', name: 'TT-TG distance', unit: 'mm', bands: [[15, 'Normal (under 15 mm)'], [20, 'Borderline (15 to 20 mm)']], last: 'Abnormal (20 mm or more): patellar instability risk' },
  { k: 'slope', group: 'Knee and patella', name: 'Posterior tibial slope', unit: '°', bands: [[5, 'Low (under 5°)'], [11, 'Normal (5 to 10°)']], last: 'Steep (11° or more)' },
  { k: 'qangle', group: 'Knee and patella', name: 'Q angle', unit: '°', bands: [[10, 'Low (under 10°)'], [18, 'Normal (10 to 17°)'], [20.01, 'Increased (18 to 20°)']], last: 'Abnormal (over 20°)', note: 'Men about 10 to 14°, women about 15 to 17°.' },
  { k: 'sulcus', group: 'Knee and patella', name: 'Sulcus angle (trochlea)', unit: '°', bands: [[145.01, 'Normal (up to 145°)']], last: 'Flat trochlea, dysplasia (over 145°)' },
  { k: 'congr', group: 'Knee and patella', name: 'Congruence angle (Merchant)', unit: '°', bands: [[16.01, 'Normal (up to +16°)']], last: 'Lateral patellar subluxation (over +16°)' },
  { k: 'lcea', group: 'Hip', name: 'Lateral centre-edge angle (LCEA)', unit: '°', bands: [[20, 'Dysplasia (under 20°)'], [25, 'Borderline (20 to 25°)'], [40, 'Normal (25 to 39°)']], last: 'Over-coverage, pincer (40° or more)' },
  { k: 'tonnis', group: 'Hip', name: 'Tönnis angle (acetabular inclination)', unit: '°', bands: [[0, 'Negative: pincer or retroversion pattern'], [10.01, 'Normal (0 to 10°)']], last: 'Increased (over 10°): steep roof, dysplasia' },
  { k: 'sharp', group: 'Hip', name: 'Sharp angle', unit: '°', bands: [[45.01, 'Normal (up to 45°)']], last: 'Acetabular dysplasia (over 45°)' },
  { k: 'alpha', group: 'Hip', name: 'Alpha angle (cam FAI)', unit: '°', bands: [[55.01, 'Normal (55° or less)']], last: 'Cam morphology (over 55°)' },
  { k: 'offset', group: 'Hip', name: 'Head-neck offset ratio', unit: '', bands: [[0.17, 'Reduced (under 0.17): cam risk']], last: 'Normal (0.17 or more)', note: 'Anterior offset divided by head diameter.' },
  { k: 'lld', group: 'Hip', name: 'Limb length discrepancy', unit: 'cm', bands: [[2, 'Under 2 cm: observe or a shoe raise'], [5, '2 to 5 cm: shoe lift, or epiphysiodesis in a growing child']], last: 'Over 5 cm: lengthening or shortening procedures are considered' },
  { k: 'sva', group: 'Spine', name: 'Sagittal vertical axis (SVA)', unit: 'mm', bands: [[50, 'Normal (under 50 mm)']], last: 'Positive sagittal imbalance (50 mm or more)' },
  { k: 'pi', group: 'Spine', name: 'Pelvic incidence (PI)', unit: '°', bands: [[40, 'Low (under 40°)'], [65.01, 'Typical (40 to 65°)']], last: 'High (over 65°)' },
  { k: 'pt', group: 'Spine', name: 'Pelvic tilt (PT)', unit: '°', bands: [[20, 'Normal (under 20°)']], last: 'High (20° or more): pelvis tilted back to compensate' },
  { k: 'pill', group: 'Spine', name: 'PI minus lumbar lordosis (mismatch)', unit: '°', bands: [[10, 'Matched (under 10°)'], [20.01, 'Moderate mismatch (10 to 20°)']], last: 'Marked mismatch (over 20°)' },
];
export function measureBand(k: string, v: number): { name: string; unit: string; label: string } | null {
  const m = MEASURES.find((x) => x.k === k); if (!m || !Number.isFinite(v)) return null;
  const hit = m.bands.find(([lim]) => v < lim); return { name: m.name, unit: m.unit, label: hit ? hit[1] : m.last };
}

/* ---------- outcome scores: the patient fills the form, the doctor enters the section scores ---------- */
/** Oswestry Disability Index: 10 sections scored 0-5 (leave a section out if it was not answered) */
export function odi(sections: (number | null)[]): { pct: number; band: string } | null {
  const a = sections.filter((x): x is number => x !== null && Number.isFinite(x)); if (a.length < 8 || a.some((x) => x < 0 || x > 5)) return null;
  const pct = Math.round((a.reduce((s, x) => s + x, 0) / (5 * a.length)) * 100);
  return { pct, band: pct <= 20 ? 'Minimal disability' : pct <= 40 ? 'Moderate disability' : pct <= 60 ? 'Severe disability' : pct <= 80 ? 'Crippled' : 'Bed-bound or exaggerating' };
}
/** QuickDASH: 11 items scored 1-5, at least 10 answered. 0 = no disability, 100 = most severe. */
export function quickDash(items: (number | null)[]): number | null {
  const a = items.filter((x): x is number => x !== null && Number.isFinite(x)); if (a.length < 10 || a.some((x) => x < 1 || x > 5)) return null;
  return r1((a.reduce((s, x) => s + x, 0) / a.length - 1) * 25);
}
/** WOMAC (0-4 version): pain 0-20, stiffness 0-8, function 0-68. Higher is worse. */
export function womac(pain: number, stiff: number, func: number): { total: number; pct: number } | null {
  if (!(ok(pain, 0, 20) && ok(stiff, 0, 8) && ok(func, 0, 68))) return null;
  const total = pain + stiff + func; return { total, pct: Math.round((total / 96) * 100) };
}
/** Harris Hip Score: pain 0-44, function 0-47, deformity 0-4, range of movement 0-5 */
export function harris(pain: number, func: number, deform: number, rom: number): { total: number; band: string } | null {
  if (!(ok(pain, 0, 44) && ok(func, 0, 47) && ok(deform, 0, 4) && ok(rom, 0, 5))) return null;
  const total = Math.round(pain + func + deform + rom); return { total, band: total >= 90 ? 'Excellent' : total >= 80 ? 'Good' : total >= 70 ? 'Fair' : 'Poor' };
}
