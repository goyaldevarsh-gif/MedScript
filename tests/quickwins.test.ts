import { describe, expect, it } from 'vitest';
import { topAdvice } from '../src/data/advice';
import { woundLine } from '../src/lib/wound';

describe('advice shortcuts', () => {
  it('the doctor\'s most used lines come first, then the built-in ones, at most 10', () => {
    const r = topAdvice({ 'Walk daily': 9, 'Ice pack': 3 }, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K']);
    expect(r[0]).toBe('Walk daily'); expect(r[1]).toBe('Ice pack'); expect(r).toHaveLength(10); expect(r).not.toContain('K');
  });
  it('saved lines stay first in saved order and are never cut, even past 10', () => {
    const sv = Array.from({ length: 12 }, (_, i) => 'S' + i);
    const r = topAdvice({ Z: 99 }, ['A'], 10, sv); expect(r.slice(0, 12)).toEqual(sv); expect(r).toHaveLength(12);
    expect(topAdvice(undefined, ['A', 'B'], 10, ['S0', 'S1']).slice(0, 3)).toEqual(['S0', 'S1', 'A']);
  });
  it('no history: just the built-in list; no duplicates', () => {
    expect(topAdvice(undefined, ['A', 'B'])).toEqual(['A', 'B']);
    expect(topAdvice({ A: 5 }, ['A', 'B'])).toEqual(['A', 'B']);
  });
});
describe('wound size', () => {
  const base = { authorizedAt: 1, createdAt: 1 };
  it('prints length x width x depth in cm', () => {
    expect(woundLine({ ...base, wound: { on: true, type: 'Traumatic', len: '4', wid: '2', dep: '1.5' } })).toContain('Size: 4 x 2 x 1.5 cm (L x W x D)');
  });
  it('size is optional and depth is optional', () => {
    expect(woundLine({ ...base, wound: { on: true, type: 'Traumatic' } })).not.toContain('Size');
    expect(woundLine({ ...base, wound: { on: true, len: '3', wid: '1' } })).toContain('Size: 3 x 1 cm (L x W)');
  });
});
