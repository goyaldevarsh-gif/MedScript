import { describe, expect, it } from 'vitest';
import { adviceChips } from '../src/data/advice';
import { woundLine } from '../src/lib/wound';

describe('advice chips', () => {
  const built = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
  it('saved lines first, topped up from built-in to 10, then at most 4 new typed lines', () => {
    const use: Record<string, number> = { n1: 9, n2: 8, n3: 7, n4: 6, n5: 5, A: 50 };
    const r = adviceChips({ use, builtIn: built, saved: ['S1', 'S2'] });
    expect(r.slice(0, 2).map((c) => c.text)).toEqual(['S1', 'S2']); expect(r.filter((c) => c.kind !== 'new')).toHaveLength(10);
    expect(r.filter((c) => c.kind === 'new').map((c) => c.text)).toEqual(['n1', 'n2', 'n3', 'n4']);
  });
  it('saved lines are capped at 12 and removed ones never come back', () => {
    const sv = Array.from({ length: 15 }, (_, i) => 'S' + i);
    expect(adviceChips({ builtIn: built, saved: sv }).filter((c) => c.kind === 'saved')).toHaveLength(12);
    const r = adviceChips({ use: { n1: 3 }, builtIn: built, saved: ['S1'], hidden: ['S1', 'A', 'n1'] }).map((c) => c.text);
    expect(r).not.toContain('S1'); expect(r).not.toContain('A'); expect(r).not.toContain('n1'); expect(r).toContain('B');
  });
  it('no history: just the built-in list, no duplicates', () => { expect(adviceChips({ builtIn: ['A', 'B'] }).map((c) => c.text)).toEqual(['A', 'B']); });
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

import { fuDaysFor, isOralNsaid } from '../src/lib/safety';
import type { RxItem } from '../src/lib/types';
describe('oral NSAID default duration', () => {
  const mk = (o: Partial<RxItem>) => ({ generic: 'Aceclofenac', brand: 'Zerodol', route: 'Oral', ingredients: [], ...o }) as RxItem;
  it('stops at 7 days when the next visit is further away', () => {
    expect(isOralNsaid(mk({}))).toBe(true);
    expect(fuDaysFor(mk({}), 28)).toBe(7);
    expect(fuDaysFor(mk({}), 5)).toBe(5);
  });
  it('other medicines and topical NSAIDs follow the next visit', () => {
    expect(fuDaysFor(mk({ generic: 'Calcium', brand: 'Shelcal' }), 28)).toBe(28);
    expect(fuDaysFor(mk({ generic: 'Diclofenac', brand: 'Voveran gel', route: 'Topical', form: 'Gel' }), 28)).toBe(28);
  });
});
