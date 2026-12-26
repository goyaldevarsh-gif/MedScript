import { describe, expect, it } from 'vitest';
import { CATALOGUE } from '../src/data/catalogue';
import { itemFromMedicine, usableReg } from '../src/lib/defaults';
import { PER_DAY } from '../src/data/dosing';
import { instructionEn } from '../src/lib/dosage';
import { item } from './helpers';

const find = (brand: string) => { const m = CATALOGUE.find((x) => x.brand === brand); if (!m) throw new Error('missing ' + brand); return m; };
const gen = (g: string, st: string, form?: string) => { const m = CATALOGUE.find((x) => x.generic === g && x.strength === st && (!form || x.form === form) && !x.brand); if (!m) throw new Error('missing ' + g + st); return m; };

describe('starting doses', () => {
  it('PPIs, alone or with domperidone, are once daily before food', () => {
    for (const b of ['Pantocid 40', 'Pan 40', 'Pantop 40', 'Pan-D', 'Pantocid-DSR', 'Razo-D', 'Nexpro-RD', 'Omez-D', 'Nexpro 40', 'Razo 20', 'Omez 20']) {
      const x = itemFromMedicine(find(b));
      expect([b, x.freq, x.timing]).toEqual([b, 'OD', 'before']);
    }
  });
  it('known ortho drugs', () => {
    const f = (m: any) => { const x = itemFromMedicine(m); return `${x.freq}/${x.timing}/${x.duration}${x.durationUnit[0]}`; };
    expect(f(gen('Etoricoxib', '90 mg'))).toBe('OD/after/5d');
    expect(f(gen('Alendronate', '70 mg'))).toBe('WEEKLY/empty/12w');
    expect(f(gen('Paracetamol', '650 mg'))).toBe('TDS/after/3d');
    expect(f(gen('Pregabalin', '75 mg'))).toBe('OD/after/14d');
    expect(f(gen('Amitriptyline', '10 mg'))).toBe('HS/bedtime/14d');
    expect(f(gen('Cholecalciferol (Vitamin D3)', '60000 IU'))).toBe('WEEKLY/after/8w');
    expect(f(gen('Methotrexate', '7.5 mg'))).toBe('WEEKLY/after/4w');
    expect(f(gen('Levofloxacin', '500 mg'))).toBe('OD/after/5d');
    expect(f(gen('Rivaroxaban', '10 mg'))).toBe('OD/after/14d');
    expect(f(gen('Diclofenac', '1% w/w'))).toBe('TDS//7d');
  });
  it('injections take their dose from the strength and never carry a meal timing', () => {
    const a = itemFromMedicine(gen('Diclofenac', '75 mg/3 mL'));
    expect([a.doseQty, a.doseUnit, a.timing]).toEqual([3, 'mL', '']);
    const b = itemFromMedicine(gen('Ketorolac', '30 mg/mL'));
    expect([b.doseQty, b.doseUnit]).toEqual([1, 'mL']);
    const c = itemFromMedicine(gen('Ceftriaxone', '1 g'));
    expect([c.doseQty, c.doseUnit]).toEqual([1, 'unit']);
  });
  it('every medicine in the catalogue gets a sane starting dose', () => {
    for (const m of CATALOGUE) {
      const x = itemFromMedicine(m); const name = `${m.brand || m.generic} ${m.strength}`;
      expect(x.timesPerDay, name).toBe(PER_DAY[x.freq]);
      expect(x.duration >= 0, name).toBe(true);
      if (x.freq !== 'SOS') expect(x.duration > 0, name).toBe(true);
      if (m.route !== 'Oral' && !/insulin/i.test(m.generic + m.brand)) expect(['', 'asreq'], name + ' route timing').toContain(x.timing);
      if (['Gel', 'Cream', 'Ointment', 'Lotion', 'Spray', 'Injection'].includes(m.form)) { if (!/insulin/i.test(m.generic + (m.brand || ''))) expect(['', 'asreq'], name + ' form timing').toContain(x.timing); }
      if (m.form === 'Injection' && /\/\s*\d+(\.\d+)?\s*ml/i.test(m.strength)) expect(x.doseUnit, name).toBe('mL');
      if (/pantoprazole|rabeprazole|esomeprazole|omeprazole/i.test(m.generic) && m.form !== 'Injection') expect([x.freq, x.timing], name).toEqual(['OD', 'before']);
      expect(instructionEn(x), name).not.toMatch(/after meals.*Apply|Apply.*after meals/);
    }
  });
});

