import type { Invoice, Prescription } from './types';
import type { CqAppt } from './clinicqLogic';
import { totals } from './billing';
import { visitTs } from './followup';
import { toISODate } from './util';

/** All numbers on the Analytics page. Pure functions over what is already on the device: nothing here writes data. */
export type Gran = 'day' | 'week' | 'month';
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const visitDay = (r: Pick<Prescription, 'authorizedAt' | 'createdAt'>) => toISODate(new Date(visitTs(r)));
const patKey = (r: Prescription) => r.patientId || r.patient.phone || r.patient.name.trim().toLowerCase();
const monday = (s: string) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return toISODate(d); };
export const bucketOf = (day: string, g: Gran) => (g === 'day' ? day : g === 'week' ? monday(day) : day.slice(0, 7));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function bucketLabel(key: string, g: Gran): string {
  if (g === 'month') { const [y, m] = key.split('-').map(Number); return `${MON[m - 1]} ${String(y).slice(2)}`; }
  const d = parse(key); return `${d.getDate()} ${MON[d.getMonth()]}`;
}
/** a sensible bucket size for the period chosen */
export function autoGran(from: string, to: string): Gran {
  const days = Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000) + 1;
  return days <= 31 ? 'day' : days <= 130 ? 'week' : 'month';
}
function allBuckets(from: string, to: string, g: Gran): string[] {
  const out: string[] = []; const end = parse(to);
  const d = parse(bucketOf(from, g) + (g === 'month' ? '-01' : ''));
  while (d <= end) {
    out.push(g === 'month' ? toISODate(d).slice(0, 7) : toISODate(d));
    if (g === 'day') d.setDate(d.getDate() + 1); else if (g === 'week') d.setDate(d.getDate() + 7); else d.setMonth(d.getMonth() + 1);
  }
  return out;
}
const inRange = (day: string, from: string, to: string) => day >= from && day <= to;
const finals = (rxs: Prescription[]) => rxs.filter((r) => r.status === 'final');

/** visits (one per authorised prescription) and different patients, per day / week / month */
export function opdSeries(rxs: Prescription[], from: string, to: string, g: Gran) {
  const m = new Map<string, { visits: number; pats: Set<string> }>();
  for (const k of allBuckets(from, to, g)) m.set(k, { visits: 0, pats: new Set() });
  for (const r of finals(rxs)) {
    const d = visitDay(r); if (!inRange(d, from, to)) continue;
    const b = m.get(bucketOf(d, g)); if (!b) continue;
    b.visits++; b.pats.add(patKey(r));
  }
  return [...m.entries()].map(([key, v]) => ({ key, label: bucketLabel(key, g), visits: v.visits, patients: v.pats.size }));
}

/** a visit is "new" when it is that patient's first authorised prescription on this device, otherwise "follow-up" */
export function visitMix(rxs: Prescription[], from: string, to: string) {
  const fin = finals(rxs).sort((a, b) => visitTs(a) - visitTs(b) || a.createdAt - b.createdAt);
  const seen = new Set<string>(); let nw = 0, fu = 0; const pats = new Set<string>();
  for (const r of fin) {
    const k = patKey(r); const first = !seen.has(k); seen.add(k);
    const d = visitDay(r); if (!inRange(d, from, to)) continue;
    pats.add(k); if (first) nw++; else fu++;
  }
  const visits = nw + fu;
  return { visits, newVisits: nw, followUps: fu, patients: pats.size, newPct: visits ? Math.round((nw / visits) * 100) : 0 };
}

/** most prescribed medicines in the period: how many prescriptions carry each (a medicine counts once per prescription) */
export function topMedicines(rxs: Prescription[], from: string, to: string, n = 10) {
  const m = new Map<string, { name: string; rx: number }>();
  let total = 0;
  for (const r of finals(rxs)) {
    if (!inRange(visitDay(r), from, to)) continue; total++;
    const once = new Set<string>();
    for (const it of r.items) {
      const name = (it.generic || it.brand || '').replace(/\s*\(.*?\)/g, '').trim(); if (!name) continue;
      const key = `${name.toLowerCase()}|${(it.form || '').toLowerCase()}`; if (once.has(key)) continue; once.add(key);
      const c = m.get(key) || { name: it.form && !/tablet|capsule/i.test(it.form) ? `${name} (${it.form})` : name, rx: 0 }; c.rx++; m.set(key, c);
    }
  }
  const list = [...m.values()].sort((a, b) => b.rx - a.rx || a.name.localeCompare(b.name)).slice(0, n).map((x) => ({ ...x, pct: total ? Math.round((x.rx / total) * 100) : 0 }));
  return { list, prescriptions: total };
}

/** top diagnoses in the period (as typed, case-folded) */
export function topDiagnoses(rxs: Prescription[], from: string, to: string, n = 8) {
  const m = new Map<string, { name: string; n: number }>();
  for (const r of finals(rxs)) {
    if (!inRange(visitDay(r), from, to)) continue;
    const name = r.clinical.diagnosis.trim(); if (!name) continue;
    const k = name.toLowerCase(); const c = m.get(k) || { name, n: 0 }; c.n++; m.set(k, c);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, n);
}

