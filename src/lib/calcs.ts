/** Ortho clinic calculators. Plain formulas, always shown with their working so the doctor can check. */
const r1 = (n: number) => Math.round(n * 10) / 10;

export type LaDrug = 'lido' | 'bupi' | 'ropi';
export const LA: Record<LaDrug, { name: string; plain: [number, number]; adr: [number, number] | null; conc: { l: string; mgml: number }[] }> = {
  lido: { name: 'Lignocaine', plain: [4.5, 300], adr: [7, 500], conc: [{ l: '1%', mgml: 10 }, { l: '2%', mgml: 20 }] },
  bupi: { name: 'Bupivacaine', plain: [2, 175], adr: [3, 225], conc: [{ l: '0.25%', mgml: 2.5 }, { l: '0.5%', mgml: 5 }] },
  ropi: { name: 'Ropivacaine', plain: [3, 200], adr: null, conc: [{ l: '0.2%', mgml: 2 }, { l: '0.5%', mgml: 5 }] },
};
/** most local anaesthetic that can be given: mg per kg, capped at the usual absolute maximum */
export function laMax(drug: LaDrug, withAdr: boolean, kg: number): { mg: number; perKg: number; cap: number; capped: boolean; ml: { l: string; ml: number }[] } | null {
  if (!(kg > 0)) return null; const d = LA[drug]; const [perKg, cap] = withAdr && d.adr ? d.adr : d.plain;
  const raw = perKg * kg; const mg = Math.round(Math.min(raw, cap));
  return { mg, perKg, cap, capped: raw > cap, ml: d.conc.map((c) => ({ l: c.l, ml: r1(mg / c.mgml) })) };
}

/** allowable blood loss before the Hb falls to the lowest acceptable level (Gross formula, average of the two Hb values) */
export function abl(kg: number, female: boolean, hbNow: number, hbMin: number): { ebv: number; abl: number } | null {
  if (!(kg > 0 && hbNow > 0 && hbMin > 0 && hbNow > hbMin)) return null;
  const ebv = Math.round(kg * (female ? 65 : 70));
  return { ebv, abl: Math.round((ebv * (hbNow - hbMin)) / ((hbNow + hbMin) / 2)) };
}

/** weight-based doses around surgery */
export function periop(kg: number): { txaMg: number; cefMg: number } | null {
  if (!(kg > 0)) return null; return { txaMg: Math.round(15 * kg), cefMg: kg >= 120 ? 3000 : 2000 };
}

export type KidDrug = 'para' | 'ibu';
export const KID: Record<KidDrug, { name: string; perKg: number; every: string; dayPerKg: number; syrups: { l: string; mgPer5: number }[] }> = {
  para: { name: 'Paracetamol', perKg: 15, every: '6 hourly', dayPerKg: 60, syrups: [{ l: '125 mg/5 mL', mgPer5: 125 }, { l: '250 mg/5 mL', mgPer5: 250 }] },
  ibu: { name: 'Ibuprofen', perKg: 10, every: '8 hourly', dayPerKg: 30, syrups: [{ l: '100 mg/5 mL', mgPer5: 100 }] },
};
export function kidDose(drug: KidDrug, kg: number): { mg: number; dayMax: number; ml: { l: string; ml: number }[] } | null {
  if (!(kg > 0)) return null; const d = KID[drug]; const mg = Math.round(d.perKg * kg);
  return { mg, dayMax: Math.round(d.dayPerKg * kg), ml: d.syrups.map((s) => ({ l: s.l, ml: r1((mg / s.mgPer5) * 5) })) };
}

/** days and weeks between a date (YYYY-MM-DD) and today */
export function since(iso: string, now = Date.now()): { days: number; text: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return null;
  const a = Date.UTC(+m[1], +m[2] - 1, +m[3]); const n = new Date(now); const b = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  const days = Math.round((b - a) / 86400000); if (days < 0) return null;
  const w = Math.floor(days / 7); const d = days % 7;
  return { days, text: `${days} days${w ? ` (${w} week${w > 1 ? 's' : ''}${d ? ` ${d} day${d > 1 ? 's' : ''}` : ''})` : ''}` };
}
