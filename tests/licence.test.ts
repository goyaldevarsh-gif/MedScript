import { describe, expect, it } from 'vitest';
import { decide, FOREVER, offlineState, TRIAL_DAYS, trialStart } from '../src/lib/licence';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 12);

describe('licence decision', () => {
  it('is in trial for 15 days from account creation', () => {
    expect(decide(now, 0, false, now).state).toBe('trial');
    expect(decide(now, 0, false, now).days).toBe(TRIAL_DAYS);
    expect(decide(now - 14 * DAY, 0, false, now).days).toBe(1);
  });
  it('locks after the trial when nothing was paid', () => {
    expect(decide(now - 16 * DAY, 0, false, now).state).toBe('expired');
    expect(decide(now - 15 * DAY, 0, false, now).state).toBe('expired');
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

describe('offline and repeat trials', () => {
  it('offline after the trial with nothing paid is locked', () => {
    expect(offlineState({ email: 'a@b.c', until: 0, admin: false, created: now - 20 * DAY }, now).state).toBe('expired');
  });
  it('offline inside the trial or with a paid plan keeps working', () => {
    expect(offlineState({ email: 'a@b.c', until: 0, admin: false, created: now - 3 * DAY }, now).state).toBe('trial');
    expect(offlineState({ email: 'a@b.c', until: now + 5 * DAY, admin: false, created: now - 90 * DAY }, now).state).toBe('ok');
    expect(offlineState({ email: 'a@b.c', until: 0, admin: true, created: now - 90 * DAY }, now).state).toBe('ok');
  });
  it('an older saved status without a start date still works, and no saved status means sign in', () => {
    expect(offlineState({ email: 'a@b.c', until: 0, admin: false }, now).state).toBe('ok');
    expect(offlineState(null, now).state).toBe('signedout');
  });
  it('a new email on the same device does not restart the trial', () => {
    expect(trialStart(now, now - 20 * DAY)).toBe(now - 20 * DAY);
    expect(trialStart(now - 20 * DAY, now)).toBe(now - 20 * DAY);
    expect(trialStart(now, undefined)).toBe(now);
    expect(trialStart(0, now - DAY)).toBe(0);
  });
});
