import { describe, expect, it } from 'vitest';
import { isKKey, mergeFirst } from '../src/lib/syncmerge';

describe('first meeting of two devices keeps both sides', () => {
  it('lists of items merge by id and this device wins a clash', () => {
    const local = [{ id: 'a', name: 'Knee brace', qty: 3 }, { id: 'b', name: 'Splint', qty: 1 }];
    const remote = [{ id: 'b', name: 'Splint', qty: 9 }, { id: 'c', name: 'Bandage', qty: 5 }];
    expect(mergeFirst(local, remote)).toEqual([...local, { id: 'c', name: 'Bandage', qty: 5 }]);
  });
  it('rate lists merge key by key, this device wins', () => { expect(mergeFirst({ 'opd:consult': 500, 'brace:x': 100 }, { 'opd:consult': 300, 'plaster:pop': 400 })).toEqual({ 'opd:consult': 500, 'brace:x': 100, 'plaster:pop': 400 }); });
  it('an empty side never wipes the other', () => { expect(mergeFirst(undefined, [{ id: 'a' }])).toEqual([{ id: 'a' }]); expect(mergeFirst({ a: 1 }, null)).toEqual({ a: 1 }); expect(mergeFirst('', 'https://x/')).toBe('https://x/'); });
  it('only fees/stock rows travel, never personal ones', () => { expect(isKKey('stock')).toBe(true); expect(isKKey('prices')).toBe(true); expect(isKKey('support')).toBe(false); expect(isKKey('main')).toBe(false); });
});
