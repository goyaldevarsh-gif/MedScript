import type { Freq, Timing } from '../lib/types';

/**
 * Starting dose, frequency, timing and duration for a medicine you add to a prescription.
 * These are common, conservative starting points for Indian OPD/ortho practice. The doctor always checks and edits them;
 * nothing here is printed without being on the prescription for the doctor to review.
 * Matching is by active ingredient (so every brand of a drug gets the same default), then by form/route.
 */
export type Dosing = {
  freq: Freq; timing: Timing; duration: number; durationUnit: 'days' | 'weeks' | 'months';
  odSlot?: 'morning' | 'afternoon' | 'night';
  doseQty?: number | null; doseUnit?: string; sosMax?: number | null;
};
export const PER_DAY: Record<Freq, number> = { OD: 1, BD: 2, TDS: 3, QID: 4, HS: 1, SOS: 1, WEEKLY: 1, CUSTOM: 1 };

type Med = { generic: string; ingredients?: { name: string }[]; strength: string; form: string; route: string; category?: string; brand?: string };
const D = (freq: Freq, timing: Timing, duration: number, durationUnit: Dosing['durationUnit'] = 'days', extra: Partial<Dosing> = {}): Dosing => ({ freq, timing, duration, durationUnit, ...extra });

const PARENTERAL = ['IM', 'IV', 'SC', 'Intra-articular', 'Local infiltration'];
const TOPICAL_FORMS = ['Gel', 'Cream', 'Ointment', 'Lotion', 'Spray', 'Solution', 'Patch'];

/** dose of an injection from its strength: "75 mg/3 mL" -> 3 mL, "30 mg/mL" -> 1 mL, "1 g/100 mL" -> 100 mL, powder vial "1 g" -> 1 unit */
export function injectionDose(strength: string): { qty: number; unit: string } {
  const m = /\/\s*(\d+(?:\.\d+)?)\s*ml/i.exec(strength || '');
  if (m) return { qty: Number(m[1]), unit: 'mL' };
  if (/\/\s*ml/i.test(strength || '') || /\/\s*mL/.test(strength || '')) return { qty: 1, unit: 'mL' };
  return { qty: 1, unit: 'unit' };
}

