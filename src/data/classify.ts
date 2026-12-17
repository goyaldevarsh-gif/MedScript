/** Optional helpers for the doctor's own use: common orthopaedic classifications and two calculators. Nothing is added to a prescription unless the doctor taps "Add". */
export interface Classification { id: string; name: string; area: string; grades: { g: string; d: string }[] }
const C = (id: string, name: string, area: string, ...g: [string, string][]): Classification => ({ id, name, area, grades: g.map(([a, b]) => ({ g: a, d: b })) });
export const CLASSIFICATIONS: Classification[] = [
  C('garden', 'Garden (femoral neck)', 'Hip', ['I', 'Incomplete / valgus impacted'], ['II', 'Complete, undisplaced'], ['III', 'Complete, partially displaced'], ['IV', 'Complete, fully displaced']),
  C('pauwels', 'Pauwels (femoral neck)', 'Hip', ['I', 'Fracture line under 30° from horizontal'], ['II', '30° to 50°'], ['III', 'Over 50° (vertical, shear)']),
  C('evans', 'Evans (intertrochanteric)', 'Hip', ['Type 1 stable', 'Fracture runs up and out, can be reduced'], ['Type 1 unstable', 'Comminuted, posteromedial support lost'], ['Type 2', 'Reverse obliquity']),
  C('vancouver', 'Vancouver (periprosthetic femur)', 'Hip', ['A', 'Trochanteric region'], ['B1', 'Around the stem, stem stable'], ['B2', 'Stem loose, good bone'], ['B3', 'Stem loose, poor bone'], ['C', 'Well below the stem']),
  C('ficat', 'Ficat-Arlet (femoral head AVN)', 'Hip', ['I', 'Normal X-ray, MRI changes'], ['II', 'Sclerosis or cysts, head round'], ['III', 'Crescent sign, collapse'], ['IV', 'Joint space lost, arthritis']),
  C('kl', 'Kellgren-Lawrence (osteoarthritis)', 'Knee / Hip', ['0', 'No arthritis'], ['1', 'Doubtful narrowing, possible osteophyte'], ['2', 'Definite osteophytes, possible narrowing'], ['3', 'Moderate narrowing, multiple osteophytes'], ['4', 'Severe narrowing, bone-on-bone, sclerosis']),
  C('schatzker', 'Schatzker (tibial plateau)', 'Knee', ['I', 'Lateral split'], ['II', 'Lateral split-depression'], ['III', 'Lateral pure depression'], ['IV', 'Medial plateau'], ['V', 'Bicondylar'], ['VI', 'Metaphyseal-diaphyseal dissociation']),
  C('gustilo', 'Gustilo-Anderson (open fracture)', 'Trauma', ['I', 'Wound under 1 cm, clean'], ['II', '1 to 10 cm, moderate soft tissue damage'], ['IIIA', 'Over 10 cm or high energy, bone coverable'], ['IIIB', 'Periosteal stripping, flap needed'], ['IIIC', 'Arterial injury needing repair']),
  C('weber', 'Weber (ankle fracture)', 'Ankle', ['A', 'Fibula fracture below the syndesmosis'], ['B', 'At the level of the syndesmosis'], ['C', 'Above the syndesmosis']),
  C('lauge', 'Lauge-Hansen (ankle)', 'Ankle', ['SA', 'Supination-adduction'], ['SER', 'Supination-external rotation'], ['PA', 'Pronation-abduction'], ['PER', 'Pronation-external rotation']),
  C('neer', 'Neer (proximal humerus)', 'Shoulder', ['2-part', 'One segment displaced over 1 cm or 45°'], ['3-part', 'Two segments displaced'], ['4-part', 'All four segments displaced']),
  C('rockwood', 'Rockwood (AC joint)', 'Shoulder', ['I', 'AC sprain'], ['II', 'AC torn, CC sprained'], ['III', 'AC and CC torn, clavicle up'], ['IV', 'Clavicle displaced backwards'], ['V', 'Clavicle grossly displaced up'], ['VI', 'Clavicle displaced down']),
  C('gartland', 'Gartland (supracondylar humerus)', 'Elbow', ['I', 'Undisplaced'], ['II', 'Displaced, posterior cortex intact'], ['III', 'Completely displaced']),
  C('mason', 'Mason (radial head)', 'Elbow', ['I', 'Undisplaced'], ['II', 'Displaced, partial head'], ['III', 'Comminuted whole head'], ['IV', 'With elbow dislocation']),
  C('colles', 'Frykman (distal radius)', 'Wrist', ['I-II', 'Extra-articular'], ['III-IV', 'Radiocarpal joint involved'], ['V-VI', 'DRUJ involved'], ['VII-VIII', 'Radiocarpal and DRUJ involved']),
  C('herbert', 'Herbert (scaphoid)', 'Wrist', ['A', 'Stable acute (tubercle, incomplete waist)'], ['B', 'Unstable acute (oblique, displaced, proximal pole)'], ['C', 'Delayed union'], ['D', 'Established nonunion']),
  C('meyerding', 'Meyerding (spondylolisthesis)', 'Spine', ['I', 'Slip up to 25%'], ['II', '25 to 50%'], ['III', '50 to 75%'], ['IV', '75 to 100%'], ['V', 'Spondyloptosis']),
  C('frankel', 'ASIA / Frankel (spinal cord injury)', 'Spine', ['A', 'Complete, no motor or sensory'], ['B', 'Sensory only below the level'], ['C', 'Motor incomplete, power under 3'], ['D', 'Motor incomplete, power 3 or more'], ['E', 'Normal']),
  C('ao', 'AO/OTA (long bone) - first step', 'Trauma', ['A', 'Simple'], ['B', 'Wedge'], ['C', 'Complex / comminuted']),
  C('thompson', 'Hawkins (talar neck)', 'Foot', ['I', 'Undisplaced'], ['II', 'Subtalar subluxed or dislocated'], ['III', 'Subtalar and ankle dislocated'], ['IV', 'Plus talonavicular dislocation']),
  C('sanders', 'Sanders (calcaneus)', 'Foot', ['I', 'Undisplaced'], ['II', 'Two-part'], ['III', 'Three-part'], ['IV', 'Four-part, comminuted']),
  C('myerson', 'Hardcastle / Myerson (Lisfranc)', 'Foot', ['A', 'Total incongruity'], ['B', 'Partial (medial or lateral)'], ['C', 'Divergent']),
  C('salter', 'Salter-Harris (physeal injury)', 'Paediatric', ['I', 'Through the physis'], ['II', 'Physis and metaphysis'], ['III', 'Physis and epiphysis'], ['IV', 'Metaphysis, physis and epiphysis'], ['V', 'Crush of the physis']),
  C('catterall', 'Catterall (Perthes)', 'Paediatric', ['I', 'Anterior head only'], ['II', 'Part of the head, sequestrum'], ['III', 'Most of the head'], ['IV', 'Whole head']),
  C('loder', 'Loder (slipped capital femoral epiphysis)', 'Paediatric', ['Stable', 'Can bear weight'], ['Unstable', 'Cannot bear weight even with crutches']),
  C('pirani', 'Pirani (clubfoot) - total score', 'Paediatric', ['0 - 1', 'Mild'], ['2 - 4', 'Moderate'], ['4.5 - 6', 'Severe']),
  C('tile', 'Tile (pelvic ring)', 'Pelvis', ['A', 'Stable'], ['B', 'Rotationally unstable, vertically stable'], ['C', 'Rotationally and vertically unstable']),
  C('letournel', 'Letournel (acetabulum)', 'Pelvis', ['Elementary', 'Posterior wall, posterior column, anterior wall, anterior column, transverse'], ['Associated', 'T-shaped, both column, transverse with posterior wall, anterior column with posterior hemitransverse, posterior column with posterior wall']),
];

/** Body mass index: kg and cm */
export function bmi(kg: number, cm: number): { v: number; label: string } | null {
  if (!(kg > 0 && cm > 50)) return null; const v = kg / Math.pow(cm / 100, 2);
  return { v: Math.round(v * 10) / 10, label: v < 18.5 ? 'Underweight' : v < 23 ? 'Normal (Asian cut-off)' : v < 25 ? 'Overweight risk' : v < 30 ? 'Overweight' : 'Obese' };
}
/** Cockcroft-Gault creatinine clearance (mL/min): helps with NSAID and antibiotic dosing */
export function crcl(age: number, kg: number, creat: number, female: boolean): number | null {
  if (!(age > 0 && kg > 0 && creat > 0)) return null; const v = ((140 - age) * kg) / (72 * creat) * (female ? 0.85 : 1);
  return Math.max(0, Math.round(v));
}
export const crclNote = (v: number) => v >= 90 ? 'Normal' : v >= 60 ? 'Mildly reduced' : v >= 30 ? 'Moderately reduced: be careful with NSAIDs and dose-adjust antibiotics' : 'Severely reduced: avoid NSAIDs, adjust doses';
