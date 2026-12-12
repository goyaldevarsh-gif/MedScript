import { describe, expect, it } from 'vitest';
import { usageSummary, type Usage } from '../src/lib/usage';

const now = Date.UTC(2026, 11, 13); const DAY = 86400000;
const u = (o: Partial<Usage>): Usage => ({ email: 'a@x.com', created: now - 10 * DAY, lastSeen: now, rx: 0, final: 0, rx7: 0, rx30: 0, patients: 0, bills: 0, bills30: 0, ...o });
describe('usage summary', () => {
  it('counts doctors, activity, activation and totals', () => {
    const k = usageSummary([u({ email: 'a@x.com', final: 8, rx7: 3, patients: 5, bills: 4, bills30: 4 }), u({ email: 'b@x.com', final: 1, lastSeen: now - 3 * DAY }), u({ email: 'c@x.com', lastSeen: now - 20 * DAY })], ['B@x.com'], now);
    expect(k).toMatchObject({ doctors: 3, active7: 2, tried: 2, activated: 1, paid: 1, rx: 9, rx7: 3, patients: 5, bills: 4, bills30: 4 });
  });
  it('is all zero with no doctors', () => { expect(usageSummary([], [], now).doctors).toBe(0); });
});

import { activeIn, change, docState, lastDays, trend } from '../src/lib/usage';
import { toISODate } from '../src/lib/util';
describe('trends', () => {
  const day = (n: number) => toISODate(new Date(now - n * DAY));
  const rows = [u({ email: 'a@x.com', created: now - 40 * DAY, act: [day(0), day(1), day(9)], daily: { [day(0)]: [3, 1], [day(1)]: [2, 0], [day(9)]: [5, 2] } }), u({ email: 'b@x.com', created: now - 2 * DAY, lastSeen: now - 9 * DAY, act: [day(9)], daily: { [day(0)]: [1, 1] } })];
  it('adds up per day across doctors', () => {
    const p = trend(rows, 14, now);
    expect(p).toHaveLength(14); expect(p[13]).toMatchObject({ date: day(0), rx: 4, bills: 2, active: 1, doctors: 2 });
    expect(p.find((x) => x.date === day(2))?.signups).toBe(1);
    expect(lastDays(3, now)).toEqual([day(2), day(1), day(0)]);
  });
  it('counts distinct active doctors and compares with the period before', () => {
    expect(activeIn(rows, 7, false, now)).toBe(1); expect(activeIn(rows, 7, true, now)).toBe(2);
    const p = trend(rows, 60, now); expect(change(p, 'rx', 7).cur).toBe(6); expect(change(p, 'rx', 7).prev).toBe(5); expect(change(p, 'rx', 40).prev).toBeNull();
  });
  it('tells paying, free, trial and expired apart', () => {
    expect(docState({ created: now - 90 * DAY }, { plan: 'monthly', until: now + DAY }, now)).toBe('paying');
    expect(docState({ created: now - 90 * DAY }, { plan: 'free', until: 4e12 }, now)).toBe('free');
    expect(docState({ created: now - 2 * DAY }, undefined, now)).toBe('trial');
    expect(docState({ created: now - 90 * DAY }, { plan: 'monthly', until: now - DAY }, now)).toBe('expired');
  });
});
