import { describe, it, expect } from 'vitest';
import { dueMessage, isFreeFollowUp, linesFromRx } from '../src/lib/billing';
import { upiLink, validUpi } from '../src/lib/upi';
import { findSimilar } from '../src/lib/dupes';

const day = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

describe('free follow-up rule', () => {
  it('is free inside the window, including the last day and the same day', () => {
    expect(isFreeFollowUp(day(2027, 1, 1), day(2027, 1, 8), 7)).toBe(true);
    expect(isFreeFollowUp(day(2027, 1, 1, 22), day(2027, 1, 1, 9), 7)).toBe(false); // earlier time on the same day is not "after"
    expect(isFreeFollowUp(day(2027, 1, 1, 9), day(2027, 1, 1, 18), 7)).toBe(true);
  });
  it('is not free after the window, when the rule is off, or without a last visit', () => {
    expect(isFreeFollowUp(day(2027, 1, 1), day(2027, 1, 9), 7)).toBe(false);
    expect(isFreeFollowUp(day(2027, 1, 1), day(2027, 1, 2), 0)).toBe(false);
    expect(isFreeFollowUp(day(2027, 1, 1), day(2027, 1, 2), undefined)).toBe(false);
    expect(isFreeFollowUp(0, day(2027, 1, 2), 7)).toBe(false);
  });
  it('sets the OPD fee to 0 only for a follow-up', () => {
    const prices = { 'opd:opd follow-up': 200, 'opd:opd consultation (new)': 500 } as Record<string, number>;
    const fu = linesFromRx(undefined, true, prices, undefined, true)[0];
    expect(fu.name).toBe('OPD follow-up'); expect(fu.rate).toBe(0);
    expect(linesFromRx(undefined, true, prices, undefined, false)[0].rate).toBe(200);
    expect(linesFromRx(undefined, false, prices, undefined, true)[0].rate).toBe(500); // a new consult is never made free by the rule
  });
});

describe('UPI', () => {
  it('accepts normal UPI ids and rejects typos', () => {
    for (const ok of ['clinic@okhdfcbank', 'drname.ortho@ybl', '9876543210@paytm', 'a-b_c@upi']) expect(validUpi(ok)).toBe(true);
    for (const bad of ['', 'clinic', '@ybl', 'clinic@', 'cl inic@ybl', 'clinic@@ybl', 'clinic@12']) expect(validUpi(bad)).toBe(false);
  });
  it('builds a pay link with the amount and a safe name', () => {
    const l = upiLink({ id: ' clinic@ybl ', name: 'Sample Ortho & Fracture Clinic', amount: 500, note: 'INV-2027-0001' });
    expect(l.startsWith('upi://pay?pa=clinic%40ybl')).toBe(true);
    expect(l).toContain('am=500.00'); expect(l).toContain('cu=INR'); expect(l).toContain('tn=INV-2027-0001');
    expect(l).toContain('pn=Sample%20Ortho%20%26%20Fracture%20Clinic');
    expect(upiLink({ id: 'a@ybl', amount: 0 })).toBe('upi://pay?pa=a%40ybl&cu=INR'); // no amount when there is nothing due
  });
});

describe('due reminder', () => {
  it('adds the UPI id only when it is set', () => {
    expect(dueMessage('Ramesh', 300, 'INV-1', '2027-01-02')).toContain('Please pay when you can.');
    const m = dueMessage('Ramesh', 300, 'INV-1', '2027-01-02', 'clinic@ybl');
    expect(m).toContain('pay by UPI to clinic@ybl'); expect(m).toContain('₹300');
  });
});

describe('duplicate patient guard', () => {
  const saved = [
    { id: '1', name: 'Ramesh Kumar', phone: '9876543210' },
    { id: '2', name: 'Sita Kumar', phone: '9876543210' },
    { id: '3', name: 'Ramesh Kumar', phone: '9123456789' },
    { id: '4', name: 'Geeta Devi', phone: '' },
  ];
  it('lists every patient on the same mobile (families share a phone), phone matches first', () => {
    const r = findSimilar(saved, { name: 'Mohan Lal', phone: '98765 43210' });
    expect(r.map((x) => x.p.id)).toEqual(['1', '2']); expect(r.every((x) => x.why === 'phone')).toBe(true);
  });
  it('same name with a clearly different phone is a different person', () => {
    const r = findSimilar(saved, { name: 'ramesh  kumar', phone: '9000000000' });
    expect(r).toEqual([]);
  });
  it('same name without a phone on either side is flagged; a blank form flags nothing', () => {
    expect(findSimilar(saved, { name: 'Geeta Devi', phone: '' }).map((x) => x.p.id)).toEqual(['4']);
    expect(findSimilar(saved, { name: 'Ramesh Kumar', phone: '' }).map((x) => x.p.id)).toEqual(['1', '3']);
    expect(findSimilar(saved, { name: '', phone: '' })).toEqual([]);
  });
});
