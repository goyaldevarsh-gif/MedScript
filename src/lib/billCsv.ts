import type { Invoice } from './types';
import { catLabel, lineTotal, statusOf, totals } from './billing';

const cell = (v: unknown) => {
  let s = v === undefined || v === null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; // stop spreadsheet formulas from names/notes
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const num = (n: number) => Math.round(n * 100) / 100;

/** Bills from `from` to `to` (YYYY-MM-DD, inclusive) as CSV that Excel opens. One row per bill item;
 *  bill-level money (discount, total, paid, due) sits on the first row of each bill so column sums stay correct. */
export function billsCsv(invs: Invoice[], from: string, to: string, refOf: (patientId: string) => string = () => ''): string {
  const head = ['Date', 'Bill no', 'Status', 'Patient', 'Patient ID', 'Mobile', 'Age', 'Sex', 'Referred by', 'Item', 'Type', 'Qty', 'Rate', 'Item amount', 'Discount', 'Bill total', 'Paid', 'Balance', 'Payments', 'Note'];
  const out = [head.map(cell).join(',')];
  const list = invs.filter((i) => i.date >= from && i.date <= to).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  for (const i of list) {
    const t = totals(i); const lines = i.lines.filter((l) => l.name.trim() || l.rate);
    const pays = i.payments.map((p) => `${p.mode} ${num(p.amount)} on ${p.date}`).join('; ');
    const base = [i.date, i.invNo, statusOf(i), i.patient.name, i.patient.pid, i.patient.phone, i.patient.age, i.patient.sex, refOf(i.patientId)];
    (lines.length ? lines : [null]).forEach((l, k) => {
      const first = k === 0;
      out.push([...base, l ? l.name || catLabel(l.cat) : '', l ? catLabel(l.cat) : '', l ? l.qty : '', l ? l.rate : '', l ? num(lineTotal(l)) : '',
        first ? num(Number(i.discount) || 0) : '', first ? num(t.total) : '', first ? num(t.paid) : '', first ? t.due : '', first ? pays : '', first ? i.note || '' : ''].map(cell).join(','));
    });
  }
  return '﻿' + out.join('\r\n');
}
