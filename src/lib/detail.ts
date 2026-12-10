/** Detailed hand & wrist and foot & ankle figures. Region ids look like "h_idx_pip-R" (part-side), so the
    existing selection / side / label logic of the body map works unchanged. */
import type { Shape } from './body';
import { photoOf } from './photo';

export type Detail = 'hand' | 'foot';
export type DView = 'palmar' | 'dorsal' | 'plantar' | 'back';
export const DETAIL_VIEWS: Record<Detail, DView[]> = { hand: ['palmar', 'dorsal'], foot: ['dorsal', 'plantar', 'back'] };
export const VIEW_LABEL: Record<DView, string> = { palmar: 'Palm side', dorsal: 'Back of hand / top of foot', plantar: 'Sole', back: 'Heel (from behind)' };
export const viewLabel = (d: Detail, v: DView) => (d === 'hand' ? (v === 'palmar' ? 'Palm side' : 'Back of hand') : v === 'dorsal' ? 'Top of foot' : v === 'plantar' ? 'Sole' : 'Heel from behind');
export const W = 120;
export const detailH = (d: Detail, v: DView) => (photoOf(d, v) ? photoOf(d, v)!.h : d === 'hand' ? 168 : v === 'dorsal' ? 190 : v === 'plantar' ? 184 : 142);

const rr = (id: string, x: number, y: number, w: number, h: number, r = 4): Shape => ({ id, t: 'r', a: [x, y, w, h, r] });
const el = (id: string, cx: number, cy: number, rx: number, ry: number): Shape => ({ id, t: 'e', a: [cx, cy, rx, ry] });
const flip = (s: Shape): Shape => (s.t === 'e' ? { ...s, a: [W - s.a[0], s.a[1], s.a[2], s.a[3], -(s.a[4] || 0)] } : { ...s, a: [W - s.a[0] - s.a[2], s.a[1], s.a[2], s.a[3], s.a[4], -(s.a[5] || 0)] });


/** a segment (rounded bar) centred at (cx, cy), `len` long along direction `deg` (0 = up, clockwise), and a joint ellipse */
const seg = (id: string, cx: number, cy: number, w: number, len: number, deg: number, r = 4): Shape => ({ id, t: 'r', a: [cx - w / 2, cy - len / 2, w, len, r, deg] });
const jt = (id: string, cx: number, cy: number, rx: number, deg: number, ry = 3.1): Shape => ({ id, t: 'e', a: [cx, cy, rx, ry, deg] });
const dir = (deg: number): [number, number] => [Math.sin(deg * Math.PI / 180), -Math.cos(deg * Math.PI / 180)];
/** a finger or toe: joint at the base (p0), then bone, joint, bone, joint, bone going out along `deg`. Returns the shapes. */
function chain(ids: { base: string; prox: string; j1: string; mid?: string; j2?: string; dist: string }, p0: [number, number], deg: number, w: number, lens: number[]): Shape[] {
  const out: Shape[] = []; const [dx, dy] = dir(deg); let t = 0; let wi = w;
  const at = (d: number): [number, number] => [p0[0] + dx * d, p0[1] + dy * d];
  const g = 2.8; // room taken by a joint
  out.push(jt(ids.base, ...at(0), wi / 2 + 0.8, deg));
  const bone = (id: string, len: number, ww: number, r: number) => { t += g; const c = at(t + len / 2); out.push(seg(id, c[0], c[1], ww, len, deg, r)); t += len; };
  const joint = (id: string, ww: number) => { t += g * 0.35; const c = at(t); out.push(jt(id, c[0], c[1], ww / 2 + 0.8, deg)); t += g * 0.35; };
  bone(ids.prox, lens[0], wi, 4); wi *= 0.93; joint(ids.j1, wi);
  if (ids.mid && ids.j2) { bone(ids.mid, lens[1], wi, 4); wi *= 0.93; joint(ids.j2, wi); }
  bone(ids.dist, lens[lens.length - 1], wi, 6);
  return out;
}

const HAND_PALMAR_ONLY = ['thenar', 'hypo', 'palm', 'ctunnel', 'pisi'];
const HAND_DORSAL_ONLY = ['mc1', 'mc2', 'mc3', 'mc4', 'mc5', 'snuff', 'carpus'];
const FOOT_VIEW: Record<string, DView> = {
  ball: 'plantar', arch: 'plantar', heelp: 'plantar', pfo: 'plantar', achilles: 'back', heelb: 'back',
  mt1: 'dorsal', mt2: 'dorsal', mt3: 'dorsal', mt4: 'dorsal', mt5: 'dorsal', mt5b: 'dorsal', mid: 'dorsal', hind: 'dorsal', ankle: 'dorsal', tibd: 'dorsal',
};

