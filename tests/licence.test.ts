import { describe, expect, it } from 'vitest';
import { decide, FOREVER, offlineState, TRIAL_DAYS, trialStartFor } from '../src/lib/licence';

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
  it('a test email then the real one: the real account gets its own full trial', () => {
    const first = trialStartFor(now - 20 * DAY, 'test@x.com', []);
    expect(first.start).toBe(now - 20 * DAY);
    expect(trialStartFor(now, 'real@x.com', first.seen).start).toBe(now);
  });
  it('from the third email on, the trial counts from the earliest account on the device', () => {
    const a = trialStartFor(now - 40 * DAY, 'a@x.com', []);
    const b = trialStartFor(now - 20 * DAY, 'b@x.com', a.seen);
    expect(b.start).toBe(now - 20 * DAY);
    expect(trialStartFor(now, 'c@x.com', b.seen).start).toBe(now - 40 * DAY);
  });
  it('signing in again with a known email changes nothing', () => {
    const a = trialStartFor(now - 5 * DAY, 'a@x.com', []);
    expect(trialStartFor(now - 5 * DAY, 'a@x.com', a.seen).start).toBe(now - 5 * DAY);
    expect(trialStartFor(now - 5 * DAY, 'a@x.com', a.seen).seen).toHaveLength(1);
  });
});
