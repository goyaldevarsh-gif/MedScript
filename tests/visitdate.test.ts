import { describe, expect, it } from 'vitest';
import { followUpOn } from '../src/lib/share';
import { visitTs } from '../src/lib/followup';

const day = (s: string) => new Date(s + 'T10:30:00').getTime();
describe('visit date other than today', () => {
  it('follow-up counts from the visit date, not the day it was authorised', () => {
    const f = followUpOn({ authorizedAt: day('2026-12-03'), createdAt: day('2026-12-03'), visitAt: day('2026-11-20'), followUpDays: 7 })!;
    expect(f.getFullYear() + '-' + (f.getMonth() + 1) + '-' + f.getDate()).toBe('2026-11-27');
  });
  it('without a visit date nothing changes', () => {
    const f = followUpOn({ authorizedAt: day('2026-12-03'), createdAt: day('2026-12-03'), followUpDays: 7 })!;
    expect(f.getDate()).toBe(10);
  });
  it('a future visit date works too', () => { expect(visitTs({ authorizedAt: 1, createdAt: 1, visitAt: 99 })).toBe(99); });
});
