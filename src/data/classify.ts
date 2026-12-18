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
  // Knee and cartilage
  C('ahlback', 'Ahlbäck (knee OA, X-ray)', 'Knee', ['I', 'Joint space narrowing'], ['II', 'Joint space obliterated'], ['III', 'Bone defect under 5 mm'], ['IV', 'Bone defect 5 to 10 mm'], ['V', 'Bone defect over 10 mm, subluxation, severe arthritis']),
  C('outerbridge', 'Outerbridge (cartilage, arthroscopy / MRI)', 'Knee', ['0', 'Normal cartilage'], ['I', 'Softening and swelling'], ['II', 'Fissuring, area under 1.3 cm'], ['III', 'Fissuring, area over 1.3 cm'], ['IV', 'Erosion down to subchondral bone']),
  C('icrs', 'ICRS (cartilage lesion depth)', 'Knee', ['0', 'Normal'], ['1', 'Superficial: soft indentation or fissures'], ['2', 'Lesion under 50% of cartilage depth'], ['3', 'Lesion over 50% of depth, down to subchondral bone'], ['4', 'Through the subchondral bone']),
  C('stoller', 'Stoller (meniscus signal on MRI)', 'Knee', ['0', 'Normal'], ['1', 'Round signal inside the meniscus, not reaching the surface'], ['2', 'Linear signal inside, not reaching the surface'], ['3', 'Signal reaches the articular surface (tear)']),
  C('laxity', 'Knee laxity: Lachman / anterior drawer (IKDC)', 'Knee', ['A, normal', 'Side-to-side difference 0 to 2 mm'], ['B, nearly normal', '3 to 5 mm'], ['C, abnormal', '6 to 10 mm'], ['D, severely abnormal', 'Over 10 mm']),
  C('sprain', 'Sprain / strain grade (ligament or muscle)', 'Sports', ['I', 'Stretch, few fibres torn, stable, full strength'], ['II', 'Partial tear, some laxity or weakness, firm end-point'], ['III', 'Complete tear, gross instability or loss of function']),
  C('dejour', 'Dejour (trochlear dysplasia)', 'Knee', ['A', 'Crossing sign only, trochlea shallow'], ['B', 'Crossing sign and supratrochlear spur'], ['C', 'Crossing sign and double contour'], ['D', 'Crossing sign, spur and double contour (cliff pattern)']),
  C('blazina', 'Blazina (patellar tendinopathy)', 'Knee', ['Phase 1', 'Pain only after activity'], ['Phase 2', 'Pain at the start of activity, settles on warming up, returns with fatigue'], ['Phase 3', 'Pain at rest and during activity, affects performance']),
  // Hip
  C('tonnis', 'Tönnis (hip OA)', 'Hip', ['0', 'No signs of arthritis'], ['1', 'Sclerosis, slight narrowing, slight lipping'], ['2', 'Small cysts, moderate narrowing, moderate loss of roundness'], ['3', 'Large cysts, severe narrowing or obliteration, severe deformity']),
  C('crowe', 'Crowe (DDH, hip migration)', 'Hip', ['I', 'Head migrated under 50% of its height'], ['II', '50 to 75%'], ['III', '75 to 100%'], ['IV', 'Over 100%, high dislocation']),
  C('steinberg', 'Steinberg (femoral head AVN)', 'Hip', ['0', 'Normal'], ['I', 'Normal X-ray, abnormal MRI'], ['II', 'Sclerosis or cysts, no collapse'], ['III', 'Subchondral collapse (crescent), head not flattened'], ['IV', 'Head flattening'], ['V', 'Joint narrowing, acetabular change'], ['VI', 'Advanced degeneration']),
  C('dorr', 'Dorr (proximal femur bone type)', 'Hip', ['A', 'Thick cortices, narrow funnel-shaped canal'], ['B', 'Bone loss medially and posteriorly, canal widening'], ['C', 'Thin cortices, wide stovepipe canal']),
  C('paprosky', 'Paprosky (acetabular bone loss, revision)', 'Hip', ['I', 'Rim intact, no cup migration'], ['IIA', 'Distorted rim, cup migrated up and in, under 3 cm'], ['IIB', 'Cup migrated up and out, under 3 cm, superior rim lost'], ['IIC', 'Medial wall lost (Köhler line breached), cup medial'], ['IIIA', 'Severe loss, cup migrated over 3 cm up and out'], ['IIIB', 'Severe loss, cup migrated over 3 cm up and in']),
  C('wiberg', 'Centre-edge angle (Wiberg) and alpha angle (FAI)', 'Hip', ['CE under 20°', 'Hip dysplasia (under-covered)'], ['CE 20 to 25°', 'Borderline dysplasia'], ['CE 25 to 39°', 'Normal'], ['CE 40° or more', 'Over-coverage (pincer)'], ['Alpha over 55°', 'Cam morphology']),
  // Shoulder and elbow
  C('hamada', 'Hamada (cuff tear arthropathy)', 'Shoulder', ['1', 'Acromiohumeral gap 6 mm or more'], ['2', 'Gap 5 mm or less'], ['3', 'Gap 5 mm or less with acromial concavity (acetabularisation)'], ['4A', 'Glenohumeral narrowing, no acetabularisation'], ['4B', 'Glenohumeral narrowing with acetabularisation'], ['5', 'Humeral head collapse']),
  C('goutallier', 'Goutallier (fatty infiltration of cuff muscle)', 'Shoulder', ['0', 'Normal muscle'], ['1', 'Some fatty streaks'], ['2', 'More muscle than fat'], ['3', 'Muscle and fat equal'], ['4', 'More fat than muscle']),
  C('walch', 'Walch (glenoid shape in OA)', 'Shoulder', ['A1', 'Centred head, minor erosion'], ['A2', 'Centred head, major erosion'], ['B1', 'Posterior subluxation, no erosion, narrowing'], ['B2', 'Posterior subluxation, biconcave glenoid'], ['C', 'Dysplastic glenoid, retroversion over 25°']),
  C('bigliani', 'Bigliani (acromion shape)', 'Shoulder', ['I', 'Flat'], ['II', 'Curved'], ['III', 'Hooked']),
  C('cofield', 'Cofield (rotator cuff tear size)', 'Shoulder', ['Small', 'Under 1 cm'], ['Medium', '1 to 3 cm'], ['Large', '3 to 5 cm'], ['Massive', 'Over 5 cm']),
  C('snyder', 'Snyder (SLAP lesion)', 'Shoulder', ['I', 'Fraying of the superior labrum, anchor intact'], ['II', 'Biceps anchor detached from the glenoid'], ['III', 'Bucket-handle labral tear, anchor intact'], ['IV', 'Bucket-handle tear extending into the biceps tendon']),
  C('frozen', 'Frozen shoulder stages', 'Shoulder', ['Freezing', 'Painful, stiffness building, about 2 to 9 months'], ['Frozen', 'Stiff, pain easing, about 4 to 12 months'], ['Thawing', 'Movement returning, about 12 to 42 months']),
  C('allman', 'Allman (clavicle fracture)', 'Shoulder', ['I', 'Middle third'], ['II', 'Lateral third'], ['III', 'Medial third']),
  C('regan', 'Regan-Morrey (coronoid fracture)', 'Elbow', ['I', 'Tip avulsion'], ['II', '50% or less of coronoid'], ['III', 'More than 50% of coronoid']),
  C('bado', 'Bado (Monteggia)', 'Elbow', ['I', 'Anterior radial head dislocation, ulna fracture angled forward'], ['II', 'Posterior dislocation, ulna angled backward'], ['III', 'Lateral dislocation, ulna metaphyseal fracture'], ['IV', 'Radial head dislocation with both-bone forearm fracture']),
  // Hand and wrist
  C('lichtman', 'Lichtman (Kienböck disease)', 'Wrist', ['I', 'Normal X-ray, MRI changes'], ['II', 'Lunate sclerosis, shape kept'], ['IIIA', 'Lunate collapse, carpus stable'], ['IIIB', 'Collapse with fixed scaphoid flexion'], ['IV', 'Arthritis of the carpus']),
  C('eaton', 'Eaton (thumb CMC arthritis)', 'Hand', ['I', 'Slight widening of the joint space'], ['II', 'Slight narrowing, osteophytes under 2 mm'], ['III', 'Marked narrowing, osteophytes over 2 mm, cysts'], ['IV', 'Trapezium joints involved as well (pantrapezial)']),
  C('tubiana', 'Tubiana (Dupuytren contracture)', 'Hand', ['N', 'Nodule or cord, no contracture'], ['1', 'Total finger flexion deformity 0 to 45°'], ['2', '45 to 90°'], ['3', '90 to 135°'], ['4', 'Over 135°']),
  C('quinnell', 'Quinnell (trigger finger)', 'Hand', ['0', 'Normal'], ['1', 'Uneven movement'], ['2', 'Catching, finger can unlock actively'], ['3', 'Needs passive help to unlock'], ['4', 'Fixed flexion contracture']),
  C('cts', 'Carpal tunnel severity (symptoms + nerve study)', 'Hand', ['Mild', 'Intermittent tingling, mostly at night. Sensory slowing only'], ['Moderate', 'Constant numbness, weak thumb abduction. Sensory and motor latency prolonged'], ['Severe', 'Thenar wasting, sensation lost. Absent sensory response or low motor amplitude']),
  // Foot and ankle
  C('johnson', 'Johnson-Strom (adult flatfoot, tibialis posterior)', 'Foot', ['I', 'Tenosynovitis, foot alignment normal'], ['II', 'Flexible flatfoot'], ['III', 'Rigid flatfoot'], ['IV', 'Rigid flatfoot with ankle valgus']),
  C('berndt', 'Berndt-Harty (osteochondral lesion of talus)', 'Ankle', ['I', 'Subchondral compression'], ['II', 'Partly detached fragment'], ['III', 'Detached, not displaced'], ['IV', 'Detached and displaced']),
  C('hv', 'Hallux valgus severity', 'Foot', ['Mild', 'HV angle under 20°, IM angle under 11°'], ['Moderate', 'HV 20 to 40°, IM 11 to 16°'], ['Severe', 'HV over 40°, IM over 16°']),
  // Spine
  C('modic', 'Modic (vertebral endplate changes, MRI)', 'Spine', ['Type 1', 'Oedema: T1 low, T2 high (active)'], ['Type 2', 'Fatty change: T1 high, T2 high'], ['Type 3', 'Sclerosis: T1 low, T2 low']),
  C('pfirrmann', 'Pfirrmann (disc degeneration, MRI)', 'Spine', ['I', 'Bright white, homogeneous, normal height'], ['II', 'Horizontal bands, normal height'], ['III', 'Grey, nucleus and annulus unclear, height normal or slightly down'], ['IV', 'Dark grey, no nucleus and annulus distinction, height moderately down'], ['V', 'Black, collapsed disc space']),
  C('schizas', 'Schizas (lumbar canal stenosis, MRI)', 'Spine', ['A', 'Minor: CSF clearly visible around the roots'], ['B', 'Moderate: roots fill the sac but are separable'], ['C', 'Severe: roots not separable, some CSF at the back'], ['D', 'Extreme: no CSF, roots not seen separately']),
  C('cobb', 'Cobb angle (scoliosis severity, approximate)', 'Spine', ['Under 10°', 'Not scoliosis'], ['10 to 24°', 'Mild: observe'], ['25 to 40°', 'Moderate: brace in a growing child'], ['Over 40 to 50°', 'Severe: surgery considered']),
  C('mrc', 'MRC muscle power', 'Spine', ['0', 'No contraction'], ['1', 'Flicker only'], ['2', 'Moves with gravity removed'], ['3', 'Moves against gravity'], ['4', 'Moves against some resistance'], ['5', 'Normal power']),
  C('who', 'WHO bone density (T-score)', 'Metabolic', ['Normal', 'T-score -1.0 or higher'], ['Osteopenia', 'T-score between -1.0 and -2.5'], ['Osteoporosis', 'T-score -2.5 or lower'], ['Severe osteoporosis', 'T-score -2.5 or lower with a fragility fracture']),
  // Paediatric and trauma extras
  C('graf', 'Graf (infant hip ultrasound)', 'Paediatric', ['I', 'Mature hip, alpha 60° or more'], ['IIa', 'Alpha 50 to 59°, under 12 weeks: physiological'], ['IIb', 'Alpha 50 to 59°, over 12 weeks: delayed ossification'], ['IIc', 'Alpha 43 to 49°, critical, head still centred'], ['D', 'Alpha 43 to 49°, head decentring'], ['III', 'Alpha under 43°, dislocated, roof pushed up'], ['IV', 'Alpha under 43°, dislocated, roof pushed down']),
  C('herring', 'Herring lateral pillar (Perthes)', 'Paediatric', ['A', 'Lateral pillar height kept'], ['B', 'More than 50% of pillar height kept'], ['B/C', 'Border: about 50%, thin pillar'], ['C', 'Less than 50% of pillar height']),
  C('langenskiold', 'Langenskiöld (infantile Blount disease)', 'Paediatric', ['I', 'Irregular metaphyseal ossification, beaking'], ['II', 'Saucer-shaped depression of the medial metaphysis'], ['III', 'Step-like depression'], ['IV', 'Epiphysis wedge-shaped, medial part thin'], ['V', 'Cleft between the medial and lateral epiphysis'], ['VI', 'Bony bridge across the physis']),
  C('winquist', 'Winquist (femoral shaft comminution)', 'Trauma', ['I', 'Small butterfly, under 25% of the width'], ['II', 'Butterfly 25 to 50%'], ['III', 'Butterfly over 50%, less than half of cortex in contact'], ['IV', 'Segmental, no cortical contact']),
  C('tscherne', 'Tscherne (closed fracture soft tissue)', 'Trauma', ['C0', 'Little or no soft tissue injury'], ['C1', 'Superficial abrasion or contusion'], ['C2', 'Deep contaminated abrasion, muscle contusion, risk of compartment syndrome'], ['C3', 'Extensive crush, degloving, compartment syndrome or vascular injury']),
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