function handBase(view: 'palmar' | 'dorsal'): Shape[] {
  const out: Shape[] = [];
  // knuckle (MCP) positions fan out like a real hand: index, middle, ring, little
  const F: { k: string; p: [number, number]; deg: number; w: number; lens: number[] }[] = [
    { k: 'idx', p: [83, 80], deg: 7, w: 12.5, lens: [19, 12, 11] },
    { k: 'mid', p: [64, 74], deg: 0, w: 13, lens: [21, 14, 12] },
    { k: 'rng', p: [45, 78], deg: -6, w: 12, lens: [19, 13, 11] },
    { k: 'lit', p: [27, 90], deg: -15, w: 10.5, lens: [15, 10, 10] },
  ];
  for (const f of F) out.push(...chain({ base: `h_${f.k}_mcp`, prox: `h_${f.k}_prox`, j1: `h_${f.k}_pip`, mid: `h_${f.k}_mid`, j2: `h_${f.k}_dip`, dist: `h_${f.k}_dist` }, f.p, f.deg, f.w, f.lens));
  // thumb: its own base joint (MCP) then proximal bone, IP joint, distal bone, angled away from the fingers
  out.push(...chain({ base: 'h_th_mcp', prox: 'h_th_prox', j1: 'h_th_ip', dist: 'h_th_dist' }, [92, 108], 36, 14, [19, 15]));
  if (view === 'palmar') {
    out.push(seg('h_hypo', 28, 112, 22, 30, -10, 8), seg('h_palm', 56, 106, 34, 38, 0, 8), el('h_thenar', 88, 122, 11, 16), rr('h_ctunnel', 38, 132, 48, 10, 4));
  } else {
    out.push(seg('h_mc5', 30, 108, 10, 28, -14, 4), seg('h_mc4', 47, 104, 10.5, 34, -6, 4), seg('h_mc3', 63, 101, 11, 38, 0, 4), seg('h_mc2', 79, 103, 11, 36, 7, 4), seg('h_mc1', 91, 123, 11, 28, 30, 4), el('h_snuff', 99, 134, 6, 5), rr('h_carpus', 33, 125, 54, 16, 7));
  }
  out.push(rr('h_wrist', 32, 144, 58, 7, 3), rr('h_ulna_d', 32, 153, 24, 11, 4), rr('h_radius_d', 59, 153, 31, 11, 4));
  return out;
}
function footBase(view: 'dorsal' | 'plantar' | 'back'): Shape[] {
  const out: Shape[] = [];
  if (view === 'back') return [rr('f_achilles', 52, 6, 26, 62, 9), el('f_heelb', 66, 104, 25, 28), el('f_mmal', 38, 68, 8, 11), el('f_lmal', 94, 72, 8, 11)];
  // toes fan out from the ball of the foot; the big toe is the largest
  out.push(...chain({ base: 'f_hal_mtp', prox: 'f_hal_prox', j1: 'f_hal_ip', dist: 'f_hal_dist' }, [38, 50], -3, 16, [14, 13]));
  const T: [string, [number, number], number, number, number][] = [['f_t2', [56, 51], -1, 10, 23], ['f_t3', [69, 55], 3, 9.5, 20], ['f_t4', [81, 60], 8, 9, 18], ['f_t5', [92, 67], 13, 8.5, 15]];
  for (const [id, p0, deg, w, len] of T) { const [dx, dy] = dir(deg); out.push(seg(id, p0[0] + dx * (len / 2 + 2), p0[1] + dy * (len / 2 + 2), w, len, deg, 5)); }
  if (view === 'dorsal') {
    // each metatarsal runs from its toe joint (top) back to the midfoot (bottom); the toes continue along the same line, so the foot reads as one piece
    const mt = (id: string, T: [number, number], B: [number, number], w: number) => { const dx = T[0] - B[0], dy = B[1] - T[1]; out.push(seg(id, (T[0] + B[0]) / 2, (T[1] + B[1]) / 2, w, Math.hypot(dx, dy), Math.atan2(dx, dy) * 180 / Math.PI, 4)); };
    mt('f_mt1', [38, 53], [42, 104], 15); mt('f_mt2', [56, 53], [55, 104], 10); mt('f_mt3', [69, 57], [66, 104], 10); mt('f_mt4', [81, 62], [76, 104], 9.5); mt('f_mt5', [92, 69], [86, 101], 10); out.push(el('f_mt5b', 88, 104, 6, 5));
    out.push(rr('f_mid', 33, 106, 64, 26, 10), rr('f_hind', 40, 134, 52, 20, 9), rr('f_ankle', 42, 156, 48, 13, 5), rr('f_tibd', 46, 171, 40, 19, 4), el('f_mmal', 34, 164, 7, 10), el('f_lmal', 99, 166, 7, 10));
  } else {
    out.push(rr('f_ball', 30, 62, 70, 26, 12), rr('f_arch', 36, 90, 58, 38, 14), el('f_heelp', 66, 152, 25, 26), el('f_pfo', 52, 134, 10, 6));
  }
  return out;
}

