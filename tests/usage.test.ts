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
