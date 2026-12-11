import { describe, expect, it } from 'vitest';
import { addDays, apptMessage, countsByDay, hasPhone, slotInfos, slotTimes, stageOf, waTo, weekStart, type Schedule } from '../src/lib/cqAppts';
import type { CqAppt } from '../src/lib/clinicqLogic';

const sch: Schedule = { days: { 1: [{ start: '17:00', end: '18:00' }], 6: [] }, slotMinutes: 15, perSlot: 2, dressing: true };
const A = (o: Partial<CqAppt> = {}): CqAppt => ({ id: 'a', clinicId: 'brij', doctorId: 'dg', date: '2026-12-14', time: '17:15', type: 'OPD', name: 'TEST Patient', age: '40', phone: '9876543210', token: 3, status: 'waiting', ...o });

describe('appointments logic', () => {
  it('slots fit inside sessions; closed days have none', () => {
    expect(slotTimes(sch, '2026-12-14')).toEqual(['17:00', '17:15', '17:30', '17:45']); // Monday
    expect(slotTimes(sch, '2026-12-13')).toEqual([]); // Sunday
  });
  it('capacity: full slots and past slots are marked; a booking being moved frees its own place', () => {
    const day = { last: 5, slots: { '17:00': 2, '17:15': 1 } };
    const now = new Date('2026-12-14T17:05:00');
    const s = slotInfos(sch, '2026-12-14', day, now);
    expect(s.find((x) => x.time === '17:00')).toMatchObject({ left: 0, past: true });
    expect(s.find((x) => x.time === '17:15')).toMatchObject({ left: 1, past: false });
    const moved = slotInfos(sch, '2026-12-14', day, now, { date: '2026-12-14', time: '17:00' });
    expect(moved.find((x) => x.time === '17:00')!.left).toBe(1);
  });
  it('week starts on Monday', () => { expect(weekStart('2026-12-13')).toBe('2026-12-07'); expect(weekStart('2026-12-14')).toBe('2026-12-14'); expect(addDays('2026-12-30', 3)).toBe('2027-01-02'); });
  it('stage follows the booking', () => {
    expect(stageOf(A())).toBe('booked'); expect(stageOf(A({ arrivedAt: 1 }))).toBe('arrived');
    expect(stageOf(A({ status: 'seen' }))).toBe('seen'); expect(stageOf(A({ status: 'cancelled' }))).toBe('cancelled');
  });
  it('counts skip cancelled bookings', () => { expect(countsByDay([A(), A({ id: 'b' }), A({ id: 'c', status: 'cancelled' }), A({ id: 'd', date: '2026-12-15' })])).toEqual({ '2026-12-14': 2, '2026-12-15': 1 }); });
  it('messages carry who, where, when and token, and no medical detail', () => {
    const m = apptMessage('confirm', A({ reason: 'knee pain' } as Partial<CqAppt>), 'Brij Hospital', 'Dr. Devarsh Goyal');
    expect(m).toContain('TEST Patient'); expect(m).toContain('Brij Hospital'); expect(m).toContain('5:15 PM'); expect(m).toContain('Q-03'); expect(m).not.toContain('knee');
    expect(apptMessage('cancel', A(), '', '')).toContain('cancelled');
  });
  it('whatsapp link uses the last 10 digits; phone check', () => { expect(waTo('+91 98765-43210', 'hi')).toBe('https://wa.me/919876543210?text=hi'); expect(hasPhone('12345')).toBe(false); expect(hasPhone('9876543210')).toBe(true); });
});
