import type { Patient } from './types';
import { fmtAgePdf } from './age';
import { toISODate } from './util';

/** The letters a doctor is asked for every day. The text is fixed and plain; the doctor only fills the few blanks of the chosen type. */
export type LetterKind = 'medical' | 'fitness' | 'referral' | 'other';
export interface LetterForm { diagnosis: string; days: string; from: string; fitFor: string; note: string; to: string; reason: string; title: string; body: string }
export const LETTER_KINDS: { id: LetterKind; label: string }[] = [
  { id: 'medical', label: 'Medical / sick leave certificate' },
  { id: 'fitness', label: 'Fitness certificate' },
  { id: 'referral', label: 'Referral letter' },
  { id: 'other', label: 'Other (write your own)' },
];
export const blankForm = (diagnosis = ''): LetterForm => ({ diagnosis, days: '3', from: toISODate(new Date()), fitFor: 'resume work', note: '', to: '', reason: '', title: '', body: '' });
export const FIT_FOR = ['resume work', 'attend school / college', 'resume sports', 'travel', 'drive'];

const dmy = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return m ? `${m[3]}/${m[2]}/${m[1]}` : iso; };
const addIso = (iso: string, n: number) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); if (!m) return iso; const d = new Date(+m[1], +m[2] - 1, +m[3] + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const who = (p: Pick<Patient, 'name' | 'age' | 'ageUnit' | 'sex'>) => `${p.name.trim() || 'the patient'}${p.age ? `, ${fmtAgePdf(p.age, p.ageUnit)}` : ''}${p.sex === 'Male' ? ', male' : p.sex === 'Female' ? ', female' : ''}`;
const pron = (sex: string) => (sex === 'Male' ? { s: 'He', p: 'his' } : sex === 'Female' ? { s: 'She', p: 'her' } : { s: 'The patient', p: 'the patient\'s' });

export interface LetterOut { title: string; paragraphs: string[]; checks: string[] }
/** the text of the chosen letter; `checks` lists blanks that are still missing */
export function letterText(kind: LetterKind, p: Pick<Patient, 'name' | 'age' | 'ageUnit' | 'sex'>, f: LetterForm, today: string): LetterOut {
  const pr = pron(p.sex); const checks: string[] = [];
  if (!p.name.trim()) checks.push('patient name');
  if (kind === 'medical') {
    const n = Math.max(1, Math.round(Number(f.days) || 0)); if (!f.diagnosis.trim()) checks.push('diagnosis'); if (!Number(f.days)) checks.push('number of days');
    const to = addIso(f.from, n - 1);
    return { title: 'MEDICAL CERTIFICATE', checks, paragraphs: [
      `This is to certify that ${who(p)} was examined by me on ${dmy(today)} and is suffering from ${f.diagnosis.trim() || '__________'}.`,
      `${pr.s} is advised rest and is unfit for work / school for ${n} day${n === 1 ? '' : 's'}, from ${dmy(f.from)} to ${dmy(to)} (both days included).`,
      ...(f.note.trim() ? [f.note.trim()] : []),
      'This certificate is issued at the request of the patient for the above purpose.' ] };
  }
  if (kind === 'fitness') {
    if (!f.fitFor.trim()) checks.push('fit for');
    return { title: 'FITNESS CERTIFICATE', checks, paragraphs: [
      `This is to certify that ${who(p)} was examined by me on ${dmy(today)}${f.diagnosis.trim() ? ` for ${f.diagnosis.trim()}` : ''}.`,
      `${pr.s} is now medically fit to ${f.fitFor.trim() || '__________'} from ${dmy(f.from)}.`,
      ...(f.note.trim() ? [`Advice / restriction: ${f.note.trim()}`] : []),
      'This certificate is issued at the request of the patient for the above purpose.' ] };
  }
  if (kind === 'referral') {
    if (!f.to.trim()) checks.push('who it is addressed to'); if (!f.reason.trim()) checks.push('reason for referral');
    return { title: 'REFERRAL LETTER', checks, paragraphs: [
      `To,\n${f.to.trim() || '__________'}`,
      `Dear Colleague,`,
      `Kindly see and advise ${who(p)}${f.diagnosis.trim() ? `, who has ${f.diagnosis.trim()}` : ''}.`,
      `Reason for referral: ${f.reason.trim() || '__________'}`,
      ...(f.note.trim() ? [f.note.trim()] : []),
      'Thank you for your kind opinion and management.' ] };
  }
  if (!f.title.trim()) checks.push('title'); if (!f.body.trim()) checks.push('text');
  return { title: (f.title.trim() || 'LETTER').toUpperCase(), checks, paragraphs: f.body.trim() ? f.body.trim().split(/\n{1,}/) : [] };
}
export const letterFileName = (kind: LetterKind, name: string) => `${kind === 'medical' ? 'Medical_Certificate' : kind === 'fitness' ? 'Fitness_Certificate' : kind === 'referral' ? 'Referral_Letter' : 'Letter'}_${(name || 'patient').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'patient'}.pdf`;