/** everything still owed, by how old the bill is; independent of the period picked */
export function receivables(invs: Invoice[], today: string) {
  const b = { d30: 0, d60: 0, d60p: 0 }; let outstanding = 0; let bills = 0; const by = new Map<string, { name: string; phone: string; due: number; oldest: string }>();
  const age = (d: string) => Math.round((parse(today).getTime() - parse(d).getTime()) / 86400000);
  for (const inv of invs) {
    if (inv.cancelled) continue;
    const due = totals(inv).due; if (due <= 0) continue;
    outstanding += due; bills++;
    const a = age(inv.date); if (a <= 30) b.d30 += due; else if (a <= 60) b.d60 += due; else b.d60p += due;
    const k = inv.patientId || inv.patient.phone || inv.patient.name; const c = by.get(k) || { name: inv.patient.name, phone: inv.patient.phone, due: 0, oldest: inv.date };
    c.due += due; if (inv.date < c.oldest) c.oldest = inv.date; by.set(k, c);
  }
  return { outstanding, bills, buckets: b, debtors: [...by.values()].sort((x, y) => y.due - x.due).slice(0, 8) };
}

/** booking numbers for the period. "Came" = arrived at the desk or seen; "not came" = a past booking nobody cancelled that never arrived. */
export function apptStats(appts: CqAppt[], from: string, to: string, today: string) {
  const list = appts.filter((a) => inRange(a.date, from, to));
  const cancelled = list.filter((a) => a.status === 'cancelled');
  const live = list.filter((a) => a.status !== 'cancelled');
  const came = live.filter((a) => a.status === 'seen' || !!a.arrivedAt).length;
  const past = live.filter((a) => a.date < today);
  const notCame = past.filter((a) => !(a.status === 'seen' || a.arrivedAt)).length;
  const online = list.filter((a) => !a.walkIn).length;
  const total = list.length;
  const pct = (x: number, of: number) => (of ? Math.round((x / of) * 100) : 0);
  return {
    total, online, walkIn: total - online, cancelled: cancelled.length, came, notCame,
    cancelPct: pct(cancelled.length, total),
    /** of the bookings that were due by now and not cancelled, how many turned up */
    conversionPct: pct(past.filter((a) => a.status === 'seen' || a.arrivedAt).length, past.length),
    pastDue: past.length,
    cancelledByClinic: cancelled.filter((a) => a.cancelledBy === 'clinic').length,
    rescheduled: cancelled.filter((a) => a.cancelledBy === 'rescheduled').length,
  };
}

const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
export interface MonthlyInput {
  clinic: string; from: string; to: string;
  series: ReturnType<typeof opdSeries>; mix: ReturnType<typeof visitMix>; meds: ReturnType<typeof topMedicines>;
  dx: ReturnType<typeof topDiagnoses>;
  money: { billed: number; collected: number; due: number; count: number }; recv: ReturnType<typeof receivables>;
  appts?: ReturnType<typeof apptStats> | null;
}
/** one file with every section, for the accountant or the doctor's own records */
export function analyticsCsv(i: MonthlyInput): string {
  const L: string[] = [];
  const row = (...c: (string | number)[]) => L.push(c.map(q).join(','));
  row('Clinic report', i.clinic); row('Period', `${i.from} to ${i.to}`); L.push('');
  row('OPD'); row('Visits', i.mix.visits); row('Different patients', i.mix.patients); row('New patients (first visit)', i.mix.newVisits); row('Follow-up visits', i.mix.followUps); L.push('');
  row('Period', 'Visits', 'Patients'); i.series.forEach((s) => row(s.label, s.visits, s.patients)); L.push('');
  row('Money'); row('Billed (Rs)', Math.round(i.money.billed)); row('Collected (Rs)', Math.round(i.money.collected)); row('Pending on these bills (Rs)', Math.round(i.money.due)); row('Bills', i.money.count);
  row('Outstanding, all bills (Rs)', Math.round(i.recv.outstanding)); row('0-30 days (Rs)', Math.round(i.recv.buckets.d30)); row('31-60 days (Rs)', Math.round(i.recv.buckets.d60)); row('Over 60 days (Rs)', Math.round(i.recv.buckets.d60p)); L.push('');
  row('Patient', 'Phone', 'Owes (Rs)', 'Oldest bill'); i.recv.debtors.forEach((d) => row(d.name, d.phone, Math.round(d.due), d.oldest)); L.push('');
  row('Most prescribed medicines', 'Prescriptions', '% of prescriptions'); i.meds.list.forEach((m) => row(m.name, m.rx, m.pct)); L.push('');
  row('Top diagnoses', 'Visits'); i.dx.forEach((d) => row(d.name, d.n)); L.push('');
  if (i.appts) { const a = i.appts; row('Appointments'); row('Booked', a.total); row('Online', a.online); row('Walk-in', a.walkIn); row('Cancelled', a.cancelled); row('Cancelled %', a.cancelPct); row('Came', a.came); row('Not came (past)', a.notCame); row('Turn-up % of due bookings', a.conversionPct); }
  return '\ufeff' + L.join('\r\n');
}
