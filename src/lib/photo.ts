/** Photo-based hand and foot figures. The picture is drawn behind, the tappable regions sit on top of the bones.
    Positions below are written in the picture's own pixels (1024 x 1536) and scaled to the 120-wide figure space. */
import type { Shape } from './body';
import type { DView, Detail } from './detail';
import palmar from '../assets/fig/palmar.webp';
import hdorsal from '../assets/fig/hdorsal.webp';
import fdorsal from '../assets/fig/fdorsal.webp';
import plantar from '../assets/fig/plantar.webp';
import heel from '../assets/fig/heel.webp';

const K = 120 / 1024;
type P = [number, number];
const n = (v: number) => Math.round(v * K * 100) / 100;
const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const deg = (a: P, b: P) => Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI;
const dist = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** a bone between two points (shrunk a little so the joints show) */
const bone = (id: string, a: P, b: P, w: number, f = 0.62): Shape => { const c = mid(a, b); const l = dist(a, b) * f; return { id, t: 'r', a: [n(c[0] - w / 2), n(c[1] - l / 2), n(w), n(l), n(Math.min(w / 2, 28)), Math.round(deg(a, b))] }; };
const joint = (id: string, p: P, rx: number, ry = rx * 0.7, rot = 0): Shape => ({ id, t: 'e', a: [n(p[0]), n(p[1]), n(rx), n(ry), rot] });
const blob = (id: string, p: P, rx: number, ry: number, rot = 0): Shape => joint(id, p, rx, ry, rot);
const rect = (id: string, c: P, w: number, h: number, r = 30, rot = 0): Shape => ({ id, t: 'r', a: [n(c[0] - w / 2), n(c[1] - h / 2), n(w), n(h), n(r), rot] });

/** finger: tip, DIP, PIP, MCP points */
function finger(k: string, pts: [P, P, P, P], w: number): Shape[] {
  const [tip, dip, pip, mcp] = pts; const jr = w * 0.55;
  return [bone(`h_${k}_dist`, tip, dip, w * 0.95, 0.74), joint(`h_${k}_dip`, dip, jr), bone(`h_${k}_mid`, dip, pip, w, 0.62), joint(`h_${k}_pip`, pip, jr), bone(`h_${k}_prox`, pip, mcp, w * 1.05, 0.68), joint(`h_${k}_mcp`, mcp, jr * 1.1)];
}
function thumb(tip: P, ip: P, mcp: P, w: number): Shape[] {
  return [bone('h_th_dist', tip, ip, w * 0.95, 0.74), joint('h_th_ip', ip, w * 0.58), bone('h_th_prox', ip, mcp, w, 0.66), joint('h_th_mcp', mcp, w * 0.62)];
}
/** toe: tip, IP, MTP (big toe has two bones) */
function bigToe(tip: P, ip: P, mtp: P, w: number): Shape[] {
  return [bone('f_hal_dist', tip, ip, w * 0.95, 0.76), joint('f_hal_ip', ip, w * 0.6), bone('f_hal_prox', ip, mtp, w, 0.66), joint('f_hal_mtp', mtp, w * 0.66)];
}

