import { describe, expect, it } from 'vitest';
import { billsCsv } from '../src/lib/billCsv';
import type { Invoice } from '../src/lib/types';

const inv = (o: Partial<Invoice>): Invoice => ({ id: 'a', invNo: 'INV-1', patientId: 'p', patient: { name: 'TEST Patient', phone: '9000000000', pid: 'P1', age: '40', sex: 'M' }, date: '2026-12-10',
  lines: [{ id: 'l1', cat: 'consult', name: 'Consultation', qty: 1, rate: 500 }, { id: 'l2', cat: 'consult', name: 'Injection', qty: 2, rate: 100 }], discount: 100, payments: [{ id: 'x', date: '2026-12-10', amount: 400, mode: 'UPI' }], createdAt: 1, updatedAt: 1, ...o } as Invoice);

describe('billsCsv', () => {
  it('filters by date range, one row per item, bill money once', () => {
    const csv = billsCsv([inv({}), inv({ id: 'b', invNo: 'INV-2', date: '2026-11-01' })], '2026-12-01', '2026-12-31');
    const rows = csv.replace('﻿', '').split('\r\n');
    expect(rows).toHaveLength(3); // header + 2 items of INV-1
    expect(rows[1]).toContain('INV-1'); expect(rows[1]).toContain(',100,600,400,200,'); // discount, total, paid, due
    expect(rows[2].split(',').slice(14, 18)).toEqual(['', '', '', '']);
    expect(csv).not.toContain('INV-2');
  });
  it('neutralises formulas in names', () => {
    const csv = billsCsv([inv({ patient: { name: '=HYPERLINK("x")', phone: '', pid: '', age: '', sex: '' } })], '2026-12-01', '2026-12-31');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
