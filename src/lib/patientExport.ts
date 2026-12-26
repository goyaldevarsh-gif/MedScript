import type { Patient, Prescription } from './types';
import { fmtDate } from './util';
import { visitTs } from './followup';
import { ageNow, fmtAgePdf } from './age';
import { adviceAll } from '../data/adviceSecs';

const cell = (v: unknown) => {
  let s = v === undefined || v === null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; // stop spreadsheet formulas coming from names or notes
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const day = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Patients as a CSV that Excel opens. With visits: one row per finished prescription. Private clinical notes are never included. */
export function patientsCsv(patients: Patient[], rxs: Prescription[], withVisits: boolean): string {
  const by = new Map<string, Prescription[]>();
  for (const r of rxs) if (r.status === 'final' && r.patientId) (by.get(r.patientId) || by.set(r.patientId, []).get(r.patientId)!).push(r);
  for (const l of by.values()) l.sort((a, b) => visitTs(b) - visitTs(a));
  const head = ['Patient ID', 'Name', 'Age', 'Sex', 'Mobile', 'Weight (kg)', 'Allergies', 'Locality', 'Referred by', 'Date of birth', 'Visits', 'Last visit'];
  const visitHead = ['Visit date', 'Diagnosis', 'Side', 'Complaint', 'Examination', 'Investigations', 'Medicines', 'Advice', 'Tests for next visit', 'Follow-up after (days)'];
  const out = [(withVisits ? [...head, ...visitHead] : head).map(cell).join(',')];
  for (const p of [...patients].sort((a, b) => a.name.localeCompare(b.name))) {
    const v = by.get(p.id) || []; const a = ageNow(p);
    const base = [p.pid, p.name, fmtAgePdf(a.age, a.ageUnit), p.sex, p.phone, p.weight, p.allergies, p.locality || '', p.referredBy || '', p.dob || '', v.length, v[0] ? day(visitTs(v[0])) : ''];
    if (!withVisits) { out.push(base.map(cell).join(',')); continue; }
    if (!v.length) { out.push([...base, ...visitHead.map(() => '')].map(cell).join(',')); continue; }
    for (const r of v) {
      const c = r.clinical;
      out.push([...base, day(visitTs(r)), c.diagnosis, c.side && c.side !== 'N/A' ? c.side : '', c.complaint, c.examination, c.investigations,
        r.items.map((i) => `${i.brand || i.generic}${i.strength ? ' ' + i.strength : ''}`).join('; '), adviceAll(c).join('; '), c.nextTests || '', r.followUpDays > 0 ? r.followUpDays : ''].map(cell).join(','));
    }
  }
  return '\uFEFF' + out.join('\r\n');
}
export const patientsFileName = (what: string) => `patients-${what}-${fmtDate(Date.now()).replace(/[^0-9a-z]+/gi, '-')}.csv`;