describe('remembered doses', () => {
  const m = find('Pantocid-DSR');
  it('an unchanged or older starting dose is not a correction', () => {
    const now = itemFromMedicine(m);
    expect(usableReg(now, m)).toBeNull();
    expect(usableReg({ ...now, freq: 'BD', timesPerDay: 2, timing: 'after', duration: 5, durationUnit: 'days' }, m)).toBeNull();
  });
  it("the doctor's own correction is kept", () => {
    const mine = { ...itemFromMedicine(m), freq: 'OD', timing: 'empty', duration: 14 };
    expect(usableReg(mine, m)).toEqual(mine);
  });
});

describe('audit regressions', () => {
  it('aceclofenac SR combos are once daily so the 200 mg/day cap is not tripped', () => {
    const m = CATALOGUE.find((x) => /aceclofenac/i.test(x.generic) && /pregabalin/i.test(x.generic));
    expect(m).toBeTruthy();
    expect(itemFromMedicine(m!).freq).toBe('OD');
  });
  it('as-needed topicals and ORS carry a daily limit', () => {
    for (const m of CATALOGUE.filter((x) => /lignocaine|oral rehydration/i.test(x.generic) && x.form !== 'Injection')) {
      const x = itemFromMedicine(m);
      if (x.freq === 'SOS') expect(x.sosMax, m.generic).toBeGreaterThan(0);
    }
  });
});

describe('content audit fixes', () => {
  const find = (g: string, st: string) => CATALOGUE.find((m) => m.generic === g && m.strength === st)!;
  it('drops sold per mL are measured in mL, not drops', () => {
    const it = itemFromMedicine(find('Cholecalciferol (Vitamin D3)', '400 IU/mL') as any);
    expect(it.doseUnit).toBe('mL'); expect(it.doseQty).toBe(1);
  });
  it('liquid paraffin laxative is a bedtime dose', () => {
    const m = CATALOGUE.find((x) => x.brand === 'Cremaffin')!; const it = itemFromMedicine(m as any);
    expect(it.freq).toBe('HS');
  });
  it('aminoglycoside defaults give a usable adult dose', () => {
    expect(itemFromMedicine(find('Amikacin', '500 mg/2 mL') as any).freq).toBe('BD');
    expect(itemFromMedicine(find('Gentamicin', '80 mg/2 mL') as any).freq).toBe('TDS');
  });
  it('combination strengths have no stray plus signs', () => {
    for (const m of CATALOGUE) expect(/\+\s*(\+|$)|^\s*\+/.test(m.strength)).toBe(false);
  });
});

describe('remembered dose with a clashing time', () => {
  const pdsr = { brand: 'Pantocid DSR', generic: 'Pantoprazole + Domperidone', ingredients: [{ name: 'Pantoprazole', strength: '40 mg' }, { name: 'Domperidone', strength: '30 mg' }], strength: 'Pantoprazole 40 mg + Domperidone 30 mg SR', form: 'Capsule', route: 'Oral', manufacturer: '', verified: true, source: 'brand', category: 'PPI combination' } as any;
  it('ignores a PPI remembered as after food, uses the standard dose', () => {
    expect(usableReg({ freq: 'BD', timesPerDay: 2, timing: 'after', duration: 7, durationUnit: 'days', doseQty: 1, doseUnit: 'cap' }, pdsr)).toBeNull();
  });
  it('keeps a real correction that stays before food', () => {
    expect(usableReg({ freq: 'BD', timesPerDay: 2, timing: 'before', duration: 14, durationUnit: 'days', doseQty: 1, doseUnit: 'cap' }, pdsr)).not.toBeNull();
  });
  it('ignores an NSAID remembered before food and a bisphosphonate after food', () => {
    const nsaid = { ...pdsr, brand: 'Voveran', generic: 'Diclofenac', ingredients: [{ name: 'Diclofenac', strength: '50 mg' }], category: 'Pain killers' };
    const bis = { ...pdsr, brand: 'Alendronate', generic: 'Alendronate', ingredients: [{ name: 'Alendronate', strength: '70 mg' }], category: 'Bone health' };
    expect(usableReg({ freq: 'BD', timing: 'before', duration: 7 }, nsaid)).toBeNull();
    expect(usableReg({ freq: 'WEEKLY', timing: 'after', duration: 12 }, bis)).toBeNull();
  });
});

