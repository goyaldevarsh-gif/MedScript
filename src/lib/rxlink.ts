import type { Prescription } from './types';
import { adviceAll } from '../data/adviceSecs';
import { itemInstructions, slotsFor } from './dosage';
import { followUpOn } from './share';
import { cqRxLinkCreate, cqWho } from './clinicq';
import { db } from './db';
import { fixBase, bookLink, guessCqId } from '../pages/Booking';

export const RX_LINK_DAYS = 90;
export const RX_LINK_BASE = 'https://book.medscript.co.in/#/r/';
const ALNUM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
/** 24 random letters and digits (about 143 bits): the link cannot be guessed */
export function newRxToken(): string { const b = new Uint8Array(24); crypto.getRandomValues(b); return Array.from(b, (x) => ALNUM[x % ALNUM.length]).join(''); }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const cut = (s: string, n: number) => (s || '').trim().slice(0, n);

/** What the patient page shows. Plain text only: first name, medicines, advice, next visit. No phone, no internal notes, nothing from OrthoVault. */
export async function rxLinkDoc(rx: Prescription, now = Date.now()): Promise<Record<string, unknown>> {
  const snap = rx.doctorSnapshot; const hi = rx.lang === 'hi'; const c = rx.clinical; const fu = followUpOn(rx);
  const meds = rx.items.slice(0, 30).map((it) => {
    const n = [((it.brand ? it.brand.toUpperCase() : it.generic) || '').trim(), (it.strength || '').trim()].filter(Boolean).join(' ');
    const ins = itemInstructions(it, hi ? 'hi' : 'en'); const d = (hi ? ins.hi : ins.en) || ins.en || ins.hi || '';
    const s = it.useTaper || it.freq === 'SOS' ? [] : slotsFor(it);
    return { n: cut(n, 120), d: cut(d, 300), ...(s.length ? { s } : {}) };
  });
  const base = fixBase((await db.settings.get('bookbase'))?.value as string);
  const ids = ((await db.settings.get('bookids'))?.value || {}) as Record<string, string>;
  const clinic = snap?.clinic; const book = clinic ? bookLink(base, ids[clinic.id] || guessCqId(clinic)) : '';
  const out: Record<string, unknown> = {
    v: 1, clinic: cut(clinic?.name || '', 120), doctor: cut(snap?.doctor.fullName || '', 120), patient: cut((rx.patient.name || '').trim().split(/\s+/)[0], 60),
    lang: hi ? 'hi' : 'en', date: iso(new Date(rx.visitAt || rx.authorizedAt || rx.createdAt)), meds, createdAt: now, expiresAt: now + RX_LINK_DAYS * 86400000,
  };
  if (c.diagnosis?.trim()) out.dx = cut(c.diagnosis, 300);
  const adv = adviceAll(c).slice(0, 40).map((a) => cut(a, 300)); if (adv.length) out.advice = adv;
  if (fu) out.fu = iso(fu);
  if (c.nextTests?.trim()) out.tests = cut(c.nextTests, 300);
  if (/^https:\/\//.test(book)) out.book = cut(book, 300);
  return out;
}

/** make the link and return it; null when ClinicQ is not connected on this device */
export async function makeRxLink(rx: Prescription): Promise<string | null> {
  const w = await cqWho().catch(() => null); if (!w) return null;
  const token = newRxToken(); const ok = await cqRxLinkCreate(token, await rxLinkDoc(rx)); return ok ? RX_LINK_BASE + token : null;
}

export function rxLinkMessage(rx: Prescription, doctorName: string, link: string): string {
  const hi = rx.lang === 'hi'; const c = rx.doctorSnapshot?.clinic; const dr = doctorName || (hi ? 'आपके डॉक्टर' : 'your doctor');
  return hi
    ? [`नमस्ते ${rx.patient.name},`, `${dr}${c?.name ? ` (${c.name})` : ''} की ओर से आपका पर्चा यहाँ देखें: दवाइयाँ समय के हिसाब से, सलाह और अगली विज़िट की तारीख।`, link, 'यह लिंक आगे किसी को न भेजें।'].join('\n')
    : [`Hello ${rx.patient.name},`, `Your prescription from ${dr}${c?.name ? ` (${c.name})` : ''} is here: medicines by time of day, advice and your next visit date.`, link, 'Please do not forward this link.'].join('\n');
}
