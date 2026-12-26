import { adviceHi } from './advice';
import type { Clinical } from '../lib/types';

/** Structured advice: seven small boxes, each with tap-to-add lines. Every line has a Hindi version so the printed Rx can follow the Rx language. */
export type SecKey = 'activity' | 'wb' | 'brace' | 'physio' | 'home' | 'wound' | 'red';
export interface SecDef { k: SecKey; en: string; hi: string; ph: string; chips: [string, string][] }

export const SECS: SecDef[] = [
  { k: 'activity', en: 'Activity', hi: 'गतिविधि', ph: 'What to avoid and what is allowed', chips: [
    ['Avoid lifting weight and bending', 'भारी वज़न उठाने और झुकने से बचें'],
    ['Light walking indoors is fine', 'घर के अंदर हल्का चलना ठीक है'],
    ['Complete bed rest for 2 weeks', '2 सप्ताह पूरा आराम करें'],
    ['No driving or heavy work until review', 'अगली जाँच तक गाड़ी चलाना और भारी काम न करें'],
    ['Avoid sitting cross-legged and on the floor', 'पालथी मारकर और ज़मीन पर बैठने से बचें'],
    ['Avoid stairs and uneven ground', 'सीढ़ियों और ऊबड़-खाबड़ रास्ते से बचें'],
    ['Do not cross the legs or bend the hip beyond 90 degrees', 'पैर क्रॉस न करें और कूल्हे को 90 डिग्री से ज़्यादा न मोड़ें'],
    ['Return to normal activity slowly', 'धीरे-धीरे सामान्य गतिविधि शुरू करें'],
  ] },
  { k: 'wb', en: 'Weight-bearing', hi: 'वज़न डालना', ph: 'How much weight on the limb', chips: [
    ['NWB: no weight on the operated limb', 'NWB: प्रभावित पैर पर बिल्कुल वज़न न डालें'],
    ['TTWB: only toe touch, no weight', 'TTWB: सिर्फ़ उँगलियाँ टिकाएँ, वज़न न डालें'],
    ['PWB: partial weight with support', 'PWB: सहारे के साथ थोड़ा वज़न डालें'],
    ['WBAT: weight as comfortable', 'WBAT: जितना आराम से हो उतना वज़न डालें'],
    ['FWB: full weight, walk freely', 'FWB: पूरा वज़न डालकर चल सकते हैं'],
    ['Walk with a walker', 'वॉकर से चलें'],
    ['Walk with crutches', 'बैसाखी से चलें'],
  ] },
  { k: 'brace', en: 'Brace / splint', hi: 'ब्रेस / स्प्लिंट', ph: 'Brace, splint, cast, sling or support', chips: [
    ['Wear the knee brace while walking', 'चलते समय घुटने का ब्रेस पहनें'],
    ['Remove the brace for sleep and exercises', 'सोते समय और व्यायाम में ब्रेस उतार दें'],
    ['Keep the splint on; do not remove it', 'स्प्लिंट लगा रहने दें, खोलें नहीं'],
    ['Keep the cast dry and do not insert anything inside', 'प्लास्टर सूखा रखें और अंदर कुछ न डालें'],
    ['Use the arm sling; keep the elbow supported', 'आर्म स्लिंग पहनें और कोहनी को सहारा दें'],
    ['Wear the lumbar belt while sitting up or walking', 'बैठते या चलते समय कमर की बेल्ट पहनें'],
    ['Keep the limb raised on a pillow', 'हाथ या पैर को तकिये पर ऊँचा रखें'],
    ['Use a walking stick in the opposite hand', 'विपरीत हाथ में छड़ी लेकर चलें'],
  ] },
  { k: 'physio', en: 'Physiotherapy', hi: 'फिज़ियोथेरेपी', ph: 'When to start and how often', chips: [
    ['Start physiotherapy after 2 weeks', '2 सप्ताह बाद फिज़ियोथेरेपी शुरू करें'],
    ['Start physiotherapy now as taught', 'फिज़ियोथेरेपी अभी से सिखाए अनुसार शुरू करें'],
    ['Hold the first session at the clinic', 'पहला सत्र क्लिनिक में कराएँ'],
    ['Physiotherapy 3 times a week', 'सप्ताह में 3 बार फिज़ियोथेरेपी कराएँ'],
    ['Begin knee bending exercises with the physiotherapist', 'फिज़ियोथेरेपिस्ट के साथ घुटना मोड़ने के व्यायाम शुरू करें'],
    ['Physiotherapy as advised', ''],
  ] },
  { k: 'home', en: 'Home exercises', hi: 'घर के व्यायाम', ph: 'Exercises to do at home', chips: [
    ['Static quadriceps, 10 times, 3 times a day', 'क्वाड्रिसेप्स स्टैटिक व्यायाम, 10 बार, दिन में 3 बार'],
    ['Ankle pumps, 10 times, every hour', 'एंकल पम्प, 10 बार, हर घंटे'],
    ['Straight leg raise, 10 times, 3 times a day', 'सीधा पैर उठाने का व्यायाम, 10 बार, दिन में 3 बार'],
    ['Knee bending exercises, 3 times a day', 'घुटना मोड़ने के व्यायाम, दिन में 3 बार'],
    ['Shoulder pendulum and finger movements, 3 times a day', 'कंधे के पेंडुलम और उँगलियों की हरकत, दिन में 3 बार'],
    ['Back extension exercises, 10 times, twice a day', 'कमर के एक्सटेंशन व्यायाम, 10 बार, दिन में 2 बार'],
  ] },
  { k: 'wound', en: 'Wound care', hi: 'घाव की देखभाल', ph: 'Dressing, stitches, bathing', chips: [
    ['Keep the dressing dry', 'ड्रेसिंग सूखी रखें'],
    ['Change the dressing every 2 days', 'हर 2 दिन में ड्रेसिंग बदलें'],
    ['Stitch removal on day 14', 'टाँके 14वें दिन खोले जाएँगे'],
    ['Do not wet the wound until the stitches are out', 'टाँके खुलने तक घाव पर पानी न लगाएँ'],
    ['Do not apply any oil or powder on the wound', 'घाव पर कोई तेल या पाउडर न लगाएँ'],
    ['Sponge bath only', 'सिर्फ़ गीले कपड़े से शरीर पोंछें'],
  ] },
  { k: 'red', en: 'Come back at once if', hi: 'तुरंत वापस आएँ यदि', ph: 'Warning signs', chips: [
    ['Fever above 100.4 F', '100.4 F से ऊपर बुखार'],
    ['Pus or foul smell from the wound', 'घाव से पीप या बदबू'],
    ['Increasing swelling or redness', 'सूजन या लालिमा बढ़ना'],
    ['Calf pain or swelling', 'पिंडली में दर्द या सूजन'],
    ['Numb, cold or blue toes or fingers', 'उँगलियाँ सुन्न, ठंडी या नीली पड़ना'],
    ['Sudden severe pain', 'अचानक बहुत तेज़ दर्द'],
    ['Weakness of the legs or loss of urine or stool control', 'पैरों में कमज़ोरी या पेशाब/शौच पर नियंत्रण न रहना'],
  ] },
];

