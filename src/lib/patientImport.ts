import { db, getSettings } from './db';
import { composeAge, parseAge } from './age';
import { readTable } from './inventory';
import { norm, uid } from './util';
import type { Patient, Sex } from './types';

/** Importing an old patient list (Excel or CSV). Headers are guessed, the doctor can change the guess, rows that are already in the app are skipped. */
export type FieldKey = 'name' | 'age' | 'sex' | 'phone' | 'weight' | 'allergies' | 'locality' | 'referredBy' | 'dob';
export const FIELDS: { k: FieldKey; label: string; re: RegExp }[] = [
  { k: 'name', label: 'Patient name', re: /^(patient'?s? ?name|name( of (the )?patient)?|patient|pt\.? ?name|full ?name)$/i },
  { k: 'age', label: 'Age', re: /^(age|age ?\/ ?sex|age ?(in )?(yrs?|years?))$/i },
  { k: 'sex', label: 'Sex', re: /^(sex|gender|m ?\/ ?f)$/i },
  { k: 'phone', label: 'Mobile', re: /(mobile|phone|contact|whats ?app|mob\b|cell|tel)/i },
  { k: 'weight', label: 'Weight (kg)', re: /^(weight|wt|weight ?\(?kg\)?)$/i },
  { k: 'allergies', label: 'Allergies', re: /(allerg)/i },
  { k: 'locality', label: 'Address / area', re: /^(address|locality|area|city|village|place|town|residence|location)$/i },
  { k: 'referredBy', label: 'Referred by', re: /(referred|reference|ref\.? ?by|source)/i },
  { k: 'dob', label: 'Date of birth', re: /(dob|birth)/i },
];
export type Mapping = Partial<Record<FieldKey, number>>;
export interface Parsed { header: string[]; body: string[][]; mapping: Mapping }

export function parseTable(table: string[][]): Parsed {
  const t = table.filter((r) => r.some((c) => String(c).trim()));
  let hi = t.slice(0, 15).findIndex((r) => r.some((c) => FIELDS[0].re.test(String(c).trim())));
  if (hi < 0) hi = 0;
  const header = (t[hi] || []).map((c) => String(c).trim());
  const mapping: Mapping = {};
  for (const f of FIELDS) { const i = header.findIndex((h, j) => f.re.test(h) && !Object.values(mapping).includes(j)); if (i >= 0) mapping[f.k] = i; }
  return { header, body: t.slice(hi + 1), mapping };
}
export async function readPatientFile(f: File): Promise<Parsed> { return parseTable(await readTable(f)); }

export const cleanPhone = (v: string): string => {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : String(v || '').trim();
};
export const cleanSex = (v: string): Sex => { const s = String(v || '').trim().toLowerCase(); return /^(m|male|boy|man)$/.test(s) ? 'Male' : /^(f|female|girl|woman)$/.test(s) ? 'Female' : s ? 'Other' : ''; };
export function cleanAge(v: string): { age: string; ageUnit: 'Y' | 'M' } {
  const s = String(v || '').trim(); const a = parseAge(s, 'Y');
  if (!a) { const m = /(\d{1,3})/.exec(s); return m ? { age: m[1], ageUnit: 'Y' } : { age: '', ageUnit: 'Y' }; }
  return composeAge(a);
}
/** 31/12/1980, 31-12-80, 1980-12-31 -> YYYY-MM-DD (day first, as in India); empty when it cannot be read */
export function cleanDob(v: string): string {
  const s = String(v || '').trim(); let y = 0, m = 0, d = 0, x: RegExpExecArray | null;
  if ((x = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s))) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if ((x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s))) { d = +x[1]; m = +x[2]; y = +x[3]; if (y < 100) y += y > new Date().getFullYear() % 100 ? 1900 : 2000; }
  else return '';
  const dt = new Date(y, m - 1, d); if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d || dt.getTime() > Date.now() || y < 1900) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const title = (s: string) => s.replace(/\s+/g, ' ').trim();
const key = (name: string, phone: string) => norm(name) + '|' + (/^\d{10}$/.test(phone) ? phone : '');

export interface Plan { patients: Omit<Patient, 'pid' | 'createdAt' | 'updatedAt'>[]; dup: number; noName: number }
export function planImport(p: Parsed, m: Mapping, existing: Pick<Patient, 'name' | 'phone'>[]): Plan {
  const seen = new Set(existing.map((e) => key(e.name, cleanPhone(e.phone))));
  const cell = (r: string[], k: FieldKey) => (m[k] === undefined ? '' : String(r[m[k]!] ?? '').trim());
  const out: Plan['patients'] = []; let dup = 0, noName = 0;
  for (const r of p.body) {
    const name = title(cell(r, 'name')); if (!name || name.length < 2 || /^(total|name)$/i.test(name)) { if (r.some((c) => String(c).trim())) noName++; continue; }
    const phone = cleanPhone(cell(r, 'phone')); const k = key(name, phone);
    if (seen.has(k)) { dup++; continue; } seen.add(k);
    const dob = cleanDob(cell(r, 'dob')); const age = cleanAge(cell(r, 'age'));
    out.push({ id: uid(), name, ...age, sex: cleanSex(cell(r, 'sex')), phone, weight: cell(r, 'weight').replace(/[^\d.]/g, ''), allergies: cell(r, 'allergies'), referredBy: cell(r, 'referredBy') || undefined, locality: cell(r, 'locality') || undefined, ...(dob ? { dob } : {}) });
  }
  return { patients: out, dup, noName };
}
export async function savePlan(plan: Plan): Promise<number> {
  const n = plan.patients.length; if (!n) return 0;
  await db.transaction('rw', db.patients, db.settings, async () => {
    const s = await getSettings(); const now = Date.now();
    const rows = plan.patients.map((p, i) => ({ ...p, pid: 'P-' + String(s.patientCounter + i + 1).padStart(5, '0'), createdAt: now, updatedAt: now - i }));
    await db.patients.bulkPut(rows);
    await db.settings.put({ key: 'main', value: { ...s, patientCounter: s.patientCounter + n } });
  });
  return n;
}
export const SAMPLE_CSV = 'Name,Age,Sex,Mobile,Weight,Allergies,Address,Referred by,DOB\nSample Patient,45,Male,9876543210,70,,Sample Colony,,\nSample Patient Two,32,Female,9123456780,58,Sulfa drugs,,Dr. A. Sharma,1993-05-14\n';
