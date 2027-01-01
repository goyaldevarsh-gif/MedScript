import { sideLang } from '../data/sideTerms';
import { fmtAge, fmtAgePdf } from './age';
import { splitHistory } from '../data/exam';
import { rxAssessText } from './assess';
import { repsText } from './reports';
import type { DoctorSnapshot, Prescription, RxItem } from './types';
import { imageSize, renderSeal } from './imaging';
import { fmtMobile, phoneList } from './phone';
import { figuresPng, partLabel } from './body';
import { detailOf } from './detail';
import { woundLine } from './wound';
import { procLine } from './procedures';
import QRCode from 'qrcode';
import { eduUrl } from '../data/eduMap';
import { isInjection, dosePattern, computeQty, doseLabel, durationLabel, freqLabel, freqMeta, itemInstructions, timingMeta } from './dosage';
import { addDays, fmtDate, fmtDateTime, toISODate } from './util';
import { printTests } from '../data/tests';

const NAVY: [number, number, number] = [16, 36, 58];
let BLUE: [number, number, number] = [37, 99, 235];
let TEAL: [number, number, number] = [58, 134, 200]; // the accent: a soft sky blue (the doctor can pick another in Settings)
const GREY: [number, number, number] = [90, 100, 115];
const RED: [number, number, number] = [198, 40, 40];
let SURFACE: [number, number, number] = [243, 246, 250];
type RGB = [number, number, number];
let TINT1: RGB = [235, 246, 249], TINT2: RGB = [231, 241, 250], RULE: RGB = [150, 195, 205];
const mix = (c: RGB, t: number): RGB => [Math.round(c[0] + (255 - c[0]) * t), Math.round(c[1] + (255 - c[1]) * t), Math.round(c[2] + (255 - c[2]) * t)];
/** colours of the page follow the doctor's chosen accent; the standard sky blue keeps the original tints exactly */
function setAccent(hex?: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) { BLUE = [37, 99, 235]; TEAL = [58, 134, 200]; SURFACE = [243, 246, 250]; TINT1 = [235, 246, 249]; TINT2 = [231, 241, 250]; RULE = [150, 195, 205]; return; }
  const n = parseInt(m[1], 16); const a: RGB = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  BLUE = a; TEAL = a; SURFACE = mix(a, 0.955); TINT1 = mix(a, 0.92); TINT2 = mix(a, 0.9); RULE = mix(a, 0.55);
}

const clean = (s: string) => (s || '').replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF–—‘’“”•…]/g, '').replace(/→/g, '->');
import { adviceHi } from '../data/advice';
import { SEC_BY, secText } from '../data/adviceSecs';
const DEF_SVC = ['Fracture & Trauma Care', 'Joint Replacement (Knee / Hip)', 'Ligament Injury (ACL / PCL)', 'Arthroscopy (Knee / Shoulder)', 'Sports Injuries', 'Hand & Wrist Surgery', 'Deformity Correction', 'Physiotherapy & Rehab'].join('\n');
const DEV = /[\u0900-\u097F]/;
const FORM_PREFIX: Record<string, string> = { Tablet: 'TAB.', Capsule: 'CAP.', Syrup: 'SYP.', Suspension: 'SUSP.', Injection: 'INJ.', Gel: 'GEL', Cream: 'CREAM', Ointment: 'OINT.', Drops: 'DROPS', Sachet: 'SACHET', Powder: 'POWDER', Lotion: 'LOTION', Spray: 'SPRAY', Patch: 'PATCH', Inhaler: 'INHALER' };
const drName = (n: string) => (!n.trim() ? '' : /^dr\.?\s/i.test(n) ? n.trim() : 'Dr. ' + n.trim());

export interface PdfOpts { draft: boolean; showSignature: boolean; showStamp: boolean; showLogo: boolean; /** override the clinic's letterhead setting for this one PDF */ letterhead?: boolean }
export const pdfName = (rx: Prescription) => `Rx_${(rx.patient.name || 'patient').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'patient'}_${toISODate(new Date(rx.visitAt || rx.authorizedAt || rx.updatedAt))}${rx.rxNo ? '_' + rx.rxNo : '_DRAFT'}.pdf`;

/** active ingredients with strength, e.g. "Pantoprazole 40 mg + Domperidone 30 mg": shown small under the brand name */
export function saltOf(it: RxItem): string {
  const parts = (it.ingredients || []).filter((g) => g.name?.trim()).map((g) => `${g.name.trim()}${g.strength ? ' ' + g.strength : ''}`);
  return (parts.length ? parts.join(' + ') : `${it.generic || ''}${it.strength ? ' ' + it.strength : ''}`).replace(/Cholecalciferol \(Vitamin D3\)/g, 'Vitamin D3').trim();
}
export function itemTitle(it: RxItem, mode: 'generic' | 'brand', caps: boolean): { main: string; sub: string } {
  const pre = FORM_PREFIX[it.form] || '';
  const gen = caps ? it.generic.toUpperCase() : it.generic;
  const st = it.strength ? ' ' + it.strength : '';
  if (mode === 'brand' && it.brand) return { main: `${pre ? pre + ' ' : ''}${it.brand.toUpperCase()}`, sub: '' };
  return { main: `${pre ? pre + ' ' : ''}${gen}${st}`, sub: it.brand ? `(Brand: ${it.brand})` : '' };
}

