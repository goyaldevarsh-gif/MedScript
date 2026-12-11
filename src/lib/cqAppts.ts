import { fmt12, fmtQ, type CqAppt } from './clinicqLogic';

/* Appointments page logic (pure, tested). The data itself lives in ClinicQ so patients' bookings and the clinic's own bookings
   use one list and one set of slot counters; nothing is copied into MedScript. */
export interface Session { start: string; end: string }
export interface Schedule { days: Record<number, Session[]>; slotMinutes: number; perSlot: number; dressing: boolean }
export interface CqDoctor { id: string; name: string; schedule: Schedule }
export interface CqClinic { id: string; name: string; doctors: CqDoctor[] }
export type Day = { last: number; slots: Record<string, number> };

export const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const fromMin = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s: string, n: number) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
/** Monday of the week that holds this date */
export const weekStart = (s: string) => { const d = parseYmd(s); return addDays(s, -((d.getDay() + 6) % 7)); };
export const dayLabel = (s: string) => parseYmd(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export function slotTimes(sch: Schedule, date: string): string[] {
  const out: string[] = [];
  for (const s of sch.days?.[parseYmd(date).getDay()] ?? []) {
    if (toMin(s.end) <= toMin(s.start)) continue;
    for (let t = toMin(s.start); t + sch.slotMinutes <= toMin(s.end); t += sch.slotMinutes) out.push(fromMin(t));
  }
  return [...new Set(out)].sort();
}
export interface SlotInfo { time: string; left: number; past: boolean }
/** slots of one day with how many places are left; `day` is ClinicQ's public counter for that day, `own` is the booking being moved (it frees its own place) */
export function slotInfos(sch: Schedule, date: string, day: Day | null, now: Date, own?: { date: string; time: string }): SlotInfo[] {
  const today = ymd(now); const nowMin = now.getHours() * 60 + now.getMinutes();
  return slotTimes(sch, date).map((time) => {
    const booked = Math.max(0, (day?.slots?.[time] ?? 0) - (own && own.date === date && own.time === time ? 1 : 0));
    return { time, left: Math.max(0, sch.perSlot - booked), past: date < today || (date === today && toMin(time) <= nowMin) };
  });
}

export type Stage = 'booked' | 'arrived' | 'seen' | 'cancelled';
export const stageOf = (a: CqAppt): Stage => (a.status === 'cancelled' ? 'cancelled' : a.status === 'seen' ? 'seen' : a.arrivedAt ? 'arrived' : 'booked');
export const STAGE_LABEL: Record<Stage, string> = { booked: 'Booked', arrived: 'Arrived', seen: 'Seen', cancelled: 'Cancelled' };
export const sortAppts = (a: CqAppt, b: CqAppt) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.token - b.token;
export const countsByDay = (appts: CqAppt[]) => { const m: Record<string, number> = {}; for (const a of appts) if (a.status !== 'cancelled') m[a.date] = (m[a.date] || 0) + 1; return m; };

const when = (date: string, time: string) => `${parseYmd(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmt12(time)}`;
const tail = (clinicName: string, doctorName: string) => `${doctorName ? ' with ' + doctorName : ''}${clinicName ? ' at ' + clinicName : ''}`;
export type MsgKind = 'confirm' | 'resched' | 'cancel' | 'remind';
/** Plain WhatsApp wording. No medical detail, only who, where and when. */
export function apptMessage(kind: MsgKind, a: Pick<CqAppt, 'name' | 'type' | 'date' | 'time' | 'token'>, clinicName: string, doctorName: string): string {
  const t = tail(clinicName, doctorName);
  if (kind === 'cancel') return `Hello ${a.name}, your ${a.type} appointment${t} on ${when(a.date, a.time)} has been cancelled. Please message us to book a new time.`;
  const head = kind === 'confirm' ? 'your appointment is booked' : kind === 'resched' ? 'your appointment has been moved' : 'a reminder of your appointment';
  return `Hello ${a.name}, ${head}${t}: ${when(a.date, a.time)}. Token ${fmtQ(a.token)}. Please let us know if you cannot come.`;
}
export const waTo = (phone: string, text: string) => `https://wa.me/91${(phone || '').replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(text)}`;
export const hasPhone = (phone: string) => (phone || '').replace(/\D/g, '').slice(-10).length === 10;
