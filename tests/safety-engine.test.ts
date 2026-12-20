import { describe, expect, it } from 'vitest';
import { checkRx, kidneyText } from '../src/lib/safety';
import { AGE_RULES, COURSE_RULES, CTX_RULES, RULES, CLASSES, NSAID_GI, PREG_ASK } from '../src/data/interactions';
import { REFS } from '../src/data/refs';
import { CATALOGUE } from '../src/data/catalogue';
import { itemFromMedicine } from '../src/lib/defaults';
import { item, rx } from './helpers';

const ids = (p: ReturnType<typeof rx>) => checkRx(p).filter((w) => w.ruleId).map((w) => w.ruleId);
const lvl = (p: ReturnType<typeof rx>, id: string) => checkRx(p).find((w) => w.ruleId === id)?.level;

describe('every alert carries severity and a basis', () => {
  const all = [...RULES, ...CTX_RULES, ...AGE_RULES, ...COURSE_RULES, NSAID_GI, PREG_ASK];
  it('every rule has a reference and a level', () => {
    for (const r of all) { expect(REFS[r.id], r.id).toBeTruthy(); expect(['danger', 'warn', 'info']).toContain(r.level); }
  });
  it('no orphan references', () => {
    const known = new Set(all.map((r) => r.id)); const extra = new Set(['allergy', 'duplicate', 'dose-max', 'ped-dose']);
    for (const k of Object.keys(REFS)) expect(known.has(k) || extra.has(k), k).toBe(true);
  });
  it('rule ids are unique and refer to real classes', () => {
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
    for (const r of RULES) { expect(CLASSES[r.a], r.id).toBeTruthy(); expect(CLASSES[r.b], r.id).toBeTruthy(); if (r.unless) expect(CLASSES[r.unless]).toBeTruthy(); }
    for (const r of [...CTX_RULES, ...AGE_RULES, ...COURSE_RULES]) expect(CLASSES[r.cls], r.id).toBeTruthy();
  });
  it('fired alerts show their basis', () => {
    const w = checkRx(rx([item('Diclofenac'), item('Warfarin')])).find((x) => x.ruleId === 'nsaid-anticoag')!;
    expect(w.ref).toMatch(/BNF/);
    expect(checkRx(rx([item('Penicillin V')], { allergies: 'penicillin' })).find((x) => x.text.startsWith('ALLERGY'))?.ref).toBeTruthy();
  });
});

describe('dangerous combinations are flagged', () => {
  const danger: [string, string[], string][] = [
    ['two NSAIDs', ['Diclofenac', 'Etoricoxib'], 'nsaid-nsaid'],
    ['NSAID + warfarin', ['Diclofenac', 'Warfarin'], 'nsaid-anticoag'],
    ['NSAID + rivaroxaban', ['Etoricoxib', 'Rivaroxaban'], 'nsaid-anticoag'],
    ['tramadol + clonazepam', ['Tramadol', 'Clonazepam'], 'opioid-benzo'],
    ['tramadol + linezolid', ['Tramadol', 'Linezolid'], 'tramadol-linezolid'],
    ['ciprofloxacin + tizanidine', ['Ciprofloxacin', 'Tizanidine'], 'fq-tizanidine'],
    ['clarithromycin + colchicine', ['Clarithromycin', 'Colchicine'], 'macrolide-colchicine'],
    ['methotrexate + co-trimoxazole', ['Methotrexate', 'Co-trimoxazole'], 'mtx-cotrimox'],
    ['co-trimoxazole + warfarin', ['Co-trimoxazole', 'Warfarin'], 'cotrimox-anticoag'],
  ];
  for (const [name, drugs, id] of danger) it(`${name} is serious`, () => expect(lvl(rx(drugs.map((d) => item(d))), id)).toBe('danger'));
  const warn: [string, string[], string][] = [
    ['NSAID + prednisolone', ['Diclofenac', 'Prednisolone'], 'nsaid-steroid'],
    ['levofloxacin + prednisolone', ['Levofloxacin', 'Prednisolone'], 'fq-steroid'],
    ['ciprofloxacin + calcium', ['Ciprofloxacin', 'Calcium carbonate'], 'fq-cation'],
    ['doxycycline + iron', ['Doxycycline', 'Ferrous sulphate'], 'tetra-cation'],
    ['tramadol + duloxetine', ['Tramadol', 'Duloxetine'], 'tramadol-sero'],
    ['alendronate + calcium', ['Alendronate', 'Calcium carbonate'], 'bisphos-cation'],
    ['clopidogrel + omeprazole', ['Clopidogrel', 'Omeprazole'], 'clopidogrel-ppi'],
    ['NSAID + telmisartan', ['Diclofenac', 'Telmisartan'], 'nsaid-raas'],
  ];
  for (const [name, drugs, id] of warn) it(`${name} is flagged`, () => expect(ids(rx(drugs.map((d) => item(d))))).toContain(id));
  it('pantoprazole does not trigger the clopidogrel rule', () => expect(ids(rx([item('Clopidogrel'), item('Pantoprazole')]))).not.toContain('clopidogrel-ppi'));
});