const handPalmar = (): Shape[] => [
  ...finger('lit', [[115, 395], [135, 465], [165, 555], [210, 715]], 46),
  ...finger('rng', [[272, 200], [280, 308], [290, 445], [322, 650]], 52),
  ...finger('mid', [[435, 92], [435, 205], [437, 362], [445, 600]], 62),
  ...finger('idx', [[655, 165], [650, 268], [632, 405], [588, 612]], 58),
  ...thumb([930, 575], [848, 672], [775, 815], 62),
  blob('h_thenar', [690, 930], 100, 120, 40), blob('h_hypo', [250, 850], 70, 140, -25), blob('h_palm', [450, 820], 130, 110), rect('h_ctunnel', [470, 1170], 300, 32, 16),
  blob('h_hamate', [373, 1013], 38, 36), blob('h_capit', [456, 1023], 40, 48), blob('h_trpd', [527, 990], 24, 22), blob('h_trpm', [588, 1025], 36, 38), blob('h_pisi', [335, 1068], 30, 34), blob('h_triq', [394, 1110], 48, 42), blob('h_lunate', [470, 1105], 38, 40), blob('h_scaph', [545, 1085], 42, 38, 30),
  rect('h_wrist', [470, 1215], 330, 44, 18), blob('h_ulna_d', [345, 1310], 48, 120), blob('h_radius_d', [505, 1320], 80, 120),
];
const handDorsal = (): Shape[] => [
  ...finger('idx', [[372, 160], [388, 282], [400, 408], [432, 612]], 62),
  ...finger('mid', [[585, 90], [580, 205], [575, 365], [565, 595]], 62),
  ...finger('rng', [[735, 195], [728, 300], [710, 440], [690, 650]], 58),
  ...finger('lit', [[885, 355], [865, 455], [835, 570], [775, 710]], 50),
  ...thumb([130, 575], [195, 668], [270, 815], 66),
  bone('h_mc2', [440, 630], [490, 950], 72, 0.85), bone('h_mc3', [568, 610], [565, 955], 82, 0.85), bone('h_mc4', [672, 655], [630, 950], 66, 0.85), bone('h_mc5', [775, 720], [690, 940], 60, 0.85), bone('h_mc1', [275, 830], [405, 970], 82, 0.85),
  blob('h_snuff', [360, 1010], 36, 28, 30),
  blob('h_trpm', [418, 1040], 32, 32), blob('h_trpd', [480, 1002], 26, 28), blob('h_capit', [575, 1020], 56, 52), blob('h_hamate', [668, 990], 32, 28, 30), blob('h_scaph', [498, 1105], 58, 48, 20), blob('h_lunate', [600, 1120], 40, 44), blob('h_triq', [662, 1100], 28, 36),
  rect('h_wrist', [580, 1180], 320, 40, 18), blob('h_ulna_d', [665, 1250], 55, 100), blob('h_radius_d', [495, 1250], 80, 100),
];
const footDorsal = (): Shape[] => [
  ...bigToe([345, 105], [340, 238], [345, 415], 100),
  bone('f_t2', [485, 100], [482, 430], 62, 0.92), bone('f_t3', [578, 150], [572, 445], 58, 0.92), bone('f_t4', [662, 228], [645, 470], 54, 0.92), bone('f_t5', [730, 300], [722, 520], 52, 0.92),
  bone('f_mt1', [345, 455], [355, 830], 100, 0.9), bone('f_mt2', [480, 450], [470, 740], 55, 0.9), bone('f_mt3', [570, 455], [535, 740], 50, 0.9), bone('f_mt4', [655, 520], [590, 780], 48, 0.9), bone('f_mt5', [725, 570], [660, 820], 50, 0.9),
  rect('f_mid', [555, 860], 270, 190, 50), blob('f_mt5b', [672, 800], 34, 30), blob('f_hind', [490, 1075], 130, 70), rect('f_ankle', [480, 1130], 260, 46, 20), rect('f_tibd', [480, 1235], 250, 190, 40), blob('f_mmal', [352, 1190], 36, 70), blob('f_lmal', [632, 1230], 34, 90),
];
const footPlantar = (): Shape[] => [
  ...bigToe([692, 110], [690, 232], [685, 395], 100),
  bone('f_t2', [540, 115], [545, 400], 62, 0.92), bone('f_t3', [445, 165], [450, 420], 58, 0.92), bone('f_t4', [365, 230], [375, 470], 54, 0.92), bone('f_t5', [295, 305], [305, 520], 52, 0.92),
  rect('f_ball', [500, 575], 440, 160, 70), blob('f_arch', [520, 840], 170, 120), blob('f_heelp', [520, 1190], 125, 200), blob('f_pfo', [600, 1030], 45, 40),
];
const footBack = (): Shape[] => [
  rect('f_achilles', [535, 770], 190, 700, 80), blob('f_heelb', [510, 1320], 180, 120), blob('f_mmal', [350, 800], 50, 60), blob('f_lmal', [665, 830], 45, 60),
];

/** which side of the patient the picture shows: the other side is the mirror image */
export interface PhotoFig { src: string; h: number; side: 'R' | 'L'; shapes: () => Shape[] }
const H = Math.round(120 * 1536 / 1024);
export const PHOTO: Partial<Record<`${Detail}-${DView}`, PhotoFig>> = {
  'hand-palmar': { src: palmar, h: H, side: 'R', shapes: handPalmar },
  'hand-dorsal': { src: hdorsal, h: H, side: 'R', shapes: handDorsal },
  'foot-dorsal': { src: fdorsal, h: H, side: 'R', shapes: footDorsal },
  'foot-plantar': { src: plantar, h: H, side: 'R', shapes: footPlantar },
  'foot-back': { src: heel, h: H, side: 'R', shapes: footBack },
};
export const photoOf = (d: Detail, v: DView) => PHOTO[`${d}-${v}`];
