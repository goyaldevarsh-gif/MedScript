import { exportAll, getSettings, updateSettings } from './db';
import { ovDriveToken } from './ovcloud';
import { todayISO } from './billing';
import { driveAutoToken } from './driveAuto';

/* Backup copies in the doctor's OWN Google Drive, in the hidden app folder (appDataFolder): only MedScript can see it,
   it does not clutter My Drive, and other doctors' accounts never touch it. */
const API = 'https://www.googleapis.com/drive/v3';
const UP = 'https://www.googleapis.com/upload/drive/v3';
const KEEP = 7;
const TK = 'ms_drive_tok';

const readTok = (): { t: string; exp: number } | null => { try { const v = JSON.parse(sessionStorage.getItem(TK) || 'null'); return v && v.exp > Date.now() + 60000 ? v : null; } catch { return null; } };
/** a Drive permission from the last hour is still usable, so a backup needs no popup */
export const hasDriveToken = () => !!readTok();
async function token(interactive = true): Promise<string> {
  const c = readTok(); if (c) return c.t;
  const auto = (await getSettings()).driveAuto ? await driveAutoToken() : null; // the doctor allowed Drive once: no popup, no tap
  if (auto) { try { sessionStorage.setItem(TK, JSON.stringify({ t: auto, exp: Date.now() + 50 * 60000 })); } catch { /* ignore */ } return auto; }
  if (!interactive) throw Object.assign(new Error('Needs a tap'), { code: 'drive/needs-tap' });
  const t = await ovDriveToken();
  try { sessionStorage.setItem(TK, JSON.stringify({ t, exp: Date.now() + 50 * 60000 })); } catch { /* ignore */ }
  return t;
}
async function gfetch(url: string, init: RequestInit, t: string) {
  const r = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${t}` } });
  if (!r.ok) { if (r.status === 401) { try { sessionStorage.removeItem(TK); } catch { /* ignore */ } } throw Object.assign(new Error((await r.text().catch(() => '')).slice(0, 300)), { status: r.status }); }
  return r;
}
export interface DriveFile { id: string; name: string; createdTime: string; size?: string }
export async function driveList(interactive = true): Promise<DriveFile[]> {
  const t = await token(interactive);
  const r = await gfetch(`${API}/files?spaces=appDataFolder&orderBy=createdTime%20desc&pageSize=30&fields=files(id,name,createdTime,size)`, {}, t);
  return ((await r.json()).files || []) as DriveFile[];
}
export async function driveDownload(id: string): Promise<any> {
  const t = await token(true);
  return (await gfetch(`${API}/files/${id}?alt=media`, {}, t)).json();
}
/** one backup file, then only the newest 7 are kept */
export async function driveBackupNow(interactive = true): Promise<{ name: string }> {
  const t = await token(interactive);
  const body = JSON.stringify(await exportAll());
  const d = new Date(); const name = `MedScript_backup_${todayISO()}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.json`;
  const b = 'ms' + Date.now();
  const mp = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'], mimeType: 'application/json' })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  await gfetch(`${UP}/files?uploadType=multipart`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: mp }, t);
  try { const all = await driveList(false); for (const f of all.slice(KEEP)) await gfetch(`${API}/files/${f.id}`, { method: 'DELETE' }, t).catch(() => {}); } catch { /* pruning is best effort */ }
  await updateSettings((s) => { s.driveBackupAt = Date.now(); });
  return { name };
}
export function driveMsg(e: unknown): string {
  const c = (e as { code?: string })?.code || ''; const st = (e as { status?: number })?.status; const m = (e as Error)?.message || '';
  if (c === 'drive/no-account') return 'Sign in first: Settings, then App, then Your account and sync.';
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return 'Google window was closed. Tap again.';
  if (c.includes('popup-blocked')) return 'Your browser blocked the Google window. Allow pop-ups for this site and tap again.';
  if (c.includes('user-mismatch') || c.includes('requires-recent-login') || c.includes('invalid-credential')) return 'Drive backup needs the same Google account you signed in with. If you use email and password, this is not available yet.';
  if (st === 403 && /accessNotConfigured|has not been used|disabled/i.test(m)) return 'Google Drive API is not turned on for this project yet (one-time setup).';
  if (st === 401) return 'Google permission expired. Tap again.';
  if (st === 403) return 'Google did not allow Drive access. Tap again and accept the permission.';
  if (c === 'drive/needs-tap') return 'Needs a tap';
  return 'Drive backup failed: ' + (m || 'unknown error');
}
