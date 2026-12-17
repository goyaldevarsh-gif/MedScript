import { describe, expect, it } from 'vitest';
import { bloodLine, bloodSummary, compareBlood, flagOf, repText, repsText, rangeText } from '../src/lib/reports';
import type { RepItem } from '../src/lib/types';

describe('blood flags', () => {
  it('uses sex specific ranges', () => {
    expect(flagOf('hb', '12.5', 'Male')).toBe('low');
    expect(flagOf('hb', '12.5', 'Female')).toBe('ok');
    expect(flagOf('uric', '6.5', 'Female')).toBe('high');
    expect(flagOf('uric', '6.5', 'Male')).toBe('ok');
  });
  it('flags low and high, ignores empty and junk', () => {
    expect(flagOf('vitd', '12', 'Male')).toBe('low');
    expect(flagOf('esr', '40', 'Male')).toBe('high');
    expect(flagOf('esr', '0', 'Male')).toBe('ok');
    expect(flagOf('crp', '', 'Male')).toBe('');
    expect(flagOf('crp', 'abc', 'Male')).toBe('');
    expect(flagOf('nope', '5', 'Male')).toBe('');
  });
  it('writes the line and a short summary', () => {
    const v = { hb: '10.2', esr: '40', crp: '3', vitd: '12' };
    expect(bloodLine(v, 'Male')).toBe('Hb 10.2 g/dL (Low), ESR 40 mm/hr (High), CRP 3 mg/L, Vit D 12 ng/mL (Low)');
    expect(bloodSummary(v, 'Male')).toBe('Low: Hb, Vit D. High: ESR. Rest in the usual range.');
    expect(bloodSummary({ crp: '2' }, 'Male')).toBe('All values in the usual range.');
    expect(bloodSummary({}, 'Male')).toBe('');
    expect(rangeText('hb', 'Female')).toBe('12-15');
  });
});
describe('report text', () => {
  const x: RepItem = { id: '1', kind: 'xray', date: '2026-12-12', text: 'Joint space reduced. KL grade 2' };
  const b: RepItem = { id: '2', kind: 'blood', date: '2026-12-10', text: '', vals: { vitd: '12' } };
  it('formats one report', () => {
    expect(repText(x, 'Male')).toBe('X-ray 12 Dec: Joint space reduced. KL grade 2');
    expect(repText(b, 'Male')).toBe('Blood 10 Dec: Vit D 12 ng/mL (Low)');
    expect(repText({ ...x, text: '' }, 'Male')).toBe('');
  });
  it('joins reports and skips empty ones', () => {
    expect(repsText({ patient: { sex: 'Male' } as never, reports: { items: [x, { ...b, vals: {} }, b] } })).toBe('X-ray 12 Dec: Joint space reduced. KL grade 2\nBlood 10 Dec: Vit D 12 ng/mL (Low)');
    expect(repsText({ patient: {} as never })).toBe('');
  });
});
describe('compare blood', () => {
  const cur: RepItem = { id: '1', kind: 'blood', date: '2026-12-17', text: '', vals: { vitd: '28', esr: '30', crp: '4' } };
  const old = [{ date: '2026-09-01', vals: { vitd: '12', esr: '20' } }];
  it('better when it moves toward the range, worse when away, skips tests without an earlier value', () => {
    const c = compareBlood(cur, old, 'Male');
    expect(c.find((x) => x.name === 'Vit D')).toMatchObject({ from: 12, to: 28, trend: 'better' });
    expect(c.find((x) => x.name === 'ESR')).toMatchObject({ trend: 'worse' });
    expect(c.find((x) => x.name === 'CRP')).toBeUndefined();
  });
  it('nothing for non blood', () => { expect(compareBlood({ ...cur, kind: 'xray' }, old, 'Male')).toEqual([]); });
});
