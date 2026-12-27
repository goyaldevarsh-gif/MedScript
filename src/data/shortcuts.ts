/** Text shortcuts: type ;key and press Space or Enter, and the saved text is put in. Doctors can edit, delete and add their own. */
export type ShortcutScope = 'all' | 'advice' | 'exam' | 'notes';
export interface Shortcut { id: string; key: string; text: string; scope: ShortcutScope }
const S = (key: string, scope: ShortcutScope, text: string): Shortcut => ({ id: 'sc-' + key, key, scope, text });
export const DEFAULT_SHORTCUTS: Shortcut[] = [
  S('nwb', 'advice', 'Non-weight bearing on the injured / operated limb. Walk with crutches or a walker as advised.'),
  S('pwb', 'advice', 'Partial weight bearing as advised, with crutches or a walker.'),
  S('wb', 'advice', 'Weight bearing as tolerated.'),
  S('ice', 'advice', 'Apply an ice pack over the area for 15 to 20 minutes, 3 to 4 times a day. Do not put ice directly on the skin.'),
  S('rom', 'advice', 'Do gentle range-of-motion exercises as shown, within the limit of pain.'),
  S('elev', 'advice', 'Keep the limb raised above heart level while resting.'),
  S('suture', 'advice', 'Keep the wound clean and dry. Come back for suture removal as advised. Come earlier if there is redness, pus, fever or opening of the wound.'),
  S('cast', 'advice', 'Keep the cast / splint dry and do not remove it. Come at once if there is severe pain, swelling, numbness, or the fingers / toes turn blue or pale.'),
  S('kneeoa', 'advice', 'Avoid squatting, sitting cross-legged and repeated stairs. Do thigh (quadriceps) strengthening exercises daily. Reduce weight if overweight. Hot fomentation for stiffness.'),
  S('ttwb', 'advice', 'Toe-touch weight bearing only, with crutches or a walker. Do not put full weight on the limb.'),
  S('hf', 'advice', 'Hot fomentation over the area for 15 minutes, 2 to 3 times a day. Do not apply on a fresh injury or on swelling.'),
  S('sling', 'advice', 'Use the arm sling as advised. Move the fingers, wrist and elbow gently every few hours to prevent stiffness.'),
  S('quads', 'advice', 'Static quadriceps exercises: tighten the thigh muscle for 5 seconds, 10 times, 3 times a day. Straight leg raise 10 times, 3 times a day.'),
  S('postop', 'advice', 'Keep the dressing clean and dry and do not remove it. Come for dressing and review as advised. Come earlier if there is fever, increasing pain, swelling or discharge.'),
  S('physio', 'advice', 'Start physiotherapy as advised and do the exercises regularly. Do not skip them, even when the pain settles.'),
  S('lbp', 'advice', 'Avoid forward bending and lifting heavy weights. Sit with back support. Do the back-strengthening exercises as shown.'),
  S('shoulderex', 'exam', 'Shoulder: tenderness, ROM (active / passive), painful arc, Neer, Hawkins, empty can, power, cuff and biceps tests.'),
  S('hipex', 'exam', 'Hip: gait, Trendelenburg, limb length, ROM, FABER / FADIR, tenderness over the groin and trochanter.'),
  S('kneeex', 'exam', 'Knee: swelling / effusion, joint line tenderness, ROM, ligament stability, McMurray.'),
  S('lbpex', 'exam', 'Lumbar spine: tenderness, paraspinal spasm, ROM, SLR, power, sensation, reflexes.'),
];
const re = /(^|\s);([a-z0-9_-]{1,20})$/i;
/** Called on every edit: when the text just typed is ";key" followed by a space or Enter and the key exists for this field, returns the new text and caret. */
export function expandShortcut(value: string, caret: number, list: Shortcut[], scope: ShortcutScope): { value: string; caret: number } | null {
  const ch = value[caret - 1]; if (ch !== ' ' && ch !== '\n') return null;
  const before = value.slice(0, caret - 1); const m = re.exec(before); if (!m) return null;
  const hit = list.find((x) => x.key.toLowerCase() === m[2].toLowerCase() && (x.scope === 'all' || x.scope === scope)); if (!hit || !hit.text.trim()) return null;
  const start = before.length - m[2].length - 1; const text = hit.text.trim();
  return { value: value.slice(0, start) + text + value.slice(caret - 1), caret: start + text.length + 1 };
}
export const cleanKey = (k: string) => k.replace(/^;+/, '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