export const SEC_BY: Record<string, SecDef> = Object.fromEntries(SECS.map((s) => [s.k, s]));
const TR: Record<string, string> = {};
SECS.forEach((s) => s.chips.forEach(([en, hi]) => { if (hi) TR[en] = hi; }));
/** Hindi for one advice line: the built-in line, the older advice list, or the line as written */
export const secHi = (en: string) => TR[en.trim()] || adviceHi(en) || en.trim();
const lines = (t: string) => (t || '').split('\n').map((x) => x.trim()).filter(Boolean);

/** The printed text of one box: lines joined, in Hindi when the Rx is in Hindi */
export const secText = (k: SecKey, text: string, hi: boolean) => {
  const ls = lines(text).map((l) => (hi && !/[\u0900-\u097F]/.test(l) ? secHi(l) : l));
  if (!ls.length) return '';
  if (k === 'red') return ls.join('; ');
  return ls.map((l) => l.replace(/[.\u0964]+$/, '')).join(hi ? '। ' : '. ') + (hi ? '।' : '.');
};

/** A section's text the way it is stored: one line per tap */
export const secGet = (c: Clinical, k: SecKey) => (k === 'red' ? c.redFlags || '' : (c.adviceSecs || []).find((x) => x.k === k)?.t || '');
export const secSet = (c: Clinical, k: SecKey, t: string): Partial<Clinical> => {
  if (k === 'red') return { redFlags: t };
  const rest = (c.adviceSecs || []).filter((x) => x.k !== k);
  const all = [...rest, { k, t }].filter((x) => x.t.trim());
  all.sort((a, b) => SECS.findIndex((s) => s.k === a.k) - SECS.findIndex((s) => s.k === b.k));
  return { adviceSecs: all };
};

/** Every advice line of a prescription as plain text (patient history, exports, OrthoVault, ClinicQ) */
export const adviceAll = (c: Clinical): string[] => {
  const out: string[] = [];
  for (const s of SECS) { const t = secGet(c, s.k).trim(); if (t) out.push(`${s.en}: ${lines(t).join('; ')}`); }
  return [...out, ...(c.advice || []).map((a) => String(a).trim()).filter(Boolean)];
};

