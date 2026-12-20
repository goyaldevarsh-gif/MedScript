import { describe, expect, it } from 'vitest';
import { abl, kidDose, laMax, periop, since } from '../src/lib/calcs';

describe('local anaesthetic maximum', () => {
  it('lignocaine by weight, with and without adrenaline', () => {
    expect(laMax('lido', false, 60)).toMatchObject({ mg: 270, capped: false });
    expect(laMax('lido', true, 60)).toMatchObject({ mg: 420 });
    expect(laMax('lido', false, 60)!.ml).toEqual([{ l: '1%', ml: 27 }, { l: '2%', ml: 13.5 }]);
  });
  it('caps at the absolute maximum', () => {
    expect(laMax('lido', false, 100)).toMatchObject({ mg: 300, capped: true });
    expect(laMax('bupi', false, 100)).toMatchObject({ mg: 175, capped: true });
  });
  it('ropivacaine ignores the adrenaline choice, bad weight gives nothing', () => {
    expect(laMax('ropi', true, 50)!.mg).toBe(laMax('ropi', false, 50)!.mg);
    expect(laMax('lido', false, 0)).toBeNull();
  });
});
describe('blood loss and perioperative', () => {
  it('allowable blood loss', () => {
    expect(abl(70, false, 13, 9)).toEqual({ ebv: 4900, abl: 1782 });
    expect(abl(60, true, 12, 8)).toEqual({ ebv: 3900, abl: 1560 });
    expect(abl(70, false, 8, 9)).toBeNull();
  });
  it('TXA and cefazolin by weight', () => {
    expect(periop(70)).toEqual({ txaMg: 1050, cefMg: 2000 });
    expect(periop(125)!.cefMg).toBe(3000);
    expect(periop(-1)).toBeNull();
  });
});
describe('child dose and days since', () => {
  it('paracetamol and ibuprofen', () => {
    expect(kidDose('para', 20)).toEqual({ mg: 300, dayMax: 1200, ml: [{ l: '125 mg/5 mL', ml: 12 }, { l: '250 mg/5 mL', ml: 6 }] });
    expect(kidDose('ibu', 15)!.mg).toBe(150);
    expect(kidDose('ibu', 15)!.ml).toEqual([{ l: '100 mg/5 mL', ml: 7.5 }]);
  });
  it('days since a date', () => {
    const now = new Date(2026, 11, 17, 10).getTime();
    expect(since('2026-11-26', now)).toEqual({ days: 21, text: '21 days (3 weeks)' });
    expect(since('2026-12-10', now)!.text).toBe('7 days (1 week)');
    expect(since('2026-12-15', now)!.text).toBe('2 days');
    expect(since('2027-01-01', now)).toBeNull();
    expect(since('', now)).toBeNull();
  });
});