export function defaultDosing(m: Med): Dosing {
  const names = (m.ingredients?.length ? m.ingredients.map((i) => i.name) : m.generic.split(' + ')).map((s) => s.toLowerCase());
  const g = names.join(' + ');
  const has = (...k: string[]) => k.some((x) => names.some((n) => n.includes(x)));
  const only = (...k: string[]) => names.length === 1 && k.some((x) => names[0].includes(x));
  const st = (m.strength || '').toLowerCase();
  const num = parseFloat(st) || 0;
  const cat = (m.category || '').toLowerCase();
  const form = m.form;
  const parenteral = form === 'Injection' || form === 'Infusion' || PARENTERAL.includes(m.route);
  const topical = m.route === 'Topical' || TOPICAL_FORMS.includes(form) && m.route !== 'Oral';

  /* ---------- injections / infusions ---------- */
  if (parenteral) {
    const inj = injectionDose(m.strength);
    const dq = { doseQty: inj.qty, doseUnit: inj.unit };
    const one = (extra: Partial<Dosing> = {}) => D('OD', '', 1, 'days', { ...dq, ...extra }); // single dose
    if (has('methylprednisolone acetate', 'triamcinolone', 'betamethasone', 'lignocaine', 'lidocaine', 'bupivacaine', 'hyaluron', 'hylan', 'zoledron', 'denosumab', 'tetanus', 'iron sucrose', 'ferric', 'calcium gluconate')) return one();
    if (has('cholecalciferol')) return one();
    if (has('ceftriaxone')) return D('BD', '', 5, 'days', dq);
    if (has('cefoperazone')) return D('BD', '', 5, 'days', dq);
    if (has('cefazolin')) return D('TDS', '', 3, 'days', dq);
    if (has('amikacin')) return D('BD', '', 5, 'days', dq); // 500 mg 12-hourly
    if (has('gentamicin')) return D('TDS', '', 5, 'days', dq); // 80 mg 8-hourly
    if (has('teicoplanin')) return D('OD', '', 5, 'days', dq);
    if (has('vancomycin')) return D('BD', '', 5, 'days', dq);
    if (has('meropenem', 'clindamycin', 'metronidazole')) return D('TDS', '', 5, 'days', dq);
    if (has('paracetamol')) return D('TDS', '', 2, 'days', dq);
    if (has('diclofenac')) return D('OD', '', 2, 'days', dq);
    if (has('ketorolac', 'tramadol')) return D('BD', '', 2, 'days', dq);
    if (has('ondansetron')) return D('BD', '', 2, 'days', dq);
    if (has('pantoprazole')) return D('OD', '', 3, 'days', dq);
    if (has('dexamethasone', 'hydrocortisone')) return D('BD', '', 2, 'days', dq);
    if (has('methylcobalamin', 'cyanocobalamin', 'vitamin b1')) return D('OD', '', 7, 'days', dq);
    if (has('enoxaparin', 'fondaparinux')) return D('OD', '', 14, 'days', dq);
    if (has('heparin')) return D('BD', '', 5, 'days', dq);
    if (has('teriparatide')) return D('OD', '', 1, 'months', { doseQty: 0.08, doseUnit: 'mL' }); // 20 mcg = 0.08 mL of the 250 mcg/mL pen
    if (has('calcitonin')) return D('OD', '', 14, 'days', dq);
    if (has('insulin')) return D('BD', '', 30, 'days', { doseQty: null, doseUnit: 'unit' });
    if (has('pheniramine')) return D('OD', '', 1, 'days', dq);
    return D('OD', '', 3, 'days', dq);
  }

  /* ---------- inhalers ---------- */
  if (form === 'Inhaler' || m.route === 'Inhalation') return D('SOS', 'asreq', 0, 'days', { doseQty: 2, doseUnit: 'puff', sosMax: 4 });

  /* ---------- topical ---------- */
  if (topical) {
    const ap = { doseQty: 1, doseUnit: form === 'Spray' ? 'puff' : 'application' };
    if (form === 'Spray') ap.doseQty = 2;
    if (/band-?aid|plaster|dressing/i.test(String(m.brand || ''))) return D('SOS', '', 0, 'days', { ...ap, sosMax: 3 });
    if (has('lignocaine', 'lidocaine')) return D('SOS', 'asreq', 0, 'days', { ...ap, sosMax: 4 });
    if (has('silver sulfadiazine')) return D('BD', '', 14, 'days', ap);
    if (has('mupirocin')) return D('TDS', '', 7, 'days', ap);
    if (has('fusidic', 'framycetin', 'povidone', 'chlorhexidine', 'neomycin')) return D(has('neomycin') ? 'BD' : has('framycetin') ? 'BD' : 'BD', '', 7, 'days', form === 'Solution' || form === 'Lotion' ? { doseQty: 1, doseUnit: 'application' } : ap);
    if (has('clobetasol', 'betamethasone')) return D('BD', '', 7, 'days', ap);
    return D('TDS', '', 7, 'days', ap); // NSAID gels/sprays, heparinoids, rubs
  }

  /* ---------- oral: GI ---------- */
  if (has('pantoprazole', 'rabeprazole', 'esomeprazole', 'omeprazole', 'lansoprazole', 'dexlansoprazole')) return D('OD', 'before', 5, 'days', { odSlot: 'morning' }); // also with domperidone / levosulpiride: still once daily before breakfast
  if (has('vonoprazan', 'tegoprazan')) return D('OD', 'with', 5, 'days');
  if (only('famotidine', 'ranitidine')) return D('BD', 'before', 5, 'days');
  if (only('sucralfate')) return D('TDS', 'empty', 5, 'days', { doseQty: 10, doseUnit: 'mL' });
  if (only('domperidone', 'metoclopramide')) return D('TDS', 'before', 3, 'days');
  if (only('ondansetron')) return D('BD', '', 3, 'days');
  if (has('aluminium hydroxide') || has('magnesium hydroxide') || has('milk of magnesia')) return has('liquid paraffin') ? D('HS', 'bedtime', 5, 'days', { doseQty: 15, doseUnit: 'mL' }) : D('TDS', 'after', 5, 'days',  m.form === 'Tablet' ? {} : { doseQty: 10, doseUnit: 'mL' });
  if (only('lactulose')) return D('HS', 'bedtime', 5, 'days', { doseQty: 15, doseUnit: 'mL' });
  if (only('bisacodyl')) return D('HS', 'bedtime', 3, 'days');
  if (has('oral rehydration')) return D('SOS', '', 0, 'days', { sosMax: 6 });
  if (only('loperamide', 'hyoscine', 'dicyclomine') || has('dicyclomine')) return D('SOS', '', 0, 'days', { sosMax: 3 });

  /* ---------- oral: bone, vitamins ---------- */
  if (has('alendronate', 'risedronate', 'ibandronate')) return D('WEEKLY', 'empty', 12, 'weeks');
  if (has('cholecalciferol') && !has('calcium', 'alendronate')) {
    if (/6{1}0{4}0|60,?000|600000/.test(st.replace(/[, ]/g, '')) || num >= 60000) return D('WEEKLY', 'after', 8, 'weeks');
    return D('OD', 'after', 30, 'days');
  }
  if (has('calcium')) return D('BD', 'after', 30, 'days');
  if (only('calcitriol') || only('menaquinone')) return D('OD', 'after', 30, 'days');
  if (has('methotrexate')) return D('WEEKLY', 'after', 4, 'weeks');
  if (has('hydroxychloroquine')) return num >= 400 ? D('OD', 'after', 30, 'days') : D('BD', 'after', 30, 'days');
  if (has('sulfasalazine')) return D('BD', 'after', 30, 'days');
  if (has('leflunomide')) return D('OD', 'after', 30, 'days');
  if (has('colchicine')) return D('BD', 'after', 5, 'days');
  if (has('febuxostat', 'allopurinol')) return D('OD', 'after', 30, 'days');
  if (has('diacerein')) return D('OD', 'after', 30, 'days', { odSlot: 'night' });
  if (has('glucosamine')) return /sachet/i.test(form) || num >= 1500 ? D('OD', 'after', 30, 'days') : D('BD', 'after', 30, 'days');
  if (only('collagen') || has('collagen')) return D('OD', 'after', 30, 'days');
  if (has('curcumin', 'boswellia', 'msm', 'methylsulfonylmethane')) return D('BD', 'after', 30, 'days');
  if (has('omega')) return D('OD', 'after', 30, 'days');
  if (has('serratiopeptidase') && names.length === 1) return D('TDS', 'after', 5, 'days');
  if (has('trypsin')) return D('BD', 'after', 5, 'days');
  if (has('alpha lipoic') && !has('pregabalin', 'gabapentin')) return D('OD', 'after', 30, 'days');
  if (has('methylcobalamin', 'cyanocobalamin', 'vitamin b', 'thiamine', 'pyridox', 'biotin', 'folic', 'ferrous', 'zinc', 'vitamin e', 'vitamin c', 'multivit', 'ascorbic', 'tocopher') && !has('pregabalin', 'gabapentin', 'duloxetine', 'diclofenac')) return D('OD', 'after', 30, 'days');

  /* ---------- oral: neuropathic, antidepressant, relaxant ---------- */
  if (has('aceclofenac') && has('pregabalin')) return D('OD', 'after', 14, 'days', { odSlot: 'night' });
  if (has('pregabalin') && has('nortriptyline')) return D('HS', 'bedtime', 14, 'days');
  if (has('gabapentin') && has('nortriptyline')) return D('HS', 'bedtime', 14, 'days');
  if (has('pregabalin')) return num >= 150 ? D('BD', 'after', 14, 'days') : D('OD', 'after', 14, 'days', { odSlot: 'night' });
  if (has('gabapentin')) return num >= 300 ? D('OD', 'after', 14, 'days', { odSlot: 'night' }) : D('BD', 'after', 14, 'days');
  if (has('duloxetine')) return D('OD', 'after', 30, 'days');
  if (has('amitriptyline', 'nortriptyline')) return D('HS', 'bedtime', 14, 'days');
  if (has('clonazepam')) return D('HS', 'bedtime', 5, 'days');
  if (has('thiocolchicoside') && names.length === 1) return D('BD', 'after', 5, 'days');
  if (has('tizanidine') && names.length === 1) return D('BD', 'after', 5, 'days');
  if (has('baclofen')) return D('BD', 'after', 5, 'days');
  if (has('chlorzoxazone', 'eperisone', 'tolperisone') && names.length === 1) return D('TDS', 'after', 5, 'days');
  if (has('orphenadrine')) return D('BD', 'after', 5, 'days');
  if (has('betahistine')) return D('TDS', 'after', 5, 'days');

  /* ---------- oral: allergy ---------- */
  if (has('cetirizine', 'levocetirizine', 'pheniramine') && names.length === 1) return D('HS', 'bedtime', 5, 'days');
  if (has('montelukast')) return D('HS', 'bedtime', 5, 'days');
  if (has('fexofenadine')) return D('OD', '', 5, 'days');

  /* ---------- oral: anticoagulant / antiplatelet ---------- */
  if (has('rivaroxaban')) { if (num >= 20) return D('OD', 'with', 14, 'days'); if (num >= 15) return D('BD', 'with', 21, 'days'); if (num >= 10) return D('OD', 'after', 14, 'days'); return D('BD', 'after', 14, 'days'); }
  if (has('apixaban', 'dabigatran')) return D('BD', 'after', 14, 'days');
  if (has('warfarin')) return D('OD', 'after', 30, 'days', { odSlot: 'night' });
  if (has('aspirin') && num <= 150) return D('OD', 'after', 30, 'days');
  if (has('clopidogrel')) return D('OD', 'after', 30, 'days');
  if (has('tranexamic')) return D('TDS', 'after', 3, 'days');

  /* ---------- oral: steroids ---------- */
  if (has('prednisolone', 'methylprednisolone', 'deflazacort', 'dexamethasone')) return D('OD', 'after', 5, 'days', { odSlot: 'morning' });

  /* ---------- oral: antibiotics / anti-infective ---------- */
  if (has('amoxicillin') && has('clavulan')) return D('BD', 'after', 5, 'days');
  if (has('levofloxacin')) return D('OD', 'after', 5, 'days');
  if (has('cefixime', 'cefpodoxime', 'cefuroxime', 'ofloxacin', 'ciprofloxacin', 'doxycycline', 'linezolid', 'sulfamethoxazole', 'ornidazole')) return D('BD', 'after', 5, 'days');
  if (has('azithromycin')) return D('OD', 'after', 3, 'days');
  if (has('amoxicillin', 'cephalexin', 'clindamycin', 'metronidazole')) return D('TDS', 'after', 5, 'days');
  if (has('cloxacillin')) return D('QID', 'empty', 5, 'days');
  if (has('rifampicin', 'isoniazid')) return D('OD', 'empty', 30, 'days');
  if (has('fluconazole')) return D('OD', '', 1, 'days');

  /* ---------- oral: metabolic / cardiac (long-term, doctor sets the course) ---------- */
  if (has('metformin') && !has('glimepiride')) return D('BD', 'after', 30, 'days');
  if (has('glimepiride')) return D('OD', 'before', 30, 'days');
  if (has('sitagliptin', 'telmisartan', 'amlodipine', 'bisoprolol', 'losartan', 'furosemide')) return D('OD', 'after', 30, 'days');
  if (has('atorvastatin', 'rosuvastatin')) return D('OD', 'after', 30, 'days', { odSlot: 'night' });
  if (has('levothyroxine')) return D('OD', 'empty', 30, 'days');

  /* ---------- oral: pain medicines ---------- */
  if (has('etoricoxib', 'meloxicam', 'piroxicam', 'nabumetone') && !has('paracetamol', 'thiocolchicoside')) return D('OD', 'after', 5, 'days');
  if (has('etoricoxib')) return D('OD', 'after', 5, 'days'); // etoricoxib + paracetamol / thiocolchicoside
  if (has('celecoxib')) return num >= 200 ? D('OD', 'after', 5, 'days') : D('BD', 'after', 5, 'days');
  if (has('ibuprofen') || has('mefenamic') || (has('naproxen') && false)) return D('TDS', 'after', 5, 'days');
  if (has('paracetamol') && names.length === 1) return D('TDS', 'after', 3, 'days');
  if (has('tramadol') && /\b(sr|er|xr|cr)\b/i.test(form + ' ' + (m.brand || ''))) return D('BD', 'after', 3, 'days');
  if (has('diclofenac', 'aceclofenac') && /\b(sr|er|xr|cr)\b/i.test(form + ' ' + (m.brand || ''))) return D('OD', 'after', 5, 'days');
  if (has('tapentadol', 'tramadol', 'ketorolac', 'nimesulide', 'etodolac', 'lornoxicam', 'naproxen', 'diclofenac', 'aceclofenac', 'paracetamol', 'propyphenazone')) return D('BD', 'after', has('ketorolac') ? 3 : 5, 'days');
  if (has('tolperisone', 'tizanidine', 'thiocolchicoside', 'chlorzoxazone')) return D('BD', 'after', 5, 'days'); // relaxant combinations

  /* ---------- fallback by category ---------- */
  const supp = /vitamin|calcium|bone|supplement|chondro|collagen|joint|enzyme/.test(cat) && !/injection|antibiotic/.test(cat);
  if (supp) return D('BD', 'after', 30, 'days');
  return D('BD', 'after', 5, 'days');
}
