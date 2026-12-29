import { updateSettings } from './db';
import { ovIdToken } from './ovcloud';

/* Silent Drive backup: the Drive helper (Cloudflare Worker, see clinic-q/drive-worker) keeps the doctor's long-lived Google permission
   and hands out a fresh 1-hour token on request. Empty = not set up yet, and the app keeps using the one-tap way. */
export const DRIVE_WORKER = 'https://medscript-drive.orthovault1.workers.dev';
export const driveAutoAvailable = () => !!DRIVE_WORKER;

async function call(path: string, method = 'POST'): Promise<Response> {
  const t = await ovIdToken();
  if (!t) throw Object.assign(new Error('Sign in first'), { code: 'drive/no-account' });
  return fetch(DRIVE_WORKER + path, { method, headers: { authorization: 'Bearer ' + t } });
}
export async function driveAutoStatus(): Promise<boolean> {
  try { const r = await call('/status', 'GET'); return r.ok && !!(await r.json()).connected; } catch { return false; }
}
/** a fresh Drive token from the helper, or null when the doctor has not connected (or the permission was withdrawn) */
export async function driveAutoToken(): Promise<string | null> {
  if (!DRIVE_WORKER) return null;
  try {
    const r = await call('/token');
    if (r.status === 404) { await updateSettings((s) => { s.driveAuto = false; }); return null; }
    if (!r.ok) return null;
    return (await r.json()).access_token || null;
  } catch { return null; }
}
/** opens Google's consent window once; resolves true when the doctor allowed Drive */
export async function driveAutoConnect(): Promise<boolean> {
  const r = await call('/start'); if (!r.ok) throw new Error('Could not start. Try again.');
  const { url } = await r.json();
  const w = window.open(url, 'msdrive', 'width=520,height=680');
  if (!w) throw Object.assign(new Error('popup-blocked'), { code: 'auth/popup-blocked' });
  const ok = await new Promise<boolean>((res) => {
    const done = (v: boolean) => { window.removeEventListener('message', on); clearInterval(tm); res(v); };
    const on = (e: MessageEvent) => { if (e.data && e.data.medscriptDrive) done(e.data.medscriptDrive === 'connected'); };
    window.addEventListener('message', on);
    const tm = setInterval(async () => { if (w.closed) { const c = await driveAutoStatus(); done(c); } }, 800);
  });
  if (ok) await updateSettings((s) => { s.driveAuto = true; });
  return ok;
}
export async function driveAutoDisconnect() {
  try { await call('/disconnect'); } catch { /* the local switch is turned off anyway */ }
  await updateSettings((s) => { s.driveAuto = false; });
}