async function renderPdf(rx: Prescription, snap: DoctorSnapshot, opts: PdfOpts, fit: number): Promise<{ blob: Blob; pages: number; ratio: number; fit: number }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: `Prescription - ${rx.patient.name || 'Patient'}`, author: drName(snap.doctor.fullName) || 'MedScript', creator: 'MedScript' });
  const PW = 210, PH = 297; const M0 = 14, CW0 = PW - 2 * M0; let M = M0, CW = CW0; const RX = PW - M0;
  const L = snap.layout; setAccent(L.accent);
  const ST = L.style || 'classic';
  if (ST === 'minimal') { SURFACE = [249, 249, 249]; TINT1 = [249, 249, 249]; TINT2 = [249, 249, 249]; RULE = [190, 190, 190]; }
  const sc = (L.fontScale === 'large' ? 1.1 : 1) * fit * (ST === 'compact' ? 0.9 : 1);
  const clinic = snap.clinic;
  /* printing on the clinic's own pre-printed letterhead: leave the header and footer areas blank */
  const lhCfg = clinic.letterhead;
  const LH = (opts.letterhead ?? lhCfg?.on) && lhCfg ? { top: Math.min(90, Math.max(0, lhCfg.top)), bottom: Math.min(60, Math.max(0, lhCfg.bottom)) } : null;
  const FB = LH ? Math.max(8, LH.bottom) : 12;
  const FOOT = LH ? FB + 8 : 16;
  let y = 0;
  // dense lists save space everywhere except the medicine lines themselves, which keep their normal, easy-to-read spacing
  let lhK = rx.items.length >= 5 ? 1.14 : 1.28, hiK = rx.items.length >= 5 ? 1.34 : 1.6;
  const lh = (pt: number) => pt * 0.3528 * lhK;
  const font = (style: 'normal' | 'bold' | 'italic' | 'bolditalic', size: number, color: [number, number, number] = NAVY) => {
    doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(color[0], color[1], color[2]);
  };
  const wrap = (t: string, w: number) => doc.splitTextToSize(clean(t), w) as string[];
  /* Devanagari text is drawn as an image (the PDF base fonts have no Devanagari), shaped by the browser. */
  const PXMM = 11;
  const hiCache = new Map<string, { url: string; w: number; h: number; tw: number }>();
  const hiBlock = (text: string, wMm: number, pt: number, color: [number, number, number], bold = false, center = false) => {
    const key = [text, wMm, pt, color.join(), bold, hiK, center].join('|');
    const hit = hiCache.get(key); if (hit) return hit;
    const px = pt * 0.3528 * PXMM, lineH = px * hiK, maxW = wMm * PXMM;
    const f = `${bold ? 700 : 400} ${px}px "Noto Sans Devanagari", "Inter Variable", sans-serif`;
    const c = document.createElement('canvas'); const ctx = c.getContext('2d')!;
    ctx.font = f;
    const lines: string[] = []; let cur = '';
    for (const wd of text.split(/\s+/)) { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = t; }
    if (cur) lines.push(cur);
    c.width = Math.ceil(maxW); c.height = Math.ceil(lineH * lines.length);
    ctx.font = f; ctx.fillStyle = `rgb(${color.join(',')})`; ctx.textBaseline = 'top';
    if (center) ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, center ? c.width / 2 : 0, i * lineH + px * 0.2));
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)) / PXMM;
    const out = { url: c.toDataURL('image/png'), w: c.width / PXMM, h: c.height / PXMM, tw };
    hiCache.set(key, out); return out;
  };
  const hiPara = (t: string, x: number, w: number, size: number, color: [number, number, number], bold: boolean, gap = 0) => {
    const b = hiBlock(t, w, size, color, bold); ensure(b.h);
    doc.addImage(b.url, 'PNG', x, y, b.w, b.h, undefined, 'FAST'); y += b.h + gap;
  };
  /** draw wrapped paragraph, advance y */
  const para = (t: string, x: number, w: number, style: Parameters<typeof font>[0], size: number, color?: [number, number, number], gap = 0) => {
    if (DEV.test(t)) { hiPara(t, x, w, size, color || NAVY, style === 'bold' || style === 'bolditalic', gap); return; }
    font(style, size, color);
    const lines = wrap(t, w);
    for (const ln of lines) { ensure(lh(size)); doc.text(ln, x, y + size * 0.3528 * 0.85); y += lh(size); }
    y += gap;
  };
  const heightOf = (t: string, w: number, size: number, style: Parameters<typeof font>[0] = 'normal') => {
    if (DEV.test(t)) return hiBlock(t, w, size, NAVY, style === 'bold').h;
    font(style, size); return wrap(t, w).length * lh(size);
  };
  try { await Promise.all([document.fonts.load('400 16px "Noto Sans Devanagari"', 'अ'), document.fonts.load('700 16px "Noto Sans Devanagari"', 'अ')]); } catch { /* falls back to system font */ }


  const sigSize = snap.signature.dataUrl ? await imageSize(snap.signature.dataUrl) : null;
  const sealUrl = snap.seal.mode === 'uploaded' ? snap.seal.uploaded : snap.seal.mode === 'generated' ? snap.sealDataUrl : '';
  const sealSize = sealUrl ? await imageSize(sealUrl) : null;
  const logoSize = clinic.logo ? await imageSize(clinic.logo) : null;
  const c = rx.clinical;
  /* a long list of medicines: keep the type readable by saving space elsewhere (smaller body figure, tighter lines) instead of shrinking everything */
  const nMeds = rx.items.length, dense = nMeds >= 5, xdense = nMeds >= 9;
  const body = await figuresPng(c.bodyParts || [], rx.wound?.on ? rx.wound.pins || [] : [], xdense ? 22 : dense ? 28 : 38).catch(() => null);
  /* up to three QR codes: condition guide | clinic location | WhatsApp (each switched on in Settings) */
  const qs3 = snap.doctor.qrShow || {};
  const guideText = rx.qrUrl !== undefined && rx.qrUrl !== null ? rx.qrUrl.trim() : (qs3.guide === false ? '' : (eduUrl(rx, snap.doctor.eduBase) || snap.doctor.eduBase || clinic.qrUrl || snap.doctor.qrUrl || '').trim());
  const mapText = qs3.map && clinic.address?.trim() ? ((clinic.mapsUrl || '').trim() || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([clinic.name, clinic.address].filter(Boolean).join(', '))) : '';
  const waDigits = (clinic.whatsapp || '').replace(/\D/g, '').replace(/^0+/, '');
  const waText = (qs3.wa ?? true) && waDigits.length >= 10 ? `https://wa.me/${waDigits.length === 10 ? '91' + waDigits : waDigits}?text=` + encodeURIComponent('Hello, I would like to book an appointment / emergency consultation.') : '';
  const bookText = qs3.book ? (snap.doctor.qrBookUrl || '').trim() : '';
  const customText = qs3.custom ? (snap.doctor.qrCustom?.url || '').trim() : '';
  const qrList = (await Promise.all([
    { text: guideText, kind: 'guide' as const }, { text: mapText, kind: 'map' as const }, { text: waText, kind: 'wa' as const }, { text: bookText, kind: 'book' as const }, { text: customText, kind: 'custom' as const },
  ].filter((q) => q.text).slice(0, 3).map(async (q) => ({ kind: q.kind, url: await QRCode.toDataURL(q.text, { margin: 0, width: 240, errorCorrectionLevel: 'M', color: { dark: '#3b4a5e', light: '#ffffff' } }).catch(() => '') })))).filter((q) => q.url);
  const lang: 'en' | 'hi' = rx.lang === 'en' ? 'en' : 'hi';
  const T = (en: string, hi: string) => (lang === 'hi' ? hi : en);

  /* ---------- header: clinic on the left, doctor on the right ---------- */
  const dPhones = phoneList(snap.doctor.phone, snap.doctor.morePhones);
  const cPhones = phoneList(clinic.phone, clinic.morePhones);
  const hasClinic = !!(clinic.name || clinic.address || cPhones.length || clinic.email || clinic.timings || clinic.logo);
  const topBars = () => {
    if (ST === 'modern') { doc.setFillColor(...TEAL); doc.rect(0, 0, PW, 6, 'F'); doc.setFillColor(...NAVY); doc.rect(0, 6, PW, 0.8, 'F'); }
    else if (ST === 'minimal') { doc.setDrawColor(200, 200, 200); doc.setLineWidth(0.3); doc.line(M0, 6, PW - M0, 6); }
    else { doc.setFillColor(...NAVY); doc.rect(0, 0, PW, 1.6, 'F'); doc.setFillColor(...TEAL); doc.rect(0, 1.6, PW, 0.8, 'F'); }
  };
  const drawHeader = () => {
    if (LH) { y = LH.top + 1; return; }
    topBars();
    const top = (dense ? 8 : 11) + (ST === 'modern' ? 3 : 0) - (ST === 'compact' ? 2 : 0);
    const rule = (yy: number) => { doc.setDrawColor(...(ST === 'minimal' ? ([170, 170, 170] as RGB) : TEAL)); doc.setLineWidth(ST === 'minimal' ? 0.25 : ST === 'modern' ? 0.9 : 0.5); doc.line(M, yy, RX, yy); };
    // doctor lines
    const docLines: { t: string; st: 'bold' | 'normal'; sz: number; col: [number, number, number]; cs?: number; gap?: number }[] = [];
    const nm = clean(drName(snap.doctor.fullName)) || 'Doctor name not set';
    docLines.push({ t: nm, st: 'bold', sz: 18 * sc, col: ST === 'modern' ? TEAL : NAVY, gap: 1.2 });
    if (snap.doctor.qualifications) docLines.push({ t: snap.doctor.qualifications, st: 'normal', sz: 9.4 * sc, col: [70, 82, 100], gap: 0.8 });
    if (snap.doctor.specialty) docLines.push({ t: snap.doctor.specialty.toUpperCase(), st: 'bold', sz: 7.8 * sc, col: TEAL, cs: 0.35, gap: 1.6 });
    if (snap.doctor.regNo) docLines.push({ t: `Reg. No. ${snap.doctor.regNo}${snap.doctor.regCouncil ? ' (' + snap.doctor.regCouncil + ')' : ''}`, st: 'bold', sz: 8.6 * sc, col: NAVY });
    if (dPhones.length) docLines.push({ t: dPhones.join('   |   '), st: 'normal', sz: 8.6 * sc, col: GREY });
    // another doctor's name printed on the same prescription (chosen per prescription). One extra doctor with a clinic header goes in a column beside the first doctor; more than one stack underneath.
    const side = hasClinic && (snap.co || []).length === 1;
    const coLines: typeof docLines = [];
    (snap.co || []).forEach((c, i) => {
      const out = side ? coLines : docLines;
      if (i === 0 && !side) { const last = docLines[docLines.length - 1]; last.gap = (last.gap || 0) + 2.4; }
      out.push({ t: clean(drName(c.fullName)), st: 'bold', sz: (side ? 15 : 13) * sc, col: ST === 'modern' ? TEAL : NAVY, gap: side ? 1.2 : 0.6 });
      const sub = [c.qualifications, c.specialty].filter(Boolean).join(side ? '\n' : '  |  ');
      if (c.qualifications) out.push({ t: c.qualifications, st: 'normal', sz: (side ? 9.4 : 8.6) * sc, col: [70, 82, 100], gap: side ? 0.8 : 0.6 });
      if (c.specialty && (side || !c.qualifications)) out.push({ t: side ? c.specialty.toUpperCase() : c.specialty, st: side ? 'bold' : 'normal', sz: (side ? 7.8 : 8.6) * sc, col: side ? TEAL : [70, 82, 100], cs: side ? 0.35 : undefined, gap: side ? 1.6 : 0.6 });
      void sub;
      if (c.regNo) out.push({ t: `Reg. No. ${c.regNo}${c.regCouncil ? ' (' + c.regCouncil + ')' : ''}`, st: side ? 'bold' : 'normal', sz: (side ? 8.6 : 8) * sc, col: side ? NAVY : GREY, gap: 1 });
    });
    if (snap.doctor.email && !hasClinic) docLines.push({ t: snap.doctor.email, st: 'normal', sz: 8.6 * sc, col: GREY });
    const dw = side ? 60 : hasClinic ? 92 : CW - 4;
    let leftX = M, hLogo = 0;
    let ly = top;
    if (hasClinic) {
      if (opts.showLogo && clinic.logo && logoSize) {
        const lb = clinic.logoSize === 'S' ? { w: 26, h: 18 } : clinic.logoSize === 'L' ? { w: 46, h: 30 } : { w: 36, h: 24 }; const lk = xdense ? 0.7 : dense ? 0.8 : 1; const box = { w: lb.w * lk, h: lb.h * lk }; const k = Math.min(box.w / logoSize.w, box.h / logoSize.h);
        const w = logoSize.w * k, h = logoSize.h * k;
        try { doc.addImage(clinic.logo, 'PNG', M, top + (box.h - h) / 2, w, h, undefined, 'FAST'); } catch { /* an unreadable image must not stop the prescription from being made */ }
        leftX = M + box.w + 4; hLogo = box.h;
      }
      const cw = Math.max(40, (side ? 58 : 92) - (leftX - M));
      if (clinic.name) { font('bold', 12 * sc, NAVY); wrap(clinic.name, cw).forEach((l) => { doc.text(l, leftX, ly + 4.6); ly += 5; }); }
      font('normal', 8.4 * sc, GREY);
      // name and timings only: the address is in the footer and on the location QR
      if (clinic.timings) { font('normal', 8.8 * sc, GREY); wrap(clinic.timings, cw).forEach((l, i) => { doc.text((i === 0 ? 'Timings: ' : '') + l, leftX, ly + 4); ly += 4; }); }
    } else if (opts.showLogo && clinic.logo && logoSize) { /* logo without details: keep left */ }
    // doctor block (right when a clinic is shown, otherwise left)
    let ry = top;
    const align = hasClinic ? 'right' : 'left';
    const rxPos = hasClinic ? RX : M;
    const drawCol = (lines: typeof docLines, xPos: number) => {
      let cy = top;
      lines.forEach((l) => {
        font(l.st, l.sz, l.col);
        wrap(l.t, dw).forEach((ln) => { if (l.cs) { const w = doc.getTextWidth(ln) + l.cs * 0.3528 * ln.length; doc.text(ln, align === 'right' ? xPos - w : xPos, cy + l.sz * 0.3528 * 0.9, { charSpace: l.cs * 0.3528 }); } else doc.text(ln, xPos, cy + l.sz * 0.3528 * 0.9, { align }); cy += lh(l.sz) * 0.95; });
        cy += l.gap || 0;
      });
      return cy;
    };
    ry = drawCol(docLines, side ? rxPos - 64 : rxPos);
    if (side) ry = Math.max(ry, drawCol(coLines, rxPos));
    y = Math.max(ly, ry, top + hLogo) + (dense ? 1.2 : 1.8);
    rule(y); y += dense ? 3 : 4.6;
  };
  const drawContHeader = () => {
    y = LH ? LH.top + 1 : 10;
    if (!LH) { topBars(); }
    font('bold', 9, NAVY); doc.text(clean(drName(snap.doctor.fullName)), M, y + 3);
    font('normal', 8.5, GREY); doc.text(clean(`Patient: ${rx.patient.name} ${rx.patient.pid ? '(' + rx.patient.pid + ')' : ''} - continued`), RX, y + 3, { align: 'right' });
    doc.setDrawColor(...BLUE); doc.setLineWidth(0.5); doc.line(M, y + 6, RX, y + 6);
    y += 10;
  };

  const sigH = sigSize ? 0 : 0;
  void sigH;
  const showSig = !opts.draft && opts.showSignature && snap.signature.dataUrl && sigSize;
  const showSeal = !opts.draft && opts.showStamp && sealUrl && sealSize;
  const sealW = showSeal ? snap.seal.widthMm * (xdense ? 0.78 : dense ? 0.88 : 1) : 0;
  const sealH = showSeal && sealSize ? sealW * (sealSize.h / sealSize.w) : 0;
  // dense lists reserve only the height the stamp, signature and QR codes really use (the usual margins are kept for short ones)
  const sigHmm = showSig && sigSize ? Math.min(20, Math.min(snap.signature.widthMm, 60) * (sigSize.h / sigSize.w)) : 0;
  /* optional left panel: services, special interests, appointment number, a note (switched on in Settings; never on a pre-printed letterhead) */
  const sideCfg = clinic.side;
  const sideLines = (t: string) => (t || '').split(/\n+/).map((x) => sideLang(x.trim(), lang)).filter(Boolean).slice(0, 14);
  const sideForced = ST === 'sidebar' && !LH; // the Sidebar style is the only switch
  const sideSvc = sideForced ? sideLines(sideCfg?.services || (sideForced ? DEF_SVC : '')) : [];
  const sideInt = sideForced ? sideLines(sideCfg?.interest || '') : [];
  const SIDE = sideSvc.length > 0 || sideInt.length > 0;
  const qrBody = SIDE ? [] : qrList;
  const qsEst = (qrBody.length > 1 ? 11.5 : 13) * (dense ? 0.88 : 1);
  const BLOCK_H = dense ? Math.max(24, sealH + 4, sigHmm + 13, qrBody.length ? qsEst + 9 : 0) + (LH ? 4 : 0) : Math.max(34, sealH + 10, qrBody.length ? 30 : 0);
  const limitNormal = () => PH - FOOT;
  // how much room the content used on each finished page, so a too-long prescription can be rescaled in one go
  let pageStart = 0, usedPrev = 0;
  const turnPage = () => { usedPrev += limitNormal() - pageStart; doc.addPage(); M = M0; CW = CW0; drawContHeader(); pageStart = y; };
  function ensure(h: number) {
    if (y + h > limitNormal()) turnPage();
  }

  const SW = 34, SGAP = 4;
  /* with the side panel on, the QR codes stand in the panel (one under another), so the bottom of the page keeps its room for the signature */
  const qrSide = SIDE ? qrList : [];
  const qrCap = (kind: string, n: number) => ({
    guide: n > 1 ? T('Scan: your condition guide', 'स्कैन करें: बीमारी की जानकारी') : T('Scan to learn about your condition', 'अपनी बीमारी के बारे में जानने के लिए स्कैन करें'),
    map: T('Scan: clinic location', 'स्कैन करें: क्लिनिक का पता'),
    wa: T('Scan: WhatsApp for appointment', 'स्कैन करें: WhatsApp पर अपॉइंटमेंट'),
    book: T('Scan: book your next visit', 'स्कैन करें: अगली अपॉइंटमेंट बुक करें'),
    custom: (snap.doctor.qrCustom?.caption || '').trim() || T('Scan for more information', 'अधिक जानकारी के लिए स्कैन करें'),
  } as Record<string, string>)[kind] || '';
  const drawSide = (top: number, withQr: boolean) => {
    if (!SIDE) return;
    const x = M0, w = SW, bottom = PH - FOOT - 1;
    doc.setDrawColor(...TEAL); doc.setLineWidth(0.3); doc.roundedRect(x, top, w, bottom - top, 2.5, 2.5, 'S');
    const cx = x + w / 2;
    /* bottom up: note, appointment number */
    let by = bottom - 3;
    const note = (sideCfg?.note || '').trim();
    if (note) {
      if (DEV.test(note)) { const b = hiBlock(note, w - 8, 6.8, GREY, false, true); by -= b.h; doc.addImage(b.url, 'PNG', x + 4, by, b.w, b.h, undefined, 'FAST'); }
      else { font('italic', 6.8, GREY); const nl = wrap(note, w - 8); by -= nl.length * 3; nl.forEach((l, i) => doc.text(l, cx, by + 2.4 + i * 3, { align: 'center' })); }
      by -= 2;
    }
    const ph = cPhones[0] || dPhones[0] || '';
    if (ph) {
      by -= 11.5; doc.setFillColor(...NAVY); doc.roundedRect(x + 3, by, w - 6, 11.5, 2, 2, 'F');
      if (lang === 'hi') { const b = hiBlock('अपॉइंटमेंट के लिए', w - 8, 6.8, [200, 226, 224], false, true); doc.addImage(b.url, 'PNG', cx - b.w / 2, by + 1.2, b.w, b.h, undefined, 'FAST'); } else { font('normal', 6.8, [200, 226, 224]); doc.text('Call for appointment', cx, by + 4.4, { align: 'center' }); }
      font('bold', 8.6, [255, 255, 255]); doc.text(clean(ph), cx, by + 8.9, { align: 'center' }); by -= 3;
    }
    /* QR codes: centred, caption under each */
    const nq = withQr ? qrSide.length : 0;
    let qTop = by;
    if (nq) {
      const qs = Math.min(13, Math.max(11, (by - top) * 0.09)); const blockH = qs + 7.6;
      qTop = by - nq * blockH - 1;
      qrSide.forEach((q, i) => {
        const qy = qTop + 1 + i * blockH;
        doc.addImage(q.url, 'PNG', cx - qs / 2, qy + 1.6, qs, qs, undefined, 'FAST');
        const cap = qrCap(q.kind, nq), cwid = w - 9, cyy = qy + qs + 2.4;
        if (lang === 'hi') { const b = hiBlock(cap, cwid, 6.2, GREY, false, true); doc.addImage(b.url, 'PNG', cx - b.w / 2, cyy, b.w, b.h, undefined, 'FAST'); }
        else { font('normal', 6.2, GREY); wrap(cap, cwid).slice(0, 2).forEach((l, k) => doc.text(l, cx, cyy + 1.8 + k * 2.6, { align: 'center' })); }
      });
    }
    /* top down: a teal tag per list, bullets under it */
    let sy = top + 4;
    const tag = (t: string) => {
      if (DEV.test(t)) { const b = hiBlock(t, w - 8, 7.6, [255, 255, 255], true); const tw = Math.min(w - 6, b.tw + 6); doc.setFillColor(...TEAL); doc.roundedRect(x + 3, sy, tw, Math.max(5, b.h + 1.6), 1.4, 1.4, 'F'); doc.addImage(b.url, 'PNG', x + 6, sy + 0.8, b.w, b.h, undefined, 'FAST'); sy += Math.max(5, b.h + 1.6) + 2.6; return; }
      font('bold', 7.6, [255, 255, 255]); const tw = doc.getTextWidth(clean(t)) + 6; doc.setFillColor(...TEAL); doc.roundedRect(x + 3, sy, tw, 5, 1.4, 1.4, 'F'); doc.text(clean(t), x + 6, sy + 3.5); sy += 7.6;
    };
    const item = (t: string) => {
      const iw = w - 10;
      if (DEV.test(t)) { const b = hiBlock(t, iw, 8, NAVY, false); doc.setFillColor(...TEAL); doc.circle(x + 5, sy + 1.7, 0.7, 'F'); doc.addImage(b.url, 'PNG', x + 7.4, sy, b.w, b.h, undefined, 'FAST'); sy += b.h + 1.4; return; }
      font('normal', 7.8, NAVY); const ls = wrap(t, iw);
      doc.setFillColor(...TEAL); doc.circle(x + 5, sy + 1.6, 0.7, 'F');
      ls.forEach((l, i) => { doc.text(l, x + 7.4, sy + 2.6 + i * 3.5); }); sy += ls.length * 3.5 + 1.4;
    };
    if (sideSvc.length) { tag(T('Services', 'सेवाएं')); sideSvc.forEach(item); sy += 3; }
    if (sideInt.length) { tag(T('Special interest', 'विशेष रुचि')); sideInt.forEach(item); }
  };
  const shiftBody = () => { if (SIDE) { M = M0 + SW + SGAP; CW = PW - M0 - M; } };

  drawHeader(); pageStart = y; const firstStart = y;

  /* ---------- patient strip (one ID only) ---------- */
  {
    const p = rx.patient;
    const when = fmtDate(rx.visitAt || rx.authorizedAt || rx.createdAt);
    const ageSex = [p.age ? fmtAgePdf(p.age, p.ageUnit) : '', p.sex || ''].filter(Boolean).join(' / ') || '-';
    const row2: string[] = [];
    if (L.showPhone && p.phone) row2.push(`Phone: ${fmtMobile(p.phone)}`);
    if (p.weight) row2.push(`Weight: ${p.weight} kg`);
    const allergy = p.allergies.trim() ? `Allergies: ${p.allergies.trim()}` : '';
    const noAllergy = /^(no known|nkda|nil|none|no allerg)/i.test(p.allergies.trim());
    const h = 12.2 + (row2.length ? 4.6 : 0) + (allergy ? heightOf(allergy, CW - 8, 8.5 * sc, 'bold') + 0.5 : 0) + 1.4;
    doc.setFillColor(...SURFACE); doc.roundedRect(M, y, CW, h, 1.6, 1.6, 'F');
    doc.setFillColor(...TEAL); doc.roundedRect(M, y, 1.3, h, 0.6, 0.6, 'F');
    font('bold', 6.2 * sc, [120, 132, 150]);
    doc.text('PATIENT', M + 4.5, y + 3.9); doc.text('AGE / SEX', M + 86 * CW / CW0, y + 3.9); doc.text('PATIENT ID', M + 122 * CW / CW0, y + 3.9); doc.text('DATE', RX - 3, y + 3.9, { align: 'right' });
    let yy = y + 8.9;
    if (DEV.test(p.name)) { let np = 10.5 * sc, b = hiBlock(p.name, 78, np, NAVY, true); while (b.h > np * 0.3528 * 1.75 && np > 6.5) { np -= 0.5; b = hiBlock(p.name, 78, np, NAVY, true); } doc.addImage(b.url, 'PNG', M + 4.5, yy - 4.4, b.w, b.h, undefined, 'FAST'); } else { let nt = 11 * sc; const nm = clean(p.name || 'Patient name not entered'); font('bold', nt, NAVY); while (doc.getTextWidth(nm) > 78 && nt > 6.5) { nt -= 0.5; font('bold', nt, NAVY); } doc.text(nm, M + 4.5, yy); }
    font('bold', 9.6 * sc, NAVY);
    doc.text(clean(ageSex), M + 86 * CW / CW0, yy);
    doc.text(clean(p.pid || '-'), M + 122 * CW / CW0, yy);
    font('bold', 9.6 * sc, NAVY); doc.text(when, RX - 3, yy, { align: 'right' });
    yy += 5;
    if (row2.length) { font('normal', 8.5 * sc, GREY); doc.text(clean(row2.join('     ')), M + 4.5, yy); yy += 4.6; }
    if (allergy) { font(noAllergy ? 'normal' : 'bold', 8.5 * sc, noAllergy ? GREY : RED); wrap(allergy, CW - 8).forEach((l) => { doc.text(l, M + 4.5, yy); yy += lh(8.5 * sc); }); }
    y += h + 3;
  }

  /* the side panel starts under the full-width patient strip */
  if (SIDE) { drawSide(y, true); shiftBody(); }

  /* ---------- clinical: compact label/value rows, trauma ticks, marked body figure ---------- */
  const figW = body ? body.w + 4 : 0;
  const textW = CW - figW;
  const yClin = y; const pageAtClin = doc.getNumberOfPages();
  const LBL = 26;
  const row = (label: string, text: string, bold = false, big = 1) => {
    if (!text.trim()) return;
    const w = textW - LBL;
    ensure(heightOf(text, w, 9.2 * sc * big) + 1);
    font('bold', 7.4 * sc, TEAL); doc.text(label.toUpperCase(), M, y + 3.1);
    const y0 = y; para(text, M + LBL, w, bold ? 'bold' : 'normal', 9.2 * sc * big, NAVY, 0.9);
    if (y < y0 + 4.2) y = y0 + 4.2;
  };
  if (c.injury) {
    ensure(6);
    font('bold', 7.4 * sc, TEAL); doc.text('TYPE', M, y + 3.1);
    const box = (x: number, on: boolean, label: string) => {
      doc.setDrawColor(...NAVY); doc.setLineWidth(0.3); doc.rect(x, y + 0.4, 3.2, 3.2);
      if (on) { doc.setLineWidth(0.55); doc.line(x + 0.6, y + 2.1, x + 1.4, y + 3); doc.line(x + 1.4, y + 3, x + 2.8, y + 0.8); }
      font(on ? 'bold' : 'normal', 9 * sc, NAVY); doc.text(label, x + 4.6, y + 3.2);
    };
    box(M + LBL, c.injury === 'trauma', 'Trauma'); box(M + LBL + 28, c.injury === 'nontrauma', 'Non-trauma');
    y += 5.6;
  }
  if (c.injury === 'trauma' && (c.doi || c.moi?.trim())) {
    const di = c.doi && /^\d{4}-\d{2}-\d{2}$/.test(c.doi) ? new Date(c.doi + 'T00:00:00') : null;
    const ref = new Date(rx.visitAt || rx.authorizedAt || rx.createdAt); ref.setHours(0, 0, 0, 0);
    const days = di ? Math.round((ref.getTime() - di.getTime()) / 86400000) : -1;
    const ago = days === 0 ? 'today' : days > 0 ? (days < 14 ? `${days} day${days === 1 ? '' : 's'} ago` : days < 70 ? `${Math.round(days / 7)} weeks ago` : `${Math.round(days / 30)} months ago`) : '';
    row('DOI', di ? fmtDate(di) + (ago ? ` (${ago})` : '') : '');
    row('MOI', (c.moi || '').trim());
  }
  if ((c.bodyParts || []).some((id) => detailOf(id))) row('Site', (c.bodyParts || []).map((id) => partLabel(id)).join('; '));
  if (rx.print.complaint) row('Complaint', numbered(c.complaint));
  if (c.diagnosis.trim()) row('Diagnosis', c.diagnosis.trim().toUpperCase() + (c.side && c.side !== 'N/A' ? ` (${c.side.toUpperCase()})` : ''), true, 1.12);
  row('Comorbidities', c.comorbidities || '');
  if (rx.print.examination) { const sh = splitHistory(c.examination); row('History', sh.hist); row('Examination', sh.exam.split(/[;\n]/).map((x) => x.trim()).filter((x) => x && !/:\s*$/.test(x)).join('; ')); }
  if (rx.assess?.print) { const at = rx.visitAt || rx.authorizedAt || rx.createdAt; const t = rxAssessText(rx, at); if (t) row('Assessment', t); }
  { // reviewed and advised investigations sit together in a lightly tinted box, so they are easy to find
    const items: [string, string][] = [];
    if (rx.reports?.print) { const t = repsText(rx); if (t) items.push(['Inv. reviewed', t]); }
    if (rx.print.investigations) { const t = printTests(c.investigations) + (c.invNote?.trim() && c.investigations.trim() ? `  (${c.invNote.trim()})` : ''); if (t.trim()) items.push(['Inv. advised', t]); }
    if (items.length) {
      const w = textW - LBL;
      const hh = items.reduce((a, [, t]) => a + Math.max(heightOf(t, w, 9.2 * sc) + 0.9, 4.2), 0) + 2.4 + (items.length > 1 ? 1.6 : 0);
      ensure(hh + 2.7); y += 1.2;
      const y0 = y; doc.setFillColor(...TINT1); doc.setDrawColor(...TEAL); doc.setLineWidth(0.3);
      doc.roundedRect(M - 1.5, y0, textW + 2.5, hh, 1.4, 1.4, 'FD');
      y += 1.2;
      items.forEach(([l, t], i) => {
        if (i > 0) { y += 0.6; doc.setDrawColor(...RULE); doc.setLineWidth(0.25); doc.line(M, y - 0.3, M + textW + 0.5, y - 0.3); y += 1; }
        row(l, t);
      });
      y = Math.max(y, y0 + hh) + 0.8;
    }
  }
  { const pl = procLine(rx); if (pl) row('Procedure', pl); }
  { const wl = woundLine(rx); if (wl) row('Wound', wl + (rx.wound?.pins?.length ? '  (marked on figure)' : '')); }
  if (rx.print.notes) row('Notes', c.notes);
  if (body && doc.getNumberOfPages() === pageAtClin) {
    doc.addImage(body.url, 'PNG', RX - body.w, yClin, body.w, body.h, undefined, 'FAST');
    y = Math.max(y, yClin + body.h + 1);
  }
  y += 1;

  /* ---------- medicines (compact) ---------- */
  if (rx.items.length) {
    ensure(22);
    font('bolditalic', 17 * sc, TEAL); doc.text('Rx', M, y + 6);
    doc.setDrawColor(210, 218, 228); doc.setLineWidth(0.25); doc.line(M + 12, y + 5, RX, y + 5);
    y += 9.5;
    const showIns = rx.showInstr !== false;
    /* few medicines: larger text so the page does not look empty */
    const nMed = rx.items.length;
    const ms = 1; // same type size for every prescription: fewer medicines no longer means bigger text (was 1.1x up to 3 medicines, 1.04x up to 5)
    void nMed;
    const lhSave = [lhK, hiK]; lhK = 1.28; hiK = 1.6;
    // column layout: Medicine | Dosage | Timing and duration | Qty (inner width w0 starts at M + 7)
    const w0 = CW - 7, cA = M + 7, cB = cA + w0 * 0.385, cC = cA + w0 * 0.545, wA = w0 * 0.365, wB = w0 * 0.15, wC = w0 * 0.3, cD = cA + w0;
    { ensure(6); font('bold', 7.2 * sc, TEAL); const hy = y + 2.4; doc.text('Medicine', cA, hy); doc.text('Dosage', cB, hy); doc.text('Timing  ·  Duration', cC, hy); doc.text('Qty', cD, hy, { align: 'right' });
      doc.setDrawColor(190, 205, 218); doc.setLineWidth(0.25); doc.line(M, y + 3.4, RX, y + 3.4); y += 4.8; }
    rx.items.forEach((it, idx) => {
      const t = itemTitle(it, L.nameDisplay, L.genericCaps);
      const indent = M + 7, w = CW - 7;
      const comp = it.ingredients.map((g) => `${g.name}${g.strength ? ' ' + g.strength : ''}`).join(' + ');
      const brandFirst = L.nameDisplay === 'brand' && !!it.brand;
      const compLine = (L.showComposition || brandFirst) && it.brand ? (brandFirst ? comp.replace(/Cholecalciferol \(Vitamin D3\)/g, 'Vitamin D3').replace(/ calcium (\d)/g, ' Ca $1') : (it.ingredients.length > 1 ? `Composition: ${comp}${it.manufacturer ? '  |  Mfr: ' + it.manufacturer : ''}` : '')) : '';
      const qty = computeQty(it);
      const parts: string[] = [];
      if (it.useTaper && it.taper.length) parts.push('Tapering schedule');
      else {
        parts.push(doseLabel(it) || '-');
        parts.push(freqLabel(it) + (dosePattern(it) ? ` (${dosePattern(it)})` : ''));
      }
      const tm = timingMeta(it.timing); if (tm) parts.push(tm.label);
      if (!it.useTaper && durationLabel(it)) parts.push(durationLabel(it));
      if (it.freq === 'SOS' && it.sosMax) parts.push(`max ${it.sosMax}/day`);
      if (it.route && it.route !== 'Oral') parts.push(it.route);
      if (qty.text) parts.push(`Qty ${qty.text}`);
      const partsLine = parts.join('   ·   ');
      const leadTxt = it.useTaper && it.taper.length ? 'Tapering schedule' : `${doseLabel(it) || '-'}    ${freqLabel(it)}${dosePattern(it) ? '  ' + dosePattern(it) : ''}`;
      const restTxt = [tm && tm.label, !it.useTaper && durationLabel(it), it.freq === 'SOS' && it.sosMax ? `max ${it.sosMax}/day` : '', it.route && it.route !== 'Oral' ? it.route : ''].filter(Boolean).join('   ·   ');
      const qtyTxt = qty.text ? `Qty ${qty.text}` : '';
      const ins = showIns ? itemInstructions(it, lang) : { en: '', hi: '', schedule: '' };
      let insText = lang === 'hi' ? ins.hi : ins.en;
      // the course length is already on the line above: do not say it twice (a hand-written instruction is left as typed)
      if (insText && !it.instructionOverride.trim() && !it.useTaper && it.duration) insText = insText.replace(/\s+for \d+ (?:day|days|week|weeks|month|months)(?=\W*$)/i, '').replace(/\s*\d+ (?:दिन|हफ़्ते|हफ्ते|सप्ताह|महीने|महीना|हफ्ता|दिनों) तक/, '');
      const nameFull = t.main + (t.sub ? '  ' + t.sub : '');
      const nSize = (brandFirst ? 9.8 : 10.2) * sc * ms, big = 9.6 * sc * ms, sm = 8.6 * sc * ms, cSz = 7.6 * sc * ms;
      const dL1 = it.useTaper && it.taper.length ? 'Tapering' : (doseLabel(it) || '-');
      const inj = isInjection(it) && it.route !== 'Oral';
      const dL2 = it.useTaper && it.taper.length ? '' : [inj ? it.route : '', dosePattern(it) || ''].filter(Boolean).join('  ');
      const cL1 = it.freq === 'SOS' && !it.useTaper ? `Only if needed${it.prnFor?.trim() ? ' for ' + it.prnFor.trim() : ''}` : ((tm && tm.label) || '');
      const cL2 = [!it.useTaper && it.freq !== 'SOS' ? freqLabel(it) : '', !it.useTaper && durationLabel(it), it.freq === 'SOS' && it.sosMax ? `max ${it.sosMax}/day` : '', it.freq === 'SOS' && it.prnGapHrs ? `${it.prnGapHrs}h apart` : '', it.route && it.route !== 'Oral' && !inj ? it.route : ''].filter(Boolean).join('  ·  ');
      font('bold', nSize, NAVY); const nLines = wrap(`${idx + 1}.  ` + t.main, wA - 0.5);
      let need = nLines.length * lh(nSize) + (t.sub ? lh(8.8 * sc * ms) : 0) + (compLine ? heightOf(compLine, wA, cSz) : 0) + 1;
      need = Math.max(need, (dL2 ? 2 : 1) * lh(big), (cL1 ? heightOf(cL1, wC, sm) : 0) + (cL2 ? heightOf(cL2, wC, sm) : 0));
      if (insText) need += lang === 'hi' ? hiBlock(insText, w - 2, 8.8 * sc * ms, NAVY).h : heightOf(insText, w - 2, 8.5 * sc * ms, 'italic');
      ensure(Math.min(need + 1, 40));
      const y0 = y; let yEnd = y;
      { // medicine column: number badge, brand, salt under it
        const nb = nSize * 0.3528 * 0.9; const cy = y + nb - 1.1;
        doc.setFillColor(...TEAL); doc.circle(M + 2.3, cy, 2.3, 'F'); font('bold', 7.6, [255, 255, 255]); doc.text(String(idx + 1), M + 2.3, cy + 1, { align: 'center' });
        font('bold', nSize, NAVY); wrap(t.main, wA - 0.5).forEach((l, i, arr) => { doc.text(l, cA, y + nb); if (i === arr.length - 1 && t.sub) { const tw = doc.getTextWidth(l + '  '); font('normal', 8.8 * sc * ms, GREY); doc.text(clean(t.sub), cA + tw, y + nb); font('bold', nSize, NAVY); } y += lh(nSize); });
        if (compLine) para(compLine, cA, wA, 'normal', cSz, [105, 116, 132]);
        yEnd = Math.max(yEnd, y);
      }
      { // dosage column: what to take, then the pattern
        y = y0; const base = y + big * 0.3528 * 0.9;
        font('bold', big, NAVY); doc.text(clean(dL1), cB, base); y += lh(big);
        if (dL2) { font('bold', big, NAVY); doc.text(clean(dL2), cB, y + big * 0.3528 * 0.9); y += lh(big); }
        yEnd = Math.max(yEnd, y);
      }
      { // timing column: when, then how often and for how long
        y = y0;
        if (cL1) para(cL1, cC, wC, 'bold', sm, [30, 64, 110]);
        if (cL2) para(cL2, cC, wC, 'normal', sm, [30, 64, 110]);
        yEnd = Math.max(yEnd, y);
      }
      if (qty.text) { font('bold', 8.2 * sc * ms, NAVY); doc.text(clean(qty.text), cD, y0 + big * 0.3528 * 0.9, { align: 'right' }); }
      y = yEnd;
      void nameFull; void partsLine; void leadTxt; void restTxt; void qtyTxt;
      if (it.useTaper && it.taper.length) {
        const steps = it.taper.map((s, i) => `Step ${i + 1}: ${s.dose} ${it.doseUnit}${s.dose > 1 ? 's' : ''} x ${s.timesPerDay}/day for ${s.days} day${s.days > 1 ? 's' : ''}`).join('   ');
        para(steps, indent, w, 'normal', 8.4 * sc * ms, NAVY);
      }
      if (insText) { if (lang === 'hi') hiPara(insText, indent, w - 2, 8.8 * sc * ms, [70, 82, 100], false); else para(insText, indent, w - 2, 'italic', 8.5 * sc * ms, [70, 82, 100]); }
      y += (dense ? 1.5 : 1.7 + (ms - 1) * 6) * Math.min(1, 0.5 + fit / 2);
      if (idx < rx.items.length - 1) { try { doc.setDrawColor(215, 222, 232); doc.setLineWidth(0.2); (doc as any).setLineDashPattern([0.6, 0.9], 0); doc.line(indent, y - 0.9, RX, y - 0.9); (doc as any).setLineDashPattern([], 0); } catch { /* cosmetic */ } }
    });
    lhK = lhSave[0]; hiK = lhSave[1];
    y += 0.5;
  }

  /* ---------- advice (short, one language) ---------- */
  const advice = c.advice.map((a) => a.trim()).filter(Boolean);
  const secs = (c.adviceSecs || []).filter((x) => x.t.trim() && SEC_BY[x.k]);
  const flags = (c.redFlags || '').trim();
  if (advice.length || secs.length || flags) {
    ensure(12);
    font('bold', 8 * sc, TEAL); doc.text('ADVICE', M, y + 2.8); doc.setDrawColor(210, 218, 228); doc.setLineWidth(0.25); doc.line(M + 15, y + 2.1, RX, y + 2.1); y += 4.6;
    const LW = 29;
    const put = (text: string, x: number, w: number, size: number, color: [number, number, number], bold: boolean) => {
      if (DEV.test(text)) hiPara(text, x, w, size, color, bold, 0.3); else para(text, x, w, bold ? 'bold' : 'normal', size, color, 0.3);
    };
    const hgt = (text: string, w: number, size: number, bold: boolean) => (DEV.test(text) ? hiBlock(text, w, size, NAVY, bold).h : heightOf(text, w, size, bold ? 'bold' : 'normal'));
    secs.forEach((x) => {
      const def = SEC_BY[x.k]; const lab = def ? (lang === 'hi' ? def.hi : def.en) : x.k;
      const body = secText(def ? def.k : 'activity', x.t, lang === 'hi');
      ensure(Math.max(hgt(body, CW - LW, 9 * sc, false), hgt(lab, LW - 2, 8.4 * sc, true)) + 1);
      const y0 = y;
      put(lab, M, LW - 2, 8.4 * sc, TEAL, true); const y1 = y; y = y0;
      put(body, M + LW, CW - LW, 9 * sc, NAVY, false); y = Math.max(y, y1) + 0.6;
    });
    if (flags) {
      const t = lang === 'hi' ? SEC_BY.red.hi : SEC_BY.red.en;
      const body = secText('red', flags, lang === 'hi');
      const hh = hgt(t, CW - 6, 8.4 * sc, true) + hgt(body, CW - 6, 8.8 * sc, false) + 3.6;
      ensure(hh + 1.5); y += 0.6;
      doc.setFillColor(253, 238, 238); doc.setDrawColor(214, 110, 110); doc.setLineWidth(0.3); doc.roundedRect(M, y, CW, hh, 1.4, 1.4, 'FD');
      y += 1.4; put(t, M + 3, CW - 6, 8.4 * sc, [165, 40, 40], true); y += 0.4; put(body, M + 3, CW - 6, 8.8 * sc, [120, 30, 30], false); y = Math.max(y, y + 1.4) + 1.2;
    }
    // one language for the whole advice block: Hindi only when every line has a Hindi version, else all lines stay as written
    const hiAll = lang === 'hi'; // each line in Hindi when it has a Hindi version, otherwise as written
    advice.forEach((a) => {
      const text = hiAll && !DEV.test(a) ? adviceHi(a) || a : a;
      // move to the next page first, so a bullet is never left alone at the foot of a page
      ensure(DEV.test(text) ? hiBlock(text, CW - 5, 9 * sc, NAVY, false).h : heightOf(text, CW - 5, 9 * sc, 'normal'));
      doc.setFillColor(...TEAL); doc.circle(M + 1.6, y + 2, 0.55, 'F');
      if (DEV.test(text)) hiPara(text, M + 5, CW - 5, 9 * sc, NAVY, false, 0.5);
      else { para(text, M + 5, CW - 5, 'normal', 9 * sc, NAVY, 0.5); }
    });
    y += 1;
  }

  /* ---------- next visit: just a date + one light line ---------- */
  const refDate = new Date(rx.visitAt || rx.authorizedAt || rx.createdAt);
  const fuDate = rx.followUpDays > 0 ? addDays(refDate, rx.followUpDays) : null;
  const nt = (c.nextTests || '').trim();
  if (fuDate) {
    ensure(14);
    const wd = fuDate.toLocaleDateString('en-GB', { weekday: 'long' });
    doc.setFillColor(...TINT2); doc.roundedRect(M, y, CW, 7.6, 1.4, 1.4, 'F');
    doc.setFillColor(...TEAL); doc.roundedRect(M, y, 1.3, 7.6, 0.6, 0.6, 'F');
    font('bold', 10.6 * sc, TEAL);
    doc.text(`Next visit: ${fmtDate(fuDate)} (${wd})   ·   in ${rx.followUpDays} days`, M + 4, y + 5.1);
    y += 9;
    const note = T('Please bring this prescription and your previous reports on the next visit.', 'अगली बार यह पर्चा और पुरानी जाँच रिपोर्ट साथ लाएँ।');
    para(note, M, CW, 'normal', 8.2 * sc, GREY, 0.6);
  }
  if (nt) { // tests to get done before the next visit: a clear box, not a grey footnote
    const txt = `${T('Tests before the next visit', 'अगली बार से पहले जाँच कराएँ')}: ${nt}`;
    ensure(heightOf(txt, CW - 6, 8.8 * sc, 'bold') + 5);
    const y0 = y; y += 1.6;
    para(txt, M + 3, CW - 6, 'bold', 8.8 * sc, NAVY, 0.4);
    doc.setDrawColor(...TEAL); doc.setLineWidth(0.3); doc.roundedRect(M, y0, CW, y - y0 + 0.6, 1.4, 1.4, 'S'); y += 3;
  }
  const wa = fmtMobile((clinic.whatsapp || '').trim()), an = (clinic.appointmentNote || '').trim();
  if (wa) para(`${T('For any problem, WhatsApp', 'कोई परेशानी हो तो व्हाट्सऐप करें')}: ${wa}`, M, CW, 'bold', 8.6 * sc, NAVY, 0.4);
  if (an) para(an, M, CW, 'normal', 8 * sc, GREY, 0.4);

  /* ---------- authorisation block: QR (left) | stamp | signature (right) - never overlapping ---------- */
  const capacity = PH - FOOT - BLOCK_H - (usedPrev ? 0 : 0);
  const needed = usedPrev + (y - pageStart);
  const ratio = needed > 0 ? (capacity - firstStart) / needed : 1;
  if (y > PH - FOOT - BLOCK_H) turnPage();
  const sigBottom = PH - FOOT;
  const lineY = sigBottom - 11;
  const colW = 60, gap = 9;
  let sigLeft = RX - colW, sealX = 0;
  if (showSeal) {
    if (L.sealLeft) sealX = sigLeft - gap - sealW; else { sealX = RX - sealW; sigLeft = sealX - gap - colW; }
  }
  const sigRight = sigLeft + colW;
  if (showSig && sigSize) {
    let w = Math.min(snap.signature.widthMm, colW); let h = w * (sigSize.h / sigSize.w);
    if (h > 20) { h = 20; w = h * (sigSize.w / sigSize.h); }
    try { doc.addImage(snap.signature.dataUrl, 'PNG', sigRight - colW / 2 - w / 2 + snap.signature.offsetX, lineY - h - 0.5 + snap.signature.offsetY, w, h, undefined, 'FAST'); } catch { /* an unreadable image must not stop the prescription from being made */ }
  }
  doc.setDrawColor(...NAVY); doc.setLineWidth(0.3); doc.line(sigLeft, lineY, sigRight, lineY);
  font('bold', 9.3 * sc, NAVY); doc.text(clean(drName(snap.doctor.fullName)), sigRight - colW / 2, lineY + 4.2, { align: 'center' });
  font('normal', 7.8 * sc, GREY);
  let ty = lineY + 7.8;
  if (snap.doctor.qualifications) { wrap(clean(snap.doctor.qualifications), colW + 4).slice(0, 2).forEach((l) => { doc.text(l, sigRight - colW / 2, ty, { align: 'center' }); ty += 3.4; }); }
  /* registration number: one line above both the stamp and the signature */
  const sealBottom = sigBottom - 1;
  const imgTop = Math.min(lineY - 20, showSeal ? sealBottom - sealH : lineY - 20);
  if (snap.doctor.regNo && LH) {
    const cx = showSeal ? (Math.min(sealX, sigLeft) + sigRight) / 2 : sigRight - colW / 2;
    font('bold', 8.4 * sc, NAVY);
    doc.text(clean('Reg. No.: ' + snap.doctor.regNo + (snap.doctor.regCouncil ? ' (' + snap.doctor.regCouncil + ')' : '')), cx, imgTop - 2, { align: 'center' });
  }
  if (showSeal && sealSize) try { doc.addImage(sealUrl, 'PNG', sealX + snap.seal.offsetX, sealBottom - sealH + snap.seal.offsetY, sealW, sealH, undefined, 'FAST'); } catch { /* unreadable seal image: skip it */ }
  if (qrBody.length) {
    const n = qrBody.length, qs = (n > 1 ? 11.5 : 13) * (dense ? 0.88 : 1), qy = sigBottom - qs - 7;
    const avail0 = Math.max(24, Math.min(showSeal ? sealX : sigLeft, sigLeft) - M - 3);
    const cw = n > 1 ? Math.min(23, avail0 / n) : avail0;
    const caps = {
      guide: n > 1 ? T('Scan: your condition guide', 'स्कैन करें: बीमारी की जानकारी') : T('Scan to learn about your condition', 'अपनी बीमारी के बारे में जानने के लिए स्कैन करें'),
      map: T('Scan: clinic location', 'स्कैन करें: क्लिनिक का पता'),
      wa: T('Scan: WhatsApp for appointment / emergency', 'स्कैन करें: WhatsApp अपॉइंटमेंट / इमरजेंसी'),
      book: T('Scan: book your next appointment', 'स्कैन करें: अगली अपॉइंटमेंट बुक करें'),
      custom: (snap.doctor.qrCustom?.caption || '').trim() || T('Scan for more information', 'अधिक जानकारी के लिए स्कैन करें'),
    };
    const yy0 = y;
    qrBody.forEach((q, i) => {
      const qx = M + i * cw;
      doc.addImage(q.url, 'PNG', qx, qy, qs, qs, undefined, 'FAST');
      const cap = caps[q.kind], w = cw - 1.5;
      const cy = qy + qs + 1.2;
      if (lang === 'hi') { const b = hiBlock(cap, w, 6.4, GREY); doc.addImage(b.url, 'PNG', qx, cy, b.w, b.h, undefined, 'FAST'); }
      else { font('normal', 6.4, GREY); wrap(cap, w).slice(0, 3).forEach((l, k) => doc.text(l, qx, cy + 2.2 + k * 2.6)); }
    });
    y = yy0;
  }

  /* ---------- footers & watermark ---------- */
  const total = doc.getNumberOfPages();
  M = M0; CW = CW0;
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    if (opts.draft) {
      try {
        (doc as any).setGState(new (doc as any).GState({ opacity: 0.09 }));
        font('bold', 90, NAVY); doc.text('DRAFT', PW / 2, PH / 2 + 10, { align: 'center', angle: 35 });
        (doc as any).setGState(new (doc as any).GState({ opacity: 1 }));
      } catch { /* watermark is cosmetic */ }
    }
    font('normal', 7.5, GREY);
    const left = opts.draft ? 'DRAFT - not authorised by the doctor' : `Rx ${rx.rxNo}  |  Authorised ${fmtDateTime(rx.visitAt || rx.authorizedAt || Date.now())}`;
    if (LH) {
      /* the letterhead prints its own footer: only a small Rx / page line just above that area */
      const fy = PH - FB - 1.5;
      doc.text(clean(left), M, fy);
      if (total > 1) doc.text(`Page ${i} of ${total}`, RX, fy, { align: 'right' });
      continue;
    }
    doc.setDrawColor(210, 218, 228); doc.setLineWidth(0.25); doc.line(M, PH - 12, RX, PH - 12);
    doc.text(clean(left), M, PH - 8);
    const brand = !opts.draft && snap.doctor.showBrand !== false ? 'Made with MedScript \u00B7 medscript.co.in' : '';
    const right = [total > 1 ? `Page ${i} of ${total}` : '', brand].filter(Boolean).join('   |   ');
    if (right) { font('normal', 7, GREY); doc.text(right, RX, PH - 8, { align: 'right' }); font('normal', 7.5, GREY); }
    const addr = [clinic.name, clinic.address].filter((x) => x && x.trim()).join(', ');
    if (addr) { let fs = 7.8; font('bold', fs, NAVY); while (fs > 5.8 && doc.getTextWidth(clean(addr)) > CW) { fs -= 0.2; font('bold', fs, NAVY); } doc.text(clean(addr), PW / 2, PH - 4.2, { align: 'center', maxWidth: CW }); }
    if (L.footerNote.trim()) { font('italic', 7, GREY); doc.text(clean(L.footerNote), PW / 2, PH - 8, { align: 'center', maxWidth: 80 }); }
  }
  return { blob: doc.output('blob'), pages: total, ratio, fit };
}

