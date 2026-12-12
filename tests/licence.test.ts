import { describe, expect, it } from 'vitest';
import { decide, FOREVER, TRIAL_DAYS } from '../src/lib/licence';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 12);

describe('licence decision', () => {
  it('is in trial for 30 days from account creation', () => {
    expect(decide(now, 0, false, now).state).toBe('trial');
    expect(decide(now, 0, false, now).days).toBe(TRIAL_DAYS);
    expect(decide(now - 29 * DAY, 0, false, now).days).toBe(1);
  });
  it('locks after the trial when nothing was paid', () => {
    expect(decide(now - 31 * DAY, 0, false, now).state).toBe('expired');
    expect(decide(now - 30 * DAY, 0, false, now).state).toBe('expired');
  });
  it('a paid or granted licence unlocks even after the trial', () => {
    expect(decide(now - 90 * DAY, now + DAY, false, now).state).toBe('ok');
    expect(decide(now - 90 * DAY, FOREVER + 1, false, now).state).toBe('ok');
  });
  it('an ended licence locks again once the trial is over', () => {
    expect(decide(now - 90 * DAY, now - DAY, false, now).state).toBe('expired');
  });
  it('an ended licence inside the trial window is still trial', () => {
    expect(decide(now - 5 * DAY, now - DAY, false, now).state).toBe('trial');
  });
  it('admins are never locked', () => {
    expect(decide(now - 999 * DAY, 0, true, now).state).toBe('ok');
  });
});
