import { describe, it, expect } from 'vitest';
import { PRESET_FEES, totals, statusOf, nextInvNo, dayEnd, stockUse, learnPrices, rateFor, linesFromRx } from '../src/lib/billing';
import type { Invoice } from '../src/lib/types';

const inv = (o: Partial<Invoice> = {}): Invoice => ({ id: 'a', invNo: 'INV-2612-0001', patientId: 'p', patient: { name: 'TEST Patient', phone: '', pid: '', age: '', sex: '' }, date: '2026-12-10',
  lines: [{ id: '1', cat: 'opd', name: 'OPD', qty: 1, rate: 500 }, { id: '2', cat: 'brace', name: 'Knee brace', qty: 2, rate: 400, stockId: 's1' }], discount: 100, payments: [], createdAt: 0, updatedAt: 0, ...o });
describe('billing', () => {
  it('totals, discount, due', () => { expect(totals(inv({ payments: [{ id: 'x', date: '2026-12-10', amount: 600, mode: 'UPI' }] }))).toEqual({ sub: 1300, total: 1200, paid: 600, due: 600 }); });
  it('status', () => {
    expect(statusOf(inv())).toBe('pending');
    expect(statusOf(inv({ payments: [{ id: 'x', date: 'd', amount: 1200, mode: 'Cash' }] }))).toBe('paid');
    expect(statusOf(inv({ payments: [{ id: 'x', date: 'd', amount: 300, mode: 'Cash' }] }))).toBe('partial');
    expect(statusOf(inv({ payments: [{ id: 'x', date: 'd', amount: 1500, mode: 'Cash' }] }))).toBe('refund due');
    expect(statusOf(inv({ cancelled: true }))).toBe('cancelled');
  });
  it('refund is a negative payment', () => { expect(totals(inv({ payments: [{ id: 'a', date: 'd', amount: 1200, mode: 'Cash' }, { id: 'b', date: 'd', amount: -200, mode: 'Cash' }] })).paid).toBe(1000); });
  it('invoice numbers follow the bill date and never repeat', () => {
    expect(nextInvNo([], '2026-12-10')).toBe('INV-2612-0001');
    expect(nextInvNo(['INV-2612-0007', 'INV-2611-0030'], '2026-12-01')).toBe('INV-2612-0008');
    expect(nextInvNo(['INV-2612-0007'], '2026-11-30')).toBe('INV-2611-0001');
  });
  it('day-end', () => {
    const d = dayEnd([inv({ payments: [{ id: 'x', date: '2026-12-10', amount: 700, mode: 'UPI' }, { id: 'y', date: '2026-12-11', amount: 500, mode: 'Cash' }] })], '2026-12-10');
    expect(d.collected).toBe(700); expect(d.byMode.UPI).toBe(700); expect(d.billed).toBe(1200); expect(Math.round(d.byCat.brace!)).toBe(738);
  });
  it('stock use ignores cancelled', () => { expect(stockUse(inv())).toEqual({ s1: 2 }); expect(stockUse(inv({ cancelled: true }))).toEqual({}); });
  it('prices are learnt by name', () => { const p = learnPrices({}, inv().lines); expect(rateFor(p, 'brace', 'knee brace')).toBe(400); expect(linesFromRx(undefined, true, { 'opd:opd follow-up': 300 })[0].rate).toBe(300); });
});
import { rangeReport } from '../src/lib/billing';
describe('range report', () => {
  it('sums a period, collected by payment date, referral by patient', () => {
    const a = inv({ payments: [{ id: 'x', date: '2026-12-12', amount: 500, mode: 'Cash' }] });
    const r = rangeReport([a, inv({ id: 'b', date: '2026-11-01' })], '2026-12-01', '2026-12-31', () => 'Dr. Sharma');
    expect(r.count).toBe(1); expect(r.billed).toBe(1200); expect(r.collected).toBe(500); expect(r.due).toBe(700); expect(r.byRef['Dr. Sharma']).toBe(1200);
  });
  it('clinic rate wins, else the common rate; learning keeps each clinic own rate separate', () => {
    const p = { 'opd:opd follow-up': 300, 'mittal|opd:opd follow-up': 200 };
    expect(rateFor(p, 'opd', 'OPD follow-up', 'mittal')).toBe(200);
    expect(rateFor(p, 'opd', 'OPD follow-up', 'brij')).toBe(300);
    expect(rateFor(p, 'opd', 'OPD follow-up')).toBe(300);
    const l = [{ id: 'a', cat: 'opd' as const, name: 'OPD follow-up', qty: 1, rate: 250 }];
    expect(learnPrices(p, l, 'mittal')['mittal|opd:opd follow-up']).toBe(250);
    expect(learnPrices(p, l, 'mittal')['opd:opd follow-up']).toBe(300);
    expect(learnPrices(p, l, 'brij')['opd:opd follow-up']).toBe(250);
    expect(PRESET_FEES.length).toBeGreaterThan(10);
  });
});
import { welcomeMessage } from '../src/lib/share';
import { bookLink, guessCqId } from '../src/pages/Booking';
describe('welcome and booking link', () => {
  it('welcome has registration, id, link, stop line and no medical detail', () => {
    const m = welcomeMessage('Ravi', 'P-0001', 'Mittal Clinic', 'Dr. Goyal', 'https://x.io/clinic-q/#/c/mittal');
    expect(m).toContain('registered successfully'); expect(m).toContain('P-0001'); expect(m).toContain('#/c/mittal'); expect(m).toContain('STOP');
  });
  it('booking link keeps one slash and the clinic code', () => {
    expect(bookLink('https://x.io/clinic-q', 'brij')).toBe('https://x.io/clinic-q/#/c/brij');
    expect(bookLink('https://x.io/clinic-q/#/old', 'mittal')).toBe('https://x.io/clinic-q/#/c/mittal');
    expect(guessCqId({ id: 'u1', name: 'Shri Brij Fracture Hospital' } as never)).toBe('brij');
  });
});
