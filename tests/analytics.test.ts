import { describe, expect, it } from 'vitest';
import { analyticsCsv, apptStats, autoGran, bucketOf, opdSeries, receivables, topDiagnoses, topMedicines, visitMix } from '../src/lib/analytics';
import type { Invoice, Prescription } from '../src/lib/types';
import type { CqAppt } from '../src/lib/clinicqLogic';
import { item } from './helpers';

const at = (iso: string) => new Date(iso + 'T11:00:00').getTime();
const rx = (id: string, pid: string, day: string, meds: string[] = [], dx = 'OA knee', o: Partial<Prescription> = {}): Prescription => ({
  id, rxNo: id, status: 'final', patientId: pid, patient: { name: 'TEST ' + pid, phone: '', age: '40', ageUnit: 'Y', sex: 'M', allergies: '', weight: '' }, clinical: { diagnosis: dx },
  items: meds.map((m) => item(m)), createdAt: at(day), updatedAt: at(day), authorizedAt: at(day), ...o,
} as unknown as Prescription);
const inv = (id: string, pid: string, date: string, rate: number, paid = 0, o: Partial<Invoice> = {}): Invoice => ({ id, invNo: id, patientId: pid, patient: { name: 'TEST ' + pid, phone: '99', pid: '', age: '', sex: '' }, date,
  lines: [{ id: 'l', cat: 'opd', name: 'OPD', qty: 1, rate }], discount: 0, payments: paid ? [{ id: 'p', date, amount: paid, mode: 'Cash' }] : [], createdAt: 0, updatedAt: 0, ...o } as Invoice);

