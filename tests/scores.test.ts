import { describe, it, expect } from 'vitest';
import { das28Esr, das28Crp, cdai, beighton, insall, ottawaAnkle, ottawaKnee, oxfordBand } from '../src/lib/scores';
import { CLASSIFICATIONS } from '../src/data/classify';

describe('OPD scores', () => {
  it('DAS28-ESR matches the hand calculation', () => {
    const r = das28Esr(4, 2, 30, 50)!; expect(r.v).toBeCloseTo(0.56 * 2 + 0.28 * Math.SQRT2 + 0.7 * Math.log(30) + 0.7, 1); expect(r.band).toBe('Moderate disease activity');
  });
  it('DAS28 bands', () => {
    expect(das28Esr(0, 0, 5, 0)!.band).toBe('Remission'); expect(das28Esr(28, 28, 90, 100)!.band).toBe('High disease activity');
  });
  it('DAS28-CRP uses ln(CRP+1) and 0.96', () => {
    const r = das28Crp(3, 1, 10, 40)!; expect(r.v).toBeCloseTo(0.56 * Math.sqrt(3) + 0.28 + 0.36 * Math.log(11) + 0.56 + 0.96, 1);
  });
  it('rejects impossible joint counts and blanks', () => {
    expect(das28Esr(29, 0, 20, 10)).toBeNull(); expect(das28Esr(NaN, 0, 20, 10)).toBeNull(); expect(das28Crp(1, 1, -1, 10)).toBeNull();
  });
  it('CDAI is the plain sum with its bands', () => {
    expect(cdai(2, 1, 1.5, 1)!).toEqual({ v: 5.5, band: 'Low disease activity' }); expect(cdai(0, 0, 1, 1.8)!.band).toBe('Remission'); expect(cdai(10, 8, 5, 4)!.band).toBe('High disease activity'); expect(cdai(1, 1, 11, 1)).toBeNull();
  });
  it('Beighton cut-off depends on age', () => {
    expect(beighton(5, 30)!.positive).toBe(true); expect(beighton(5, 12)!.positive).toBe(false); expect(beighton(4, 60)!.positive).toBe(true); expect(beighton(10, 30)).toBeNull();
  });
  it('Insall-Salvati', () => {
    expect(insall(40, 40)!.label).toMatch(/Normal/); expect(insall(55, 40)!.label).toMatch(/alta/); expect(insall(28, 40)!.label).toMatch(/baja/); expect(insall(0, 40)).toBeNull();
  });
  it('Ottawa ankle needs pain plus a finding', () => {
    const base = { ankle: false, mid: false, lat: false, med: false, mt5: false, nav: false, cant: false };
    expect(ottawaAnkle({ ...base, ankle: true }).xray).toEqual([]); expect(ottawaAnkle({ ...base, ankle: true, lat: true }).xray).toEqual(['ankle']);
    expect(ottawaAnkle({ ...base, ankle: true, mid: true, cant: true }).xray).toEqual(['ankle', 'foot']); expect(ottawaAnkle({ ...base, lat: true }).xray).toEqual([]);
  });
  it('Ottawa knee: any one finding', () => {
    expect(ottawaKnee({ age55: false, patella: false, fibula: false, flex: false, cant: false }).xray).toBe(false);
    expect(ottawaKnee({ age55: true, patella: false, fibula: false, flex: false, cant: false }).why).toEqual(['age 55 or more']);
  });
  it('Oxford band', () => {
    expect(oxfordBand(45)).toMatch(/Satisfactory/); expect(oxfordBand(35)).toMatch(/Mild/); expect(oxfordBand(25)).toMatch(/Moderate/); expect(oxfordBand(10)).toMatch(/Severe/); expect(oxfordBand(60)).toBeNull();
  });
});
describe('classification list', () => {
  it('has unique ids and every entry has grades', () => {
    const ids = CLASSIFICATIONS.map((c) => c.id); expect(new Set(ids).size).toBe(ids.length); expect(CLASSIFICATIONS.every((c) => c.grades.length >= 2 && c.area)).toBe(true);
    expect(CLASSIFICATIONS.length).toBeGreaterThanOrEqual(70);
  });
});
