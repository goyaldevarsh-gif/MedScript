import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, FileText, Printer, Share2 } from 'lucide-react';
import { db, getSettings } from '../lib/db';
import type { Patient } from '../lib/types';
import { Btn, Field, Modal, useToast } from './ui';
import PdfPreview from './PdfPreview';
import { FIT_FOR, LETTER_KINDS, blankForm, letterFileName, letterText, type LetterForm, type LetterKind } from '../lib/letters';
import { buildLetterPdf } from '../lib/letterPdf';
import { makeSnapshot } from '../lib/snapshot';
import { fmtDate, download } from '../lib/util';
import { printBlob, sharePdf } from '../lib/share';
import { visitTs } from '../lib/followup';
import { fmtAgePdf } from '../lib/age';

const iso = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Certificates and letters for one patient: pick the type from the list, fill only what that type needs, get the PDF on the clinic's letterhead. */
export default function LetterModal({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const toast = useToast();
  const last = useLiveQuery(async () => (await db.prescriptions.where('patientId').equals(patient.id).filter((r) => r.status === 'final').toArray()).sort((a, b) => visitTs(b) - visitTs(a))[0], [patient.id]);
  const [kind, setKind] = useState<LetterKind>('medical'); const [f, setF] = useState<LetterForm>(blankForm()); const [touched, setTouched] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => { if (last && !touched) setF((x) => ({ ...x, diagnosis: [last.clinical.diagnosis.trim(), last.clinical.side && last.clinical.side !== 'N/A' ? `(${last.clinical.side})` : ''].filter(Boolean).join(' ') })); }, [last?.id]); // eslint-disable-line
  const set = (p: Partial<LetterForm>) => { setTouched(true); setF((x) => ({ ...x, ...p })); setBlob(null); };
  const today = useMemo(() => iso(Date.now()), []);
  const out = letterText(kind, patient, f, today);
  async function make() {
    if (out.checks.length) { toast(`Fill: ${out.checks.join(', ')}`, { tone: 'err' }); return; }
    setBusy(true); setErr('');
    try {
      const snap = makeSnapshot(await getSettings(), last?.clinicId || '');
      const pl = `Patient: ${patient.name}${patient.age ? ', ' + fmtAgePdf(patient.age, patient.ageUnit) : ''}${patient.pid ? ' (' + patient.pid + ')' : ''}`;
      setBlob(await buildLetterPdf({ snap, title: out.title, paragraphs: out.paragraphs, dateText: fmtDate(Date.now()), patientLine: pl }));
    } catch (e: any) { console.error(e); setErr(e?.message || 'Could not make the PDF'); }
    setBusy(false);
  }
  const name = letterFileName(kind, patient.name);
  if (blob) return (
    <Modal full title={<span className="flex items-center gap-2"><FileText size={18} /> {out.title.toLowerCase().replace(/^./, (c) => c.toUpperCase())}</span>} onClose={onClose}
      footer={<div className="flex flex-wrap items-center gap-2"><Btn variant="ghost" onClick={() => setBlob(null)}>Edit</Btn><div className="ml-auto flex flex-wrap gap-2">
        <Btn variant="secondary" onClick={() => download(blob, name)}><Download size={16} /> Download</Btn>
        <Btn variant="secondary" onClick={() => printBlob(blob)}><Printer size={16} /> Print</Btn>
        <Btn onClick={async () => { const r = await sharePdf(blob, name, out.title); if (r === 'downloaded') toast('Sharing not supported here: PDF downloaded'); }}><Share2 size={16} /> Share</Btn></div></div>}>
      <div className="-m-4 bg-slate-200/70 p-3 sm:p-5"><PdfPreview blob={blob} /></div>
    </Modal>);
  return (
    <Modal title="Certificate / letter" onClose={onClose} footer={<div className="flex items-center gap-2">{err && <span className="flex-1 text-xs font-bold text-red-700">{err}</span>}<Btn variant="ghost" onClick={onClose}>Close</Btn><Btn disabled={busy} onClick={make}>{busy ? 'Making…' : 'Make PDF'}</Btn></div>}>
      <div className="space-y-3">
        <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm font-bold">{patient.name}<span className="font-semibold text-slate-500">{patient.age ? ` · ${fmtAgePdf(patient.age, patient.ageUnit)}` : ''}{patient.sex ? ` · ${patient.sex}` : ''}</span></div>
        <Field label="Which one?"><select className="field" value={kind} onChange={(e) => { setKind(e.target.value as LetterKind); setBlob(null); }} aria-label="Letter type">{LETTER_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></Field>
        {(kind === 'medical' || kind === 'fitness' || kind === 'referral') && <Field label={kind === 'fitness' ? 'Condition treated (optional)' : 'Diagnosis'}><input className="field" value={f.diagnosis} onChange={(e) => set({ diagnosis: e.target.value })} /></Field>}
        {kind === 'medical' && <>
          <Field label="Rest / leave (days)"><div className="flex flex-wrap items-center gap-1.5">{['1', '2', '3', '5', '7', '10', '14', '21'].map((d) => <button key={d} type="button" onClick={() => set({ days: d })} className={`h-9 min-w-9 rounded-lg border px-2 text-sm font-bold ${f.days === d ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white'}`}>{d}</button>)}
            <input inputMode="numeric" className="field !w-20" value={f.days} onChange={(e) => set({ days: e.target.value.replace(/\D/g, '') })} aria-label="Days" /></div></Field>
          <Field label="From"><input type="date" className="field" value={f.from} onChange={(e) => e.target.value && set({ from: e.target.value })} /></Field></>}
        {kind === 'fitness' && <>
          <Field label="Fit to"><select className="field" value={FIT_FOR.includes(f.fitFor) ? f.fitFor : 'other'} onChange={(e) => set({ fitFor: e.target.value === 'other' ? '' : e.target.value })}>{FIT_FOR.map((x) => <option key={x} value={x}>{x}</option>)}<option value="other">other…</option></select>
            {!FIT_FOR.includes(f.fitFor) && <input className="field mt-2" placeholder="e.g. play cricket" value={f.fitFor} onChange={(e) => set({ fitFor: e.target.value })} />}</Field>
          <Field label="From"><input type="date" className="field" value={f.from} onChange={(e) => e.target.value && set({ from: e.target.value })} /></Field></>}
        {kind === 'referral' && <>
          <Field label="To (doctor / hospital)"><input className="field" placeholder="e.g. Dr. A. Sharma, Neurosurgeon, City Hospital" value={f.to} onChange={(e) => set({ to: e.target.value })} /></Field>
          <Field label="Reason for referral"><input className="field" value={f.reason} onChange={(e) => set({ reason: e.target.value })} /></Field></>}
        {kind === 'other' && <>
          <Field label="Title"><input className="field" value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field>
          <Field label="Text"><textarea className="field min-h-[120px]" value={f.body} onChange={(e) => set({ body: e.target.value })} /></Field></>}
        {kind !== 'other' && <Field label="Extra line (optional)"><input className="field" placeholder={kind === 'fitness' ? 'e.g. No heavy lifting for 2 weeks' : 'Anything to add'} value={f.note} onChange={(e) => set({ note: e.target.value })} /></Field>}
        <p className="text-xs text-slate-500">Prints on your clinic header with signature and stamp. If you use a pre-printed letterhead, switch it on in Settings and the header space is left blank.</p>
      </div>
    </Modal>
  );
}
