import { db } from './db';
import { cqUsagePut } from './clinicq';

/** Anonymous usage counts for the owner's dashboard. Numbers and dates only: never a patient, a medicine or any text from a record. */
export interface Usage { email: string; created: number; lastSeen: number; rx: number; final: number; rx7: number; rx30: number; patients: number; bills: number; bills30: number }
const DAY = 86400000;
const KEY = 'ms-usage-at';

export async function collectUsage(email: string, created: number, now = Date.now()): Promise<Usage> {
  const d7 = now - 7 * DAY, d30 = now - 30 * DAY;
  const [rx, final, rx7, rx30, patients, invs] = await Promise.all([
    db.prescriptions.count(),
    db.prescriptions.where('status').equals('final').count(),
    db.prescriptions.where('createdAt').above(d7).and((r) => r.status === 'final').count(),
    db.prescriptions.where('createdAt').above(d30).and((r) => r.status === 'final').count(),
    db.patients.count(),
    db.invoices.toArray(),
  ]);
  return { email: email.toLowerCase(), created: created > 0 ? created : 0, lastSeen: now, rx, final, rx7, rx30, patients, bills: invs.length, bills30: invs.filter((i) => i.createdAt > d30).length };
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
