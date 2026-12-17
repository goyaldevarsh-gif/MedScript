import { describe, expect, it } from 'vitest';
import { cleanAge, cleanDob, cleanPhone, cleanSex, parseTable, planImport } from '../src/lib/patientImport';

describe('patient import', () => {
  it('guesses the columns from the header row, even below a title line', () => {
    const p = parseTable([['OPD register'], ['Sr', 'Patient Name', 'Age', 'Gender', 'Mobile No', 'Address'], ['1', 'Ramesh Kumar', '45 yrs', 'M', '+91 98765 43210', 'Jhotwara']]);
    expect(p.mapping).toMatchObject({ name: 1, age: 2, sex: 3, phone: 4, locality: 5 });
    const plan = planImport(p, p.mapping, []);
    expect(plan.patients[0]).toMatchObject({ name: 'Ramesh Kumar', age: '45', sex: 'Male', phone: '9876543210', locality: 'Jhotwara' });
  });
  it('skips people already in the app, repeats in the file and rows without a name', () => {
    const p = parseTable([['Name', 'Mobile'], ['Sita Devi', '9123456780'], ['sita  devi', '91234 56780'], ['Gita', ''], ['', '9000000000'], ['Mohan', '9111111111']]);
    const plan = planImport(p, p.mapping, [{ name: 'Mohan', phone: '9111111111' }]);
    expect(plan.patients.map((x) => x.name)).toEqual(['Sita Devi', 'Gita']);
    expect(plan.dup).toBe(2); expect(plan.noName).toBe(1);
  });
  it('cleans single values', () => {
    expect(cleanPhone('098765 43210')).toBe('9876543210'); expect(cleanSex('female')).toBe('Female'); expect(cleanAge('6 months')).toEqual({ age: '6', ageUnit: 'M' });
    expect(cleanDob('14/05/1993')).toBe('1993-05-14'); expect(cleanDob('31/02/1993')).toBe(''); expect(cleanDob('2999-01-01')).toBe('');
  });
});

import { dueFor, noAnswer } from '../src/lib/fuOutcome';
describe('follow-up outcomes', () => {
  const rx: any = { createdAt: new Date(2026, 11, 1).getTime(), authorizedAt: new Date(2026, 11, 1).getTime(), followUpDays: 7 };
  const now = new Date(2026, 11, 10, 11).getTime();
  it('moves the date when rescheduled and hides after no answer', () => {
    expect(dueFor(rx, undefined, now).fu?.getDate()).toBe(8);
    expect(dueFor(rx, { s: 'resched', date: '2026-12-20', at: now }, now).fu?.getDate()).toBe(20);
    expect(dueFor(rx, noAnswer(undefined, now), now).hidden).toBe(true);
    expect(dueFor(rx, noAnswer(undefined, now), now + 3 * 86400000).hidden).toBe(false);
  });
  it('closes after the third no answer', () => {
    const a = noAnswer(undefined, now), b = noAnswer(a, now), c = noAnswer(b, now);
    expect([a.s, b.s, c.s]).toEqual(['noans', 'noans', 'closed']);
    expect(dueFor(rx, c, now).hidden).toBe(true);
  });
});

import { DEFAULT_SHORTCUTS, expandShortcut } from '../src/data/shortcuts';
describe('text shortcuts', () => {
  const L = DEFAULT_SHORTCUTS;
  it('expands ;key + space inside a line and keeps the caret after it', () => {
    const v = 'Rest\n;nwb '; const r = expandShortcut(v, v.length, L, 'advice')!;
    expect(r.value.startsWith('Rest\nNon-weight bearing')).toBe(true); expect(r.caret).toBe(r.value.length);
  });
  it('does nothing for plain words, unknown keys or another field', () => {
    expect(expandShortcut('ice ', 4, L, 'advice')).toBeNull(); expect(expandShortcut(';zzz ', 5, L, 'advice')).toBeNull();
    expect(expandShortcut(';kneeex ', 8, L, 'advice')).toBeNull(); expect(expandShortcut(';kneeex ', 8, L, 'exam')).not.toBeNull();
  });
  it('works in the middle of the text', () => {
    const v = 'a ;ice  b'; const r = expandShortcut(v, 7, L, 'advice')!; expect(r.value.startsWith('a Apply an ice pack')).toBe(true); expect(r.value.endsWith('  b')).toBe(true);
  });
});
