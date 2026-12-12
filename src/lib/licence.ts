import { useCallback, useEffect, useState } from 'react';
import { db, getSettings } from './db';
import { cqAuthInfo, cqIsAdmin, cqLicenceRead } from './clinicq';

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

/** The trial runs from the earliest account this device has seen, so a fresh email on the same device does not restart the 15 days. */
export const trialStart = (created: number, seen?: number) => (created > 0 && seen && seen > 0 ? Math.min(created, seen) : created);

/** No internet and no way to reach the account: decide from what was saved last time, trial end included. */
export function offlineState(c: Cache | null, now = Date.now()): LicState {
  if (!c) return { state: 'signedout' };
  if (!c.created) return { state: 'ok' }; // saved by an older version without the start date: fixed at the next online check
  return { ...decide(c.created, c.until, c.admin, now), email: c.email };
}

async function deviceTrialStart(created: number): Promise<number> {
  try {
    let ls = 0; try { ls = Number(localStorage.getItem('ms-first')) || 0; } catch { /* ignore */ }
    const dbv = Number((await db.settings.get('trialfirst'))?.value) || 0;
    const prev = [ls, dbv].filter((x) => x > 0).sort((a, b) => a - b)[0] || 0; // kept in two places so clearing one does not reset it
    const eff = trialStart(created, prev);
    if (eff > 0) {
      if (eff !== dbv) await db.settings.put({ key: 'trialfirst', value: eff });
      if (eff !== ls) try { localStorage.setItem('ms-first', String(eff)); } catch { /* ignore */ }
    }
    return eff;
  } catch { return created; }
}

export async function checkLicence(): Promise<LicState> {
  if (await grandfathered()) return { state: 'ok' };
  let info; try { info = await cqAuthInfo(); } catch { return offlineState(readCache()); }
  if (!info) return { state: 'signedout' };
  const start = await deviceTrialStart(info.created);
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
