import { describe, expect, it } from 'vitest';
import { setMatches, cloneItems } from '../src/components/MedSets';
import { CATALOGUE } from '../src/data/catalogue';
import { itemFromMedicine } from '../src/lib/defaults';

const set = (dx: string) => ({ id: 's', name: 'n', dx, items: [] });
describe('medicine sets', () => {
  it('matches the visit diagnosis loosely', () => {
    expect(setMatches(set('Osteoarthritis knee'), 'osteoarthritis knee (right)')).toBe(true);
    expect(setMatches(set('Osteoarthritis knee'), 'Frozen shoulder')).toBe(false);
    expect(setMatches(set(''), 'Frozen shoulder')).toBe(false);
  });
  it('applying a set gives fresh ids and drops the carried-from badge', () => {
    const it = { ...itemFromMedicine(CATALOGUE[0]), id: 'old', carried: '12 Nov' };
    const [c] = cloneItems([it]);
    expect(c.id).not.toBe('old'); expect(c.carried).toBeUndefined(); expect(c.freq).toBe(it.freq);
  });
});
