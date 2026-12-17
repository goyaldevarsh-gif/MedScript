import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { followUpOn } from './share';
import type { Prescription } from './types';

/** What happened when the clinic followed up a patient. Kept apart from the prescription (which stays untouched), one entry per prescription. */
export interface Outcome { s: 'resched' | 'noans' | 'closed'; /** new follow-up day, YYYY-MM-DD (rescheduled) */ date?: string; /** hidden until this moment (no answer) */ until?: number; tries?: number; why?: string; at: number }
export const KEY = 'fuout';
const DAY = 86400000;
export const MAX_TRIES = 3;

export async function readOutcomes(): Promise<Record<string, Outcome>> { const r = await db.settings.get(KEY); return (r?.value && typeof r.value === 'object' ? r.value : {}) as Record<string, Outcome>; }
export function useOutcomes(): Record<string, Outcome> | undefined { return useLiveQuery(readOutcomes, []); }
export async function setOutcome(rxId: string, o: Outcome | null) {
  await db.transaction('rw', db.settings, async () => {
    const all = { ...(await readOutcomes()) }; if (o) all[rxId] = o; else delete all[rxId];
    await db.settings.put({ key: KEY, value: all });
  });
}
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const isoDay = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const parseDay = (s: string): Date | null => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };

/** the patient said "no answer": hide for 2 days, and after 3 tries close it */
export const noAnswer = (prev: Outcome | undefined, now = Date.now()): Outcome => {
  const tries = (prev?.s === 'noans' ? prev.tries || 0 : 0) + 1;
  return tries >= MAX_TRIES ? { s: 'closed', why: `No answer ${tries} times`, tries, at: now } : { s: 'noans', tries, until: startOfDay(now) + 2 * DAY, at: now };
};

/** The day this patient is due back, after what the clinic noted. `hidden` = leave out of the list now (closed, or waiting after no answer). */
export function dueFor(rx: Prescription, o: Outcome | undefined, now = Date.now()): { fu: Date | null; hidden: boolean } {
  if (o?.s === 'closed') return { fu: null, hidden: true };
  const fu = o?.s === 'resched' && o.date ? parseDay(o.date) || followUpOn(rx) : followUpOn(rx);
  return { fu, hidden: o?.s === 'noans' && !!o.until && o.until > now };
}
