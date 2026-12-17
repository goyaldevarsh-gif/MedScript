import { describe, it, expect } from 'vitest';
import { letterText, blankForm } from '../src/lib/letters';
import { patientsCsv } from '../src/lib/patientExport';
const P: any = { id: 'p1', pid: 'P-1', name: 'Ravi Kumar', age: '40', ageUnit: 'Y', sex: 'Male', phone: '9999999999', weight: '70', allergies: '', createdAt: 1, updatedAt: 1 };
describe('letters', () => {
  it('medical certificate: days counted from the start date, both included', () => {
    const f = { ...blankForm('Ankle sprain'), days: '3', from: '2026-12-30' };
    const o = letterText('medical', P, f, '2026-12-30'); expect(o.checks).toEqual([]);
    expect(o.paragraphs.join(' ')).toContain('from 30/12/2026 to 01/01/2027'); expect(o.paragraphs.join(' ')).toContain('He is advised rest');
  });
  it('lists what is still missing', () => {
    expect(letterText('referral', P, blankForm(), '2026-12-30').checks).toEqual(['who it is addressed to', 'reason for referral']);
    expect(letterText('medical', P, blankForm(''), '2026-12-30').checks).toContain('diagnosis');
  });
});
describe('patient export', () => {
  const rx: any = { id: 'r1', status: 'final', patientId: 'p1', createdAt: 5, authorizedAt: 5, followUpDays: 7, clinical: { diagnosis: 'ACL tear', side: 'Right', complaint: '', examination: '', investigations: '', advice: ['Ice'], notes: 'PRIVATE' }, items: [{ brand: 'Aceclo', generic: 'Aceclofenac', strength: '100' }] };
  it('one row per patient, or per visit, never the private note, formulas defused', () => {
    const a = patientsCsv([P, { ...P, id: 'p2', name: '=cmd()' }], [rx], false).split('\r\n'); expect(a).toHaveLength(3); expect(a.join('|')).toContain("'=cmd()");
    const b = patientsCsv([P], [rx], true); expect(b).toContain('ACL tear'); expect(b).toContain('Aceclo 100'); expect(b).not.toContain('PRIVATE'); expect(b.charCodeAt(0)).toBe(0xFEFF);
  });
});