/** Readable first: normal size; if it spills, try a little smaller (never below 0.8, and at most three extra renders: they are slow with Hindi text).
 *  Rather than shrink the print into tiny type, a long prescription is allowed to run onto a second page. */
/** several complaints, one per line, print as 1. 2. 3.; a single complaint stays as written */
const numbered = (t: string) => { const L = (t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean); return L.length > 1 ? L.map((x, i) => `${i + 1}. ${x.replace(/^\d+[.)]\s*/, '')}`).join('\n') : (t || ''); };
export async function buildPdf(rx: Prescription, snap: DoctorSnapshot, opts: PdfOpts): Promise<{ blob: Blob; pages: number; fit: number }> {
  const first = await renderPdf(rx, snap, opts, 1);
  if (first.pages === 1) return first;
  // everything on ONE page matters most: find the largest type size that still fits (a few quick renders, closing in from the estimate)
  const floor = rx.items.length <= 10 ? 0.55 : 0.62; // up to 10 medicines always stay on one page
  const r2 = (n: number) => Math.round(n * 1000) / 1000;
  let best: Awaited<ReturnType<typeof renderPdf>> | null = null;
  let failAt = 1;
  let f = Math.max(floor, Math.min(0.99, r2(first.ratio * 0.995)));
  for (let i = 0; i < 9; i++) {
    const r = await renderPdf(rx, snap, opts, f);
    if (r.pages === 1) {
      if (!best || f > best.fit) best = r;
      if (failAt - f <= 0.006) break;
      f = r2((f + failAt) / 2);
    } else {
      failAt = f;
      if (f <= floor) break;
      f = best ? r2((best.fit + f) / 2) : Math.max(floor, r2(f * 0.93));
    }
    if (best && Math.abs(f - best.fit) < 0.004) break;
  }
  if (best) return best;
  return renderPdf(rx, snap, opts, 0.9); // truly too long: stay readable and run to a second page
}