/** Diagnosis packages: one tap fills the boxes; every line is then editable */
const FX = ['Fever above 100.4 F', 'Pus or foul smell from the wound', 'Increasing swelling or redness', 'Calf pain or swelling', 'Numb, cold or blue toes or fingers', 'Sudden severe pain'];
export interface Pkg { key: string; name: string; sec: Partial<Record<SecKey, string[]>> }
export const PACKAGES: Pkg[] = [
  { key: 'fx-op', name: 'Operated fracture (nail / plate)', sec: { activity: ['Avoid lifting weight and bending', 'Light walking indoors is fine'], wb: ['NWB: no weight on the operated limb', 'Walk with crutches'], brace: ['Keep the limb raised on a pillow'], physio: ['Start physiotherapy now as taught'], home: ['Ankle pumps, 10 times, every hour', 'Static quadriceps, 10 times, 3 times a day'], wound: ['Keep the dressing dry', 'Do not wet the wound until the stitches are out', 'Stitch removal on day 14'], red: FX } },
  { key: 'fx-cast', name: 'Fracture in cast / splint', sec: { activity: ['No driving or heavy work until review'], brace: ['Keep the cast dry and do not insert anything inside', 'Keep the splint on; do not remove it', 'Keep the limb raised on a pillow'], home: ['Shoulder pendulum and finger movements, 3 times a day'], red: ['Numb, cold or blue toes or fingers', 'Increasing swelling or redness', 'Sudden severe pain', 'Calf pain or swelling'] } },
  { key: 'acl', name: 'ACL reconstruction', sec: { activity: ['Avoid stairs and uneven ground', 'Return to normal activity slowly'], wb: ['WBAT: weight as comfortable', 'Walk with crutches'], brace: ['Wear the knee brace while walking', 'Remove the brace for sleep and exercises', 'Keep the limb raised on a pillow'], physio: ['Start physiotherapy now as taught', 'Physiotherapy 3 times a week'], home: ['Static quadriceps, 10 times, 3 times a day', 'Straight leg raise, 10 times, 3 times a day', 'Ankle pumps, 10 times, every hour'], wound: ['Keep the dressing dry', 'Do not wet the wound until the stitches are out', 'Stitch removal on day 14'], red: FX } },
  { key: 'disc', name: 'Lumbar disc prolapse', sec: { activity: ['Avoid lifting weight and bending', 'Avoid sitting cross-legged and on the floor', 'Light walking indoors is fine'], brace: ['Wear the lumbar belt while sitting up or walking'], physio: ['Physiotherapy as advised'], home: ['Back extension exercises, 10 times, twice a day'], red: ['Weakness of the legs or loss of urine or stool control', 'Sudden severe pain', 'Fever above 100.4 F'] } },
  { key: 'koa', name: 'Knee osteoarthritis', sec: { activity: ['Avoid sitting cross-legged and on the floor', 'Avoid stairs and uneven ground'], brace: ['Use a walking stick in the opposite hand'], physio: ['Physiotherapy as advised', 'Physiotherapy 3 times a week'], home: ['Static quadriceps, 10 times, 3 times a day', 'Straight leg raise, 10 times, 3 times a day'], red: ['Increasing swelling or redness', 'Fever above 100.4 F', 'Calf pain or swelling'] } },
  { key: 'tkr', name: 'TKR / THR', sec: { activity: ['Avoid sitting cross-legged and on the floor', 'Do not cross the legs or bend the hip beyond 90 degrees', 'Avoid stairs and uneven ground'], wb: ['WBAT: weight as comfortable', 'Walk with a walker'], brace: ['Keep the limb raised on a pillow', 'Use a walking stick in the opposite hand'], physio: ['Start physiotherapy now as taught', 'Physiotherapy 3 times a week'], home: ['Static quadriceps, 10 times, 3 times a day', 'Ankle pumps, 10 times, every hour', 'Knee bending exercises, 3 times a day'], wound: ['Keep the dressing dry', 'Do not apply any oil or powder on the wound', 'Stitch removal on day 14'], red: FX } },
];
export const packageFill = (p: Pkg): Partial<Clinical> => {
  const adviceSecs = SECS.filter((s) => s.k !== 'red' && p.sec[s.k]?.length).map((s) => ({ k: s.k, t: p.sec[s.k]!.join('\n') }));
  return { adviceSecs, redFlags: (p.sec.red || []).join('\n') };
};

export const TEST_CHIPS = ['CBC', 'ESR', 'CRP', 'X-ray', 'Vitamin D', 'Creatinine'];
