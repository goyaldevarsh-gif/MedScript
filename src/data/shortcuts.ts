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