/** side "R"/"L" of the patient; medial (big-toe / thumb) side is mirrored accordingly */
export function detailShapes(d: Detail, view: DView, side: 'R' | 'L'): Shape[] {
  const ph = photoOf(d, view);
  if (ph) { const m = ph.side !== side; return ph.shapes().map((s) => { const f = m ? flip(s) : s; return { ...f, id: f.id + '-' + side }; }); }
  const base = d === 'hand' ? handBase(view === 'dorsal' ? 'dorsal' : 'palmar') : footBase(view === 'plantar' ? 'plantar' : view === 'back' ? 'back' : 'dorsal');
  const mirror = d === 'hand' ? (view === 'palmar') !== (side === 'R') : (view === 'plantar') !== (side === 'L');
  return base.map((s) => { const f = mirror ? flip(s) : s; return { ...f, id: f.id + '-' + side }; });
}

const FN: Record<string, string> = { th: 'thumb', idx: 'index finger', mid: 'middle finger', rng: 'ring finger', lit: 'little finger' };
export const DETAIL_NAMES: Record<string, string> = (() => {
  const n: Record<string, string> = {};
  for (const [k, f] of Object.entries(FN)) {
    n[`h_${k}_dist`] = `${f} - distal phalanx`; n[`h_${k}_prox`] = `${f} - proximal phalanx`; n[`h_${k}_mcp`] = `${f} - MCP joint`;
    if (k === 'th') n.h_th_ip = 'thumb - IP joint'; else { n[`h_${k}_dip`] = `${f} - DIP joint`; n[`h_${k}_mid`] = `${f} - middle phalanx`; n[`h_${k}_pip`] = `${f} - PIP joint`; }
  }
  Object.assign(n, {
    h_thenar: 'thenar (thumb base) palm', h_hypo: 'hypothenar palm', h_palm: 'central palm', h_ctunnel: 'carpal tunnel / wrist crease', h_carpus: 'carpal bones', h_scaph: 'scaphoid', h_lunate: 'lunate', h_triq: 'triquetrum', h_pisi: 'pisiform', h_trpm: 'trapezium', h_trpd: 'trapezoid', h_capit: 'capitate', h_hamate: 'hamate', h_snuff: 'anatomical snuffbox',
    h_wrist: 'wrist joint', h_radius_d: 'distal radius', h_ulna_d: 'distal ulna',
    h_mc1: '1st metacarpal', h_mc2: '2nd metacarpal', h_mc3: '3rd metacarpal', h_mc4: '4th metacarpal', h_mc5: '5th metacarpal',
    f_hal_dist: 'big toe - distal phalanx', f_hal_ip: 'big toe - IP joint', f_hal_prox: 'big toe - proximal phalanx', f_hal_mtp: 'big toe - MTP joint',
    f_t2: '2nd toe', f_t3: '3rd toe', f_t4: '4th toe', f_t5: '5th toe',
    f_mt1: '1st metatarsal', f_mt2: '2nd metatarsal', f_mt3: '3rd metatarsal', f_mt4: '4th metatarsal', f_mt5: '5th metatarsal', f_mt5b: '5th metatarsal base',
    f_mid: 'midfoot', f_hind: 'hindfoot (talus)', f_ankle: 'ankle joint', f_tibd: 'distal tibia', f_mmal: 'medial malleolus', f_lmal: 'lateral malleolus',
    f_ball: 'ball of foot (metatarsal heads)', f_arch: 'arch / midfoot (sole)', f_heelp: 'heel (sole)', f_pfo: 'plantar fascia origin (inner heel)',
    f_achilles: 'Achilles tendon', f_heelb: 'heel (calcaneus, back)',
  });
  return n;
})();

export const detailOf = (id: string): Detail | null => (id.startsWith('h_') ? 'hand' : id.startsWith('f_') ? 'foot' : null);
const part = (id: string) => id.split('-')[0];
export const sideOfId = (id: string): 'R' | 'L' => (id.endsWith('-L') ? 'L' : 'R');
/** the one view that shows this region, or null when it appears in every view */
export function viewOf(id: string): DView | null {
  const p = part(id).slice(2);
  if (id.startsWith('h_')) return HAND_PALMAR_ONLY.includes(p) ? 'palmar' : HAND_DORSAL_ONLY.includes(p) ? 'dorsal' : null;
  return FOOT_VIEW[p] || null;
}

/** Which detailed figure fits what the doctor has written / selected. Used to open it automatically only when relevant. */
export function suggestDetail(text: string, parts: string[] = []): Detail | null {
  const hit = parts.map(detailOf).find(Boolean) || null; if (hit) return hit;
  const t = text.toLowerCase();
  const H = /(hand|wrist|finger|thumb|carpal|scaphoid|metacarp|phalan|trigger|quervain|dupuytren|mallet|boutonni|ganglion|distal radius|colles|smith fracture)/;
  const F = /(foot|feet|ankle|toe|heel|plantar|achilles|calcane|metatars|malleol|talar|talus|hallux|bunion|lisfranc|clubfoot|ctev|flat ?foot|diabetic foot|jones)/;
  const h = t.search(H), f = t.search(F);
  if (h < 0 && f < 0) return null;
  if (h >= 0 && (f < 0 || h < f)) return 'hand';
  return 'foot';
}