describe('matching does not misfire', () => {
  it('heparin gel is not a blood thinner', () => {
    const gel = item('Heparin sodium', { brand: 'Thrombophob Gel', form: 'Gel', route: 'Topical' });
    expect(ids(rx([item('Diclofenac'), gel]))).not.toContain('nsaid-anticoag');
    expect(ids(rx([item('Diclofenac'), item('Heparin', { form: 'Injection', route: 'SC' })]))).toContain('nsaid-anticoag');
  });
  it('IV iron or IV calcium does not block antibiotic absorption', () => {
    const iv = item('Iron sucrose', { form: 'Injection', route: 'IV' });
    expect(ids(rx([item('Ciprofloxacin'), iv]))).not.toContain('fq-cation');
  });
  it('thiocolchicoside is not read as colchicine', () => {
    expect(ids(rx([item('Thiocolchicoside'), item('Atorvastatin')]))).not.toContain('colchicine-statin');
  });
  it('a topical diclofenac gel does not count as an NSAID tablet', () => {
    expect(ids(rx([item('Diclofenac', { form: 'Gel', route: 'Topical' }), item('Aceclofenac')]))).not.toContain('nsaid-nsaid');
  });
  it('same-tablet combinations never pair with themselves', () => {
    const t = item('Aceclofenac + Paracetamol', { ingredients: [{ name: 'Aceclofenac', strength: '100 mg' }, { name: 'Paracetamol', strength: '325 mg' }] });
    expect(ids(rx([t]))).not.toContain('nsaid-nsaid');
  });
  it('"no aspirin allergy" and "not on warfarin" do not count as medicines taken', () => {
    expect(ids(rx([item('Diclofenac')], { comorb: 'not on warfarin' }))).not.toContain('nsaid-anticoag');
  });
  it('no catalogue medicine matches more than one drug of the same strict class by accident', () => {
    // every catalogue entry matched by the anticoagulant class must really be a systemic blood thinner
    const re = CLASSES.anticoag.re;
    const hits = CATALOGUE.filter((m) => re.test(`${m.generic} ${m.brand}`.toLowerCase()) && !/gel|cream|ointment/i.test(m.form));
    for (const m of hits) expect(/warfarin|rivaroxaban|apixaban|dabigatran|enoxaparin|heparin|fondaparinux|acenocoumarol|edoxaban|dalteparin|acitrom/i.test(m.generic), m.generic).toBe(true);
  });
});