describe('weekday for weekly and custom medicines', () => {
  const base = { id: 'x', brand: 'FOLITRAX 20', generic: 'Methotrexate', ingredients: [], strength: '20 mg', form: 'Tablet', route: 'Oral', manufacturer: '', verified: true, doseQty: 1, doseText: '', doseUnit: 'tablet', freq: 'WEEKLY', freqCustom: '', timesPerDay: 1, odSlot: 'morning', timing: 'after', duration: 4, durationUnit: 'weeks', sosMax: null, useTaper: false, taper: [], qtyOverride: '', instructionOverride: '', notes: '' } as any;
  it('prints the day in English, Hindi and the dose line', async () => {
    const d = await import('../src/lib/dosage');
    const it = { ...base, weekDays: [0] };
    expect(d.freqLabel(it)).toBe('Weekly · every Sun');
    expect(d.instructionEn(it)).toContain('every Sunday');
    expect(d.instructionHi(it).sentence).toContain('हर रविवार');
    expect(d.computeQty(it).n).toBe(4);
  });
  it('custom days: Monday, Wednesday and Friday, quantity follows the number of days', async () => {
    const d = await import('../src/lib/dosage');
    const it = { ...base, freq: 'CUSTOM', weekDays: [5, 1, 3], duration: 2 };
    expect(d.freqLabel(it)).toBe('Every Mon, Wed, Fri');
    expect(d.instructionEn(it)).toContain('every Monday, Wednesday and Friday');
    expect(d.computeQty(it).n).toBe(6);
    expect(d.itemIssues(it)).not.toContain('Custom frequency text missing');
  });
  it('ignores days when the medicine is daily', async () => {
    const d = await import('../src/lib/dosage');
    expect(d.freqLabel({ ...base, freq: 'OD', weekDays: [1] })).toBe('OD');
  });
});

describe('as-needed and injection wording', () => {
  const base = () => item('Paracetamol') as any;
  it('SOS line says what it is for and the gap between doses', async () => {
    const { instructionEn, instructionHi, itemIssues } = await import('../src/lib/dosage');
    const it = { ...base(), freq: 'SOS', sosMax: 3, prnFor: 'pain', prnGapHrs: 6, duration: 0 };
    expect(instructionEn(it)).toMatch(/only if needed for pain, at least 6 hours between doses, up to 3 times a day/);
    expect(instructionHi(it).sentence).toMatch(/दर्द होने पर/);
    expect(itemIssues({ ...it, prnFor: '' })).toContain('SOS: write what it is for (for example pain)');
    expect(itemIssues({ ...it, sosMax: null })).toContain('SOS: set the maximum doses per day');
  });
  it('an injection needs a route and shows it', async () => {
    const { instructionEn, itemIssues } = await import('../src/lib/dosage');
    const inj = { ...base(), form: 'Injection', route: 'IM', doseUnit: 'mL', doseQty: 2, freq: 'OD', duration: 3 };
    expect(instructionEn(inj)).toMatch(/\(IM\) into the muscle/);
    expect(itemIssues({ ...inj, route: 'Oral' }).join()).toMatch(/Route of injection/);
    expect(itemIssues(inj).join()).not.toMatch(/Route of injection/);
  });
});
