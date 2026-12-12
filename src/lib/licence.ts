import { useCallback, useEffect, useState } from 'react';
import { db, getSettings } from './db';
import { cqAuthInfo, cqIsAdmin, cqLicenceRead } from './clinicq';
import { reportUsage } from './usage';

/* 15 days free from the day the account is created, then a paid licence (or a free one given by the admin) is needed.
   Existing installs (already set up, or with patients) are grandfathered and never locked. Data is never deleted:
   a locked app still lets the doctor download a backup. */
export const PAY = { monthly: 'https://rzp.io/rzp/aDsEXsRC', yearly: 'https://rzp.io/rzp/4ksXUSp' };
export const TRIAL_DAYS = 15;
export const FOREVER = 4000000000000;
const DAY = 86400000;
const KEY = 'ms-lic';

export type LicState = { state: 'loading' | 'ok' | 'trial' | 'expired' | 'signedout'; days?: number; until?: number; email?: string };

async function grandfathered(): Promise<boolean> {
  const got = await db.settings.get('licgrand');
  if (got) return !!got.value;
  const s = await getSettings();
  const v = !!s.setupDone || (await db.patients.count()) > 0;
  await db.settings.put({ key: 'licgrand', value: v });
  return v;
}

type Cache = { email: string; until: number; admin: boolean; created?: number };
const readCache = (): Cache | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };

export function decide(created: number, until: number, admin: boolean, now = Date.now()): LicState {
  if (admin) return { state: 'ok' };
  if (until > now) return { state: 'ok', until };
  const left = Math.ceil((created + TRIAL_DAYS * DAY - now) / DAY);
  return left > 0 ? { state: 'trial', days: left } : { state: 'expired' };
}

export type Seen = { e: string; c: number };
/** One mistake is forgiven: the first two accounts a device sees each get their own 15 days (a test or wrong email, then the real one).
 *  From the third account on, the trial counts from the earliest account on that device, so endless fresh emails do not give endless trials. */
export function trialStartFor(created: number, email: string, seen: Seen[]): { start: number; seen: Seen[] } {
  const m = new Map<string, number>();
  for (const x of [...seen, { e: email, c: created }]) if (x.e && x.c > 0) m.set(x.e, Math.min(m.get(x.e) ?? Infinity, x.c));
  const list = [...m].map(([e, c]) => ({ e, c })).sort((a, b) => a.c - b.c).slice(0, 8);
  const start = created > 0 && list.length > 2 ? Math.min(created, ...list.map((x) => x.c)) : created;
  return { start, seen: list };
}

/** No internet and no way to reach the account: decide from what was saved last time, trial end included. */
export function offlineState(c: Cache | null, now = Date.now()): LicState {
  if (!c) return { state: 'signedout' };
  if (!c.created) return { state: 'ok' }; // saved by an older version without the start date: fixed at the next online check
  return { ...decide(c.created, c.until, c.admin, now), email: c.email };
}

async function deviceTrialStart(created: number, email: string): Promise<number> {
  try {
    let ls: Seen[] = []; try { ls = JSON.parse(localStorage.getItem('ms-seen') || '[]'); } catch { /* ignore */ }
    const dbv = ((await db.settings.get('trialseen'))?.value as Seen[] | undefined) || [];
    const r = trialStartFor(created, email, [...(Array.isArray(ls) ? ls : []), ...(Array.isArray(dbv) ? dbv : [])]); // kept in two places so clearing one does not reset it
    await db.settings.put({ key: 'trialseen', value: r.seen });
    try { localStorage.setItem('ms-seen', JSON.stringify(r.seen)); } catch { /* ignore */ }
    return r.start;
  } catch { return created; }
}

export async function checkLicence(): Promise<LicState> {
  if (await grandfathered()) return { state: 'ok' };
  let info; try { info = await cqAuthInfo(); } catch { return offlineState(readCache()); }
  if (!info) return { state: 'signedout' };
  const start = await deviceTrialStart(info.created, info.email);
  void reportUsage(info.uid, info.email, info.created);
  let until = 0, admin = false;
  try {
    admin = await cqIsAdmin(info.uid);
    const l = admin ? null : await cqLicenceRead(info.email);
    until = l?.until || 0;
    try { localStorage.setItem(KEY, JSON.stringify({ email: info.email, until, admin, created: start })); } catch { /* ignore */ }
  } catch { // offline or unreachable: use what we saw last time on this device
    const c = readCache(); if (c && c.email === info.email) { until = c.until; admin = c.admin; }
  }
  return { ...decide(start, until, admin), email: info.email };
}

export function useLicence(): [LicState, () => void] {
  const [st, setSt] = useState<LicState>({ state: 'loading' });
  const run = useCallback(() => { checkLicence().then(setSt).catch(() => setSt((o) => (o.state === 'loading' ? { state: 'ok' } : o))); }, []);
  useEffect(() => {
    run();
    const t = setInterval(run, 30 * 60 * 1000);
    window.addEventListener('online', run); window.addEventListener('focus', run);
    return () => { clearInterval(t); window.removeEventListener('online', run); window.removeEventListener('focus', run); };
  }, [run]);
  return [st, run];
}
