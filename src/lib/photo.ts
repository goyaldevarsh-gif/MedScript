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
  ...finger('lit', [[125, 320], [150, 410], [182, 500], [240, 690]], 52),
  ...finger('rng', [[302, 125], [300, 240], [322, 368], [348, 668]], 56),
  ...finger('mid', [[480, 45], [478, 178], [470, 322], [447, 640]], 60),
  ...finger('idx', [[672, 130], [655, 248], [632, 368], [545, 650]], 58),
  ...thumb([985, 575], [858, 662], [760, 808], 62),
  blob('h_thenar', [760, 930], 120, 170, 40), blob('h_hypo', [250, 850], 80, 170, -25), blob('h_palm', [440, 800], 150, 130), rect('h_ctunnel', [450, 1150], 270, 40, 20),
  blob('h_hamate', [365, 995], 52, 30), blob('h_capit', [442, 1030], 34, 50), blob('h_trpd', [502, 995], 28, 26), blob('h_trpm', [562, 1002], 33, 39, 25), blob('h_pisi', [327, 1057], 30, 34), blob('h_triq', [395, 1097], 44, 30), blob('h_lunate', [465, 1095], 38, 28), blob('h_scaph', [515, 1055], 38, 34, 40),
  rect('h_wrist', [450, 1190], 330, 50, 20), blob('h_ulna_d', [345, 1330], 60, 140), blob('h_radius_d', [480, 1340], 80, 140),
];
const handDorsal = (): Shape[] => [
  ...finger('lit', [[130, 340], [160, 440], [190, 520], [240, 690]], 52),
  ...finger('rng', [[335, 140], [335, 270], [350, 370], [360, 650]], 56),
  ...finger('mid', [[495, 60], [490, 200], [485, 335], [455, 600]], 60),
  ...finger('idx', [[685, 150], [660, 290], [645, 385], [585, 640]], 58),
  ...thumb([910, 590], [840, 690], [765, 830], 62),
  bone('h_mc5', [240, 690], [335, 960], 44, 0.8), bone('h_mc4', [360, 650], [385, 960], 46, 0.8), bone('h_mc3', [455, 600], [445, 940], 50, 0.8), bone('h_mc2', [585, 640], [520, 940], 48, 0.8), bone('h_mc1', [765, 830], [610, 990], 52, 0.8),
  blob('h_snuff', [690, 1010], 55, 40, 30),
  blob('h_hamate', [365, 975], 50, 26), blob('h_capit', [455, 1000], 38, 48), blob('h_trpd', [522, 990], 34, 30), blob('h_trpm', [567, 1012], 30, 36), blob('h_triq', [355, 1035], 44, 34, 20), blob('h_lunate', [432, 1075], 40, 28), blob('h_scaph', [515, 1055], 36, 32, 40),
  rect('h_wrist', [450, 1160], 330, 40, 20), blob('h_ulna_d', [350, 1250], 60, 80), blob('h_radius_d', [490, 1260], 80, 90),
];
const footDorsal = (): Shape[] => [
  ...bigToe([700, 90], [700, 230], [700, 420], 100),
  bone('f_t2', [555, 150], [530, 400], 70, 0.8), bone('f_t3', [468, 200], [468, 430], 62, 0.8), bone('f_t4', [395, 255], [400, 460], 58, 0.8), bone('f_t5', [320, 330], [335, 500], 56, 0.8),
  bone('f_mt1', [690, 440], [610, 780], 74, 0.82), bone('f_mt2', [555, 440], [500, 800], 56, 0.82), bone('f_mt3', [470, 450], [440, 790], 52, 0.82), bone('f_mt4', [395, 470], [380, 800], 52, 0.82), bone('f_mt5', [315, 510], [335, 840], 52, 0.82), blob('f_mt5b', [340, 880], 40, 34),
  rect('f_mid', [480, 880], 330, 160, 60), rect('f_hind', [510, 1010], 260, 130, 60), rect('f_ankle', [510, 1130], 330, 110, 40), rect('f_tibd', [520, 1330], 340, 300, 40), blob('f_mmal', [660, 1150], 50, 70), blob('f_lmal', [345, 1190], 50, 80),
];
const footPlantar = (): Shape[] => [
  ...bigToe([680, 100], [680, 240], [670, 420], 110),
  bone('f_t2', [535, 80], [530, 330], 80, 0.8), bone('f_t3', [445, 130], [455, 370], 72, 0.8), bone('f_t4', [370, 195], [385, 410], 66, 0.8), bone('f_t5', [305, 270], [325, 470], 62, 0.8),
  rect('f_ball', [520, 500], 500, 190, 80), rect('f_arch', [520, 760], 380, 330, 100), blob('f_heelp', [510, 1260], 160, 190), blob('f_pfo', [430, 1070], 70, 70),
];
const footBack = (): Shape[] => [
  rect('f_achilles', [512, 520], 200, 900, 90), blob('f_heelb', [510, 1270], 250, 200), blob('f_mmal', [700, 770], 70, 100), blob('f_lmal', [290, 790], 70, 100),
];

/** which side of the patient the picture shows: the other side is the mirror image */
export interface PhotoFig { src: string; h: number; side: 'R' | 'L'; shapes: () => Shape[] }
const H = Math.round(120 * 1536 / 1024);
export const PHOTO: Partial<Record<`${Detail}-${DView}`, PhotoFig>> = {
  'hand-palmar': { src: palmar, h: H, side: 'R', shapes: handPalmar },
  'hand-dorsal': { src: hdorsal, h: H, side: 'L', shapes: handDorsal },
  'foot-dorsal': { src: fdorsal, h: H, side: 'L', shapes: footDorsal },
  'foot-plantar': { src: plantar, h: H, side: 'R', shapes: footPlantar },
  'foot-back': { src: heel, h: H, side: 'R', shapes: footBack },
};
export const photoOf = (d: Detail, v: DView) => PHOTO[`${d}-${v}`];
