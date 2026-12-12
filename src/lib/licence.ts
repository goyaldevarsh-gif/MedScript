import { useCallback, useEffect, useState } from 'react';
import { db, getSettings } from './db';
import { cqAuthInfo, cqIsAdmin, cqLicenceRead } from './clinicq';

/* 30 days free from the day the account is created, then a paid licence (or a free one given by the admin) is needed.
   Existing installs (already set up, or with patients) are grandfathered and never locked. Data is never deleted:
   a locked app still lets the doctor download a backup. */
export const PAY = { monthly: 'https://rzp.io/rzp/aDsEXsRC', yearly: 'https://rzp.io/rzp/4ksXUSp' };
export const TRIAL_DAYS = 30;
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

type Cache = { email: string; until: number; admin: boolean };
const readCache = (): Cache | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };

export function decide(created: number, until: number, admin: boolean, now = Date.now()): LicState {
  if (admin) return { state: 'ok' };
  if (until > now) return { state: 'ok', until };
  const left = Math.ceil((created + TRIAL_DAYS * DAY - now) / DAY);
  return left > 0 ? { state: 'trial', days: left } : { state: 'expired' };
}

export async function checkLicence(): Promise<LicState> {
  if (await grandfathered()) return { state: 'ok' };
  let info; try { info = await cqAuthInfo(); } catch { return readCache() ? { state: 'ok' } : { state: 'signedout' }; }
  if (!info) return { state: 'signedout' };
  let until = 0, admin = false;
  try {
    admin = await cqIsAdmin(info.uid);
    const l = admin ? null : await cqLicenceRead(info.email);
    until = l?.until || 0;
    try { localStorage.setItem(KEY, JSON.stringify({ email: info.email, until, admin })); } catch { /* ignore */ }
  } catch { // offline or unreachable: use what we saw last time on this device
    const c = readCache(); if (c && c.email === info.email) { until = c.until; admin = c.admin; }
  }
  return { ...decide(info.created, until, admin), email: info.email };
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
