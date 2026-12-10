import { describe, expect, it } from 'vitest';
import { ageNow, ageOnDate } from '../src/lib/age';

const on = (s: string) => new Date(s + 'T12:00:00');
describe('age from date of birth', () => {
  it('adults: years only, and it moves up on the birthday', () => {
    expect(ageOnDate('1985-06-15', on('2026-06-14'))).toEqual({ age: '40', ageUnit: 'Y' });
    expect(ageOnDate('1985-06-15', on('2026-06-15'))).toEqual({ age: '41', ageUnit: 'Y' });
  });
  it('children 1-4 keep months, babies keep months and days', () => {
    expect(ageOnDate('2023-01-10', on('2026-12-10'))).toEqual({ age: '3y 11m', ageUnit: 'Y' });
    expect(ageOnDate('2026-06-01', on('2026-12-10'))).toEqual({ age: '6m 9d', ageUnit: 'Y' });
    expect(ageOnDate('2026-06-01', on('2026-12-01'))).toEqual({ age: '6', ageUnit: 'M' });
  });
  it('month-end borrowing is right', () => { expect(ageOnDate('2026-01-15', on('2026-03-01'))).toEqual({ age: '1m 14d', ageUnit: 'Y' }); expect(ageOnDate('2026-01-31', on('2026-03-01'))).toEqual({ age: '1', ageUnit: 'M' }); });
  it('rubbish, impossible and future dates give nothing', () => {
    for (const d of [undefined, '', 'abc', '2026-02-30', '2027-01-01']) expect(ageOnDate(d as never, on('2026-12-10'))).toBeNull();
  });
  it('without a date of birth the typed age is kept', () => { expect(ageNow({ age: '40', ageUnit: 'Y' })).toEqual({ age: '40', ageUnit: 'Y' }); });
});
