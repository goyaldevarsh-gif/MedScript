import { db } from './db';
import { cqUsagePut } from './clinicq';
import { TRIAL_DAYS } from './licence';
import { toISODate } from './util';

/** Anonymous usage counts for the owner's dashboard. Numbers and dates only: never a patient, a medicine or any text from a record. */
export interface Usage {
  email: string; created: number; lastSeen: number; rx: number; final: number; rx7: number; rx30: number; patients: number; bills: number; bills30: number;
  /** per day, last 62 days: [finished prescriptions made, bills made]. Counts only. */ daily?: Record<string, [number, number]>;
  /** days (YYYY-MM-DD) this doctor opened the app while signed in, last 62 */ act?: string[];
  /** invite code of the doctor whose link this doctor first opened */ ref?: string;
}
import { refCode, storedRef } from './referral';
const DAY = 86400000;
const KEY = 'ms-usage-at';

export async function collectUsage(email: string, created: number, now = Date.now()): Promise<Usage> {
  const d7 = now - 7 * DAY, d30 = now - 30 * DAY;
  const d62 = now - 62 * DAY;
  const [rx, final, rx7, rx30, patients, invs, recent] = await Promise.all([
    db.prescriptions.count(),
    db.prescriptions.where('status').equals('final').count(),
    db.prescriptions.where('createdAt').above(d7).and((r) => r.status === 'final').count(),
    db.prescriptions.where('createdAt').above(d30).and((r) => r.status === 'final').count(),
    db.patients.count(),
    db.invoices.toArray(),
    db.prescriptions.where('createdAt').above(d62).and((r) => r.status === 'final').toArray(),
  ]);
  const daily: Record<string, [number, number]> = {};
  const bump = (t: number, k: 0 | 1) => { const d = toISODate(new Date(t)); (daily[d] ||= [0, 0])[k]++; };
  for (const r of recent) bump(r.createdAt, 0);
  for (const i of invs) if (i.createdAt > d62) bump(i.createdAt, 1);
  let act: string[] = []; try { act = JSON.parse(localStorage.getItem('ms-act') || '[]'); } catch { /* ignore */ }
  const today = toISODate(new Date(now)); act = [...new Set([...(Array.isArray(act) ? act : []), today])].sort().slice(-62);
  try { localStorage.setItem('ms-act', JSON.stringify(act)); } catch { /* ignore */ }
  const ref = storedRef();
  return { ...(ref && ref !== refCode(email) ? { ref } : {}), daily, act, email: email.toLowerCase(), created: created > 0 ? created : 0, lastSeen: now, rx, final, rx7, rx30, patients, bills: invs.length, bills30: invs.filter((i) => i.createdAt > d30).length };
}

/** Sends the counts at most once a day per device. Silent on any failure (offline, rules not published yet) and tried again later. */
export async function reportUsage(uid: string, email: string, created: number): Promise<void> {
  try {
    const last = Number(localStorage.getItem(KEY)) || 0;
    if (Date.now() - last < 20 * 3600 * 1000) return;
    await cqUsagePut(uid, await collectUsage(email, created));
    localStorage.setItem(KEY, String(Date.now()));
  } catch { /* ignore */ }
}

export function usageSummary(rows: Usage[], paidEmails: string[] = [], now = Date.now()) {
  const sum = (f: (u: Usage) => number) => rows.reduce((a, u) => a + f(u), 0);
  const paid = new Set(paidEmails.map((e) => e.toLowerCase()));
  return {
    doctors: rows.length,
    active7: rows.filter((u) => now - u.lastSeen < 7 * DAY).length,
    activated: rows.filter((u) => u.final >= 5).length, // made at least 5 finished prescriptions
    tried: rows.filter((u) => u.final >= 1).length,
    paid: rows.filter((u) => paid.has(u.email)).length,
    rx: sum((u) => u.final), rx7: sum((u) => u.rx7), bills: sum((u) => u.bills), bills30: sum((u) => u.bills30), patients: sum((u) => u.patients),
  };
}

/* ---------- analytics for the owner's dashboard (pure, tested) ---------- */
export const lastDays = (n: number, now = Date.now()): string[] => Array.from({ length: n }, (_, i) => toISODate(new Date(now - (n - 1 - i) * DAY)));
export interface Point { date: string; rx: number; bills: number; active: number; signups: number; doctors: number }
export function trend(rows: Usage[], n: number, now = Date.now()): Point[] {
  const dates = lastDays(n, now);
  let before = rows.filter((u) => u.created > 0 && toISODate(new Date(u.created)) < dates[0]).length;
  return dates.map((date) => {
    const signups = rows.filter((u) => u.created > 0 && toISODate(new Date(u.created)) === date).length; before += signups;
    return { date, signups, doctors: before, rx: rows.reduce((a, u) => a + (u.daily?.[date]?.[0] || 0), 0), bills: rows.reduce((a, u) => a + (u.daily?.[date]?.[1] || 0), 0), active: rows.filter((u) => u.act?.includes(date)).length };
  });
}
/** the sum of a field over the last n days and over the n days before them (only when 2n days of history exist) */
export function change(points: Point[], k: 'rx' | 'bills' | 'active' | 'signups', n: number) {
  const cur = points.slice(-n).reduce((a, p) => a + p[k], 0);
  const prev = points.length >= 2 * n ? points.slice(-2 * n, -n).reduce((a, p) => a + p[k], 0) : null;
  return { cur, prev, pct: prev === null ? null : prev === 0 ? (cur > 0 ? 100 : 0) : Math.round(((cur - prev) / prev) * 100) };
}
export type DocState = 'paying' | 'free' | 'granted' | 'trial' | 'expired';
export function docState(u: Pick<Usage, 'created'>, lic: { plan: string; until: number } | undefined, now = Date.now()): DocState {
  if (lic && lic.until > now) return lic.plan === 'free' ? 'free' : lic.plan === 'trial' ? 'granted' : 'paying';
  return u.created > 0 && u.created + TRIAL_DAYS * DAY > now ? 'trial' : 'expired';
}

/** doctors who opened the app on at least one day of the last n days (prev: the n days before those) */
export function activeIn(rows: Usage[], n: number, prev = false, now = Date.now()): number {
  const days = new Set(lastDays(2 * n, now).slice(prev ? 0 : n));
  return rows.filter((u) => (u.act || []).some((d) => days.has(d)) || (!prev && days.has(toISODate(new Date(u.lastSeen))))).length;
}
