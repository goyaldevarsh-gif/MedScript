import { describe, it, expect } from 'vitest';
import { assessText, cycle, GRADES, podOn, surgeryLine, hasAssess, guessLimb } from '../src/lib/assess';

const at = new Date(2026, 11, 10, 15).getTime();
describe('assessment', () => {
  it('cycles grades and back to empty', () => {
    expect(cycle('', GRADES)).toBe('5'); expect(cycle('5', GRADES)).toBe('4'); expect(cycle('0', GRADES)).toBe('');
  });
  it('POD counts days', () => {
    expect(podOn('2026-11-26', at)).toBe(14); expect(podOn('2026-12-10', at)).toBe(0); expect(podOn('bad', at)).toBeNull();
    expect(surgeryLine({ surgery: { date: '2026-11-26', what: 'ORIF DR plate' } }, at)).toContain('POD 14 (2 wk)');
  });
  it('all normal stays short, abnormal is listed first', () => {
    expect(assessText({ motor: { 'C5-R': '5', 'C6-R': '5' }, sens: { 'C5-R': 'N' } }, at, ['R'])).toBe('power 5/5 (C5, C6); sensation intact');
    const t = assessText({ motor: { 'L5-R': '3', 'S1-R': '5', 'L5-L': '5' }, twopd: { 'Index-R': '8' } }, at);
    expect(t).toContain('Rt power L5 3/5 (others 5/5)'); expect(t).toContain('Lt power 5/5 (L5)'); expect(t).toContain('Rt 2PD Index 8 mm');
  });
  it('empty is empty', () => { expect(assessText({}, at)).toBe(''); expect(hasAssess({})).toBe(false); expect(hasAssess({ vas: 0 })).toBe(true); });
  it('limb guess', () => { expect(guessLimb('Distal radius fracture')).toBe('upper'); expect(guessLimb('ACL tear')).toBe('lower'); });
});
describe('implant', () => { it('shows in surgery line', () => { expect(surgeryLine({ surgery: { date: '2026-11-26', what: 'ORIF', implant: '3.5 LCP' } }, at)).toContain('(3.5 LCP)'); }); });