export async function sealFor(snap: DoctorSnapshot) {
  return snap.seal.mode === 'generated' ? renderSeal(snap.seal, snap.doctor, snap.clinic) : '';
}
export { freqMeta };

/** One calibration page: print it on the pre-printed letterhead and check that the shaded areas cover the printed header and footer. */
export async function letterheadTestPdf(top: number, bottom: number, clinicName = ''): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const PW = 210, PH = 297, fb = Math.max(8, bottom), foot = fb + 8;
  doc.setFillColor(254, 226, 226); doc.rect(0, 0, PW, top + 1, 'F'); doc.rect(0, PH - fb, PW, fb, 'F');
  doc.setDrawColor(220, 38, 38); doc.setLineWidth(0.4); doc.line(0, top + 1, PW, top + 1); doc.line(0, PH - fb, PW, PH - fb);
  doc.setDrawColor(37, 99, 235); doc.setLineWidth(0.25); doc.setLineDashPattern([1.5, 1.5], 0); doc.line(0, PH - foot, PW, PH - foot); doc.setLineDashPattern([], 0);
  doc.setTextColor(185, 28, 28); doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
  doc.text(`Header space: ${top} mm (your printed header must end above the red line)`, PW / 2, top - 3, { align: 'center' });
  doc.text(`Footer space: ${fb} mm (your printed footer must start below this red line)`, PW / 2, PH - fb + 5, { align: 'center' });
  doc.setTextColor(30, 64, 175); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  doc.text('Blue dashed line: the signature and stamp end here', PW / 2, PH - foot - 1.5, { align: 'center' });
  doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text('Letterhead test page' + (clinicName ? ' - ' + clinicName : ''), PW / 2, top + 14, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  const lines = ['1. Print this page at 100% (Actual size), not "Fit to page".', '2. Print it on your letterhead, or hold it against the letterhead and a light.', '3. The prescription is written between the two red lines.', '4. If the printed header or footer crosses a red line, change the mm value in Settings and print again.'];
  lines.forEach((l, i) => doc.text(l, 20, top + 26 + i * 7));
  doc.setDrawColor(100, 116, 139); doc.setLineWidth(0.2); doc.setFontSize(7); doc.setTextColor(100, 116, 139);
  for (let mm = 0; mm <= PH; mm += 10) { doc.line(0, mm, mm % 50 === 0 ? 8 : 4, mm); if (mm % 50 === 0) doc.text(String(mm), 9, mm + 1); }
  return doc.output('blob');
}