describe('kidney, liver and children', () => {
  it('reads eGFR and creatinine values', () => {
    expect(kidneyText('egfr 38')).toMatch(/kidney/);
    expect(kidneyText('egfr 92')).not.toMatch(/kidney/);
    expect(kidneyText('creatinine clearance 45 ml/min')).toMatch(/kidney/);
    expect(kidneyText('creatinine 0.9')).not.toMatch(/kidney/);
    expect(kidneyText('creatinine 2.4')).toMatch(/kidney/);
  });
  it('NSAID in low eGFR is serious, in normal eGFR it is not', () => {
    expect(lvl(rx([item('Diclofenac')], { comorb: 'eGFR 35' }), 'ctx-nsaid-kidney')).toBe('danger');
    expect(ids(rx([item('Diclofenac')], { comorb: 'eGFR 95' }))).not.toContain('ctx-nsaid-kidney');
  });
  const cases: [string, string, string, string][] = [
    ['colchicine', 'CKD', 'ctx-colch-renal', 'warn'], ['tramadol', 'kidney disease', 'ctx-tramadol-renal', 'warn'], ['baclofen', 'renal failure', 'ctx-baclofen-renal', 'warn'],
    ['levofloxacin', 'CKD stage 4', 'ctx-fq-renal', 'warn'], ['enoxaparin', 'dialysis', 'ctx-anticoag-renal', 'warn'], ['methotrexate', 'CKD', 'ctx-mtx-renal', 'danger'],
    ['pregabalin', 'CKD', 'ctx-gaba-kidney', 'warn'],
    ['paracetamol', 'cirrhosis', 'ctx-paracetamol-liver', 'warn'], ['methotrexate', 'hepatitis B', 'ctx-teratogen-liver', 'danger'], ['duloxetine', 'liver disease', 'ctx-duloxetine-liver', 'warn'],
    ['atorvastatin', 'liver disease', 'ctx-statin-liver', 'warn'], ['nimesulide', 'jaundice', 'ctx-nimesulide-liver', 'danger'], ['tramadol', 'cirrhosis', 'ctx-tramadol-liver', 'warn'],
  ];
  for (const [d, c, id, l] of cases) it(`${d} with "${c}"`, () => { expect(lvl(rx([item(d)], { comorb: c }), id)).toBe(l); });
  it('paediatric limits', () => {
    expect(lvl(rx([item('Nimesulide')], { age: '8' }), 'kid-nimesulide')).toBe('danger');
    expect(lvl(rx([item('Tramadol')], { age: '10' }), 'kid-tramadol')).toBe('danger');
    expect(lvl(rx([item('Aspirin')], { age: '12' }), 'kid-aspirin')).toBe('danger');
    expect(ids(rx([item('Etoricoxib')], { age: '14' }))).toContain('kid-etoricoxib');
    expect(ids(rx([item('Etoricoxib')], { age: '30' }))).not.toContain('kid-etoricoxib');
  });
  it('a child with a weight gets a per-kg overdose alert', () => {
    const p = rx([item('Paracetamol', { ingredients: [{ name: 'Paracetamol', strength: '500 mg' }], strength: '500 mg', doseQty: 2, freq: 'QID', timesPerDay: 4 })], { age: '5' });
    p.patient.weight = '18';
    const w = checkRx(p).find((x) => x.text.startsWith('Paediatric dose'));
    expect(w?.level).toBe('danger'); expect(w?.ref).toBeTruthy();
    p.items[0].strength = '250 mg'; p.items[0].ingredients[0].strength = '250 mg'; p.items[0].doseQty = 1; p.items[0].freq = 'TDS' as never; p.items[0].timesPerDay = 3;
    expect(checkRx(p).some((x) => x.text.startsWith('Paediatric dose'))).toBe(false);
  });
  it('ketorolac course over 5 days is flagged', () => {
    expect(ids(rx([item('Ketorolac', { duration: 7 })]))).toContain('course-ketorolac');
    expect(ids(rx([item('Ketorolac', { duration: 3 })]))).not.toContain('course-ketorolac');
  });
  it('woman of child-bearing age on doxycycline is asked about pregnancy', () => {
    expect(ids(rx([item('Doxycycline')], { sex: 'Female', age: '28' }))).toContain('preg-ask');
  });
});

describe('catalogue defaults stay quiet', () => {
  it('no catalogue default raises a serious alert by itself for a healthy adult', () => {
    const bad: string[] = [];
    for (const m of CATALOGUE) {
      const p = rx([{ ...itemFromMedicine(m), id: 'x' }], { dx: 'Osteoarthritis knee' });
      p.patient.weight = '70';
      const w = checkRx(p).filter((x) => x.level !== 'info' && !x.req);
      if (w.length) bad.push(`${m.brand || m.generic}: ${w.map((x) => x.text).join(' | ')}`);
    }
    expect(bad).toEqual([]);
  });
});