const R = [
  rx('1', 'a', '2026-12-01', ['Diclofenac', 'Pantoprazole']), rx('2', 'b', '2026-12-01', ['Diclofenac']), rx('3', 'a', '2026-12-08', ['Diclofenac', 'Diclofenac']),
  rx('4', 'c', '2026-12-09', ['Etoricoxib'], 'Frozen shoulder'), rx('5', 'a', '2026-11-20', ['Calcium carbonate']),
  rx('6', 'z', '2026-12-09', ['Diclofenac'], 'OA knee', { status: 'draft' } as never),
];
describe('OPD numbers', () => {
  it('buckets by day, week (Monday) and month', () => {
    expect(bucketOf('2026-12-09', 'day')).toBe('2026-12-09'); expect(bucketOf('2026-12-09', 'week')).toBe('2026-12-07'); expect(bucketOf('2026-12-09', 'month')).toBe('2026-12');
    expect(autoGran('2026-12-01', '2026-12-31')).toBe('day'); expect(autoGran('2026-10-01', '2026-12-31')).toBe('week'); expect(autoGran('2026-01-01', '2026-12-31')).toBe('month');
  });
  it('counts visits and patients per day, with zero days filled in, drafts ignored', () => {
    const s = opdSeries(R, '2026-12-01', '2026-12-10', 'day');
    expect(s).toHaveLength(10); expect(s[0]).toMatchObject({ visits: 2, patients: 2 }); expect(s[1].visits).toBe(0); expect(s[7].visits).toBe(1); expect(s[8].visits).toBe(1);
    expect(s.reduce((a, x) => a + x.visits, 0)).toBe(4);
  });
  it('weekly and monthly series cover the whole range', () => {
    const w = opdSeries(R, '2026-12-01', '2026-12-31', 'week'); expect(w.map((x) => x.visits)).toEqual([2, 2, 0, 0, 0].slice(0, w.length));
    const m = opdSeries(R, '2026-11-01', '2026-12-31', 'month'); expect(m.map((x) => x.visits)).toEqual([1, 4]);
  });
  it('new vs follow-up uses the patient first prescription, even from before the period', () => {
    expect(visitMix(R, '2026-12-01', '2026-12-31')).toMatchObject({ visits: 4, newVisits: 2, followUps: 2, patients: 3, newPct: 50 });
    expect(visitMix(R, '2026-11-01', '2026-11-30')).toMatchObject({ visits: 1, newVisits: 1, followUps: 0 });
  });
});
describe('medicines and diagnoses', () => {
  it('counts a medicine once per prescription and ranks by prescriptions', () => {
    const t = topMedicines(R, '2026-12-01', '2026-12-31');
    expect(t.prescriptions).toBe(4); expect(t.list[0]).toMatchObject({ name: 'Diclofenac', rx: 3, pct: 75 });
    expect(t.list.map((x) => x.name)).toContain('Pantoprazole');
  });
  it('diagnoses are case-folded', () => {
    const d = topDiagnoses([...R, rx('7', 'd', '2026-12-02', [], 'oa KNEE')], '2026-12-01', '2026-12-31');
    expect(d[0]).toMatchObject({ n: 4 });
  });
});
describe('money', () => {
  const I = [inv('i1', 'a', '2026-12-10', 500, 200), inv('i2', 'a', '2026-10-01', 300), inv('i3', 'b', '2026-11-20', 400, 400), inv('i4', 'c', '2026-12-01', 900, 0, { cancelled: true }), inv('i5', 'd', '2026-11-25', 1000, 100)];
  it('outstanding ignores paid and cancelled bills and is bucketed by age', () => {
    const r = receivables(I, '2026-12-20');
    expect(r.outstanding).toBe(300 + 300 + 900); expect(r.bills).toBe(3);
    expect(r.buckets).toEqual({ d30: 300 + 900, d60: 0, d60p: 300 });
  });
  it('lists who owes most, summed per patient', () => {
    const r = receivables(I, '2026-12-20'); expect(r.debtors[0]).toMatchObject({ due: 900 }); expect(r.debtors.find((d) => d.name === 'TEST a')?.due).toBe(600);
  });
});
describe('appointments', () => {
  const A = (o: Partial<CqAppt>): CqAppt => ({ id: Math.random() + '', clinicId: 'c', doctorId: 'd', date: '2026-12-10', time: '10:00', type: 'OPD', name: 'T', age: '', phone: '', token: 1, status: 'waiting', ...o });
  const L = [A({ status: 'seen' }), A({ arrivedAt: 1 }), A({}), A({ status: 'cancelled', cancelledBy: 'clinic' }), A({ status: 'cancelled', cancelledBy: 'rescheduled' }), A({ date: '2026-12-25' }), A({ walkIn: true, status: 'seen' })];
  it('conversion and cancellation', () => {
    const s = apptStats(L, '2026-12-01', '2026-12-31', '2026-12-20');
    expect(s).toMatchObject({ total: 7, cancelled: 2, came: 3, notCame: 1, pastDue: 4, conversionPct: 75, cancelPct: 29, walkIn: 1, cancelledByClinic: 1, rescheduled: 1 });
  });
  it('is zero-safe', () => { expect(apptStats([], '2026-12-01', '2026-12-31', '2026-12-20')).toMatchObject({ total: 0, conversionPct: 0, cancelPct: 0 }); });
});
describe('monthly export', () => {
  it('writes every section and escapes quotes', () => {
    const c = analyticsCsv({ clinic: 'City "Bone" Clinic', from: '2026-12-01', to: '2026-12-31', series: opdSeries(R, '2026-12-01', '2026-12-31', 'week'), mix: visitMix(R, '2026-12-01', '2026-12-31'),
      meds: topMedicines(R, '2026-12-01', '2026-12-31'), dx: topDiagnoses(R, '2026-12-01', '2026-12-31'), money: { billed: 1000, collected: 700, due: 300, count: 2 }, recv: receivables([], '2026-12-20'), appts: null });
    expect(c).toContain('"City ""Bone"" Clinic"'); for (const h of ['OPD', 'Money', 'Most prescribed medicines', 'Top diagnoses']) expect(c).toContain(`"${h}"`); expect(c).not.toContain('Appointments');
  });
});
