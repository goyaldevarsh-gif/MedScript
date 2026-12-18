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
