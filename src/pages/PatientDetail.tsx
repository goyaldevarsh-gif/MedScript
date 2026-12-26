import { ageNow, fmtAge } from '../lib/age';
import { useState } from 'react';
import type { Prescription } from '../lib/types';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Pencil, Plus, Trash2, Copy, Send, Check, Receipt, MessageCircle, History, FileText, Download, Repeat } from 'lucide-react';
import { hasWaNumber, openWhatsApp } from '../lib/share';
import { welcomeFor } from '../lib/booklink';
import { db, duplicateRx, useSettings } from '../lib/db';
import { inr, statusOf, totals } from '../lib/billing';
import { markSent, ovMsg, sendRx, wasSent } from '../lib/ovcloud';
import { ovSendable } from '../lib/orthovault';
import DeleteRx from '../components/DeleteRx';
import DeletePatient from '../components/DeletePatient';
import { Badge, Btn, Card, Empty, Modal, useToast } from '../components/ui';
import { uid, download } from '../lib/util';
import PatientForm from '../components/PatientForm';
import RxRow from '../components/RxRow';
import SendToPatient from '../components/SendToPatient';
import PatientDocs from '../components/PatientDocs';
import { ProgressTrend } from '../components/ProgressLine';
import PatientHistory from '../components/PatientHistory';
import LetterModal from '../components/LetterModal';
import { patientsCsv, patientsFileName } from '../lib/patientExport';

export default function PatientDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const p = useLiveQuery(() => db.patients.get(id!), [id]);
  const rxs = useLiveQuery(() => db.prescriptions.where('patientId').equals(id!).toArray().then((a) => a.sort((x, y) => (y.visitAt || y.authorizedAt || y.updatedAt) - (x.visitAt || x.authorizedAt || x.updatedAt))), [id]) || [];
  const bills = useLiveQuery(() => db.invoices.where('patientId').equals(id!).toArray().then((a) => a.sort((x, y) => y.date.localeCompare(x.date) || y.createdAt - x.createdAt)), [id]) || [];
  const settings = useSettings();
  const [edit, setEdit] = useState(false);
  const [askDel, setAskDel] = useState(false); const [delRx, setDelRx] = useState<Prescription | null>(null);
  const [, bump] = useState(0);
  const [sending, setSending] = useState(false); const [hist, setHist] = useState(false); const [letter, setLetter] = useState(false);
  const inOv = rxs.some((r) => wasSent(r.id));
  async function toOv() {
    const all = rxs.filter((x) => x.status === 'final' && ovSendable(x)).sort((x, y) => (x.authorizedAt || x.updatedAt) - (y.authorizedAt || y.updatedAt));
    if (!settings?.ovEmail) return;
    if (!all.length) return toast('Finalize a prescription with at least one medicine first. OrthoVault only accepts those.', { tone: 'err' });
    setSending(true);
    try {
      for (const r of all) { await sendRx({ ...r, patient: { ...r.patient, name: p!.name, age: p!.age, ageUnit: p!.ageUnit, sex: p!.sex, phone: p!.phone, weight: p!.weight, allergies: p!.allergies } }, settings.ovEmail); markSent(r.id); }
      bump((n) => n + 1); toast(`Sent to OrthoVault: ${all.length} visit${all.length > 1 ? 's' : ''}. Later prescriptions will follow automatically.`);
    } catch (e) { toast(ovMsg(e), { tone: 'err' }); }
    setSending(false);
  }
  const lastRx = rxs.find((r) => r.items.length > 0);
  async function repeatLast() { if (!lastRx) return; const c = await duplicateRx(lastRx.id); toast('Last prescription copied as a new draft. Change what is needed.'); nav(`/rx/${c.id}`); }
  if (p === undefined) return null;
  if (!p) return <div className="p-8 text-center text-slate-600">Patient not found. <Link to="/patients" className="font-bold text-brand">Back to patients</Link></div>;
  const finals = rxs.filter((r) => r.status === 'final').length;
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <button onClick={() => nav('/patients')} className="flex items-center gap-1 text-sm font-bold text-slate-600"><ArrowLeft size={16} /> Patients</button>
      <Card className="p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-navy text-xl font-extrabold text-white">{p.name.slice(0, 1).toUpperCase()}</div>
          <div className="min-w-[10rem] flex-1">
            <h1 className="text-2xl font-extrabold">{p.name}</h1>
            <div className="text-sm font-medium text-slate-600">{p.pid} · {fmtAge(ageNow(p).age, ageNow(p).ageUnit).toUpperCase()} · {p.sex || '—'}{p.phone && ` · ${p.phone}`}{p.weight && ` · ${p.weight} kg`}</div>
            {p.allergies && <div className="mt-1 text-sm font-bold text-danger">Allergies: {p.allergies}</div>}
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">{lastRx && <Btn size="sm" onClick={repeatLast}><Repeat size={15} /> Repeat last Rx</Btn>}{finals > 0 && <Btn variant="secondary" size="sm" onClick={() => setHist(true)}><History size={15} /> Summary</Btn>}<Btn variant="secondary" size="sm" onClick={() => setLetter(true)}><FileText size={15} /> Certificate / letter</Btn><Btn variant="ghost" size="sm" title="Export this patient with all visits (Excel)" aria-label="Export patient" onClick={() => { download(new Blob([patientsCsv([p], rxs, true)], { type: 'text/csv;charset=utf-8' }), patientsFileName(p.pid || 'patient')); toast('Exported'); }}><Download size={15} /></Btn>{settings?.ovEmail && rxs.length > 0 && <Btn variant="secondary" size="sm" disabled={sending} onClick={toOv}>{inOv ? <Check size={15} /> : <Send size={15} />} {sending ? 'Sending…' : inOv ? 'In OrthoVault · resend all' : 'To OrthoVault'}</Btn>}{hasWaNumber(p.phone || '') && <Btn variant="secondary" size="sm" onClick={async () => openWhatsApp(p.phone || '', await welcomeFor(p))}><MessageCircle size={15} /> Welcome</Btn>}<Btn variant="secondary" size="sm" onClick={() => setEdit(true)}><Pencil size={15} /> Edit</Btn><Btn size="sm" onClick={() => nav(`/new?patient=${p.id}`)}><Plus size={15} /> New prescription</Btn></div>
        </div>
      </Card>
      {letter && <LetterModal patient={p} onClose={() => setLetter(false)} />}
      {hist && <PatientHistory patientId={p.id} onClose={() => setHist(false)} />}
      <div>
        <div className="mb-2 text-sm font-extrabold uppercase tracking-wide text-slate-500">History ({rxs.length})</div>
        <div className="space-y-2">
          {rxs.map((r) => (
            <div key={r.id} className="flex items-center gap-2">
              <div className="min-w-0 flex-1"><RxRow rx={r} showPatient={false} /></div>
              <SendToPatient rx={r} />
              <Btn variant="ghost" size="sm" title="Delete prescription" onClick={() => setDelRx(r)}><Trash2 size={16} /></Btn>
              {r.status === 'final' && <Btn variant="ghost" size="sm" title="Make bill for this visit" onClick={() => nav(`/bill/new?patient=${p.id}&rx=${r.id}`)}><Receipt size={16} /></Btn>}
              <Btn variant="ghost" size="sm" title="Duplicate as draft" onClick={async () => { const c = await duplicateRx(r.id); toast('Duplicated as draft'); nav(`/rx/${c.id}`); }}><Copy size={16} /></Btn>
            </div>
          ))}
          {!rxs.length && <Empty title="No prescriptions yet" text="Create the first prescription for this patient." action={<Btn onClick={() => nav(`/new?patient=${p.id}`)}><Plus size={16} /> New prescription</Btn>} />}
        </div>
      </div>
      {bills.length > 0 && (
        <div>
          <div className="mb-2 text-sm font-extrabold uppercase tracking-wide text-slate-500">Bills ({bills.length})</div>
          <div className="space-y-2">
            {bills.map((b) => { const st = statusOf(b); const t = totals(b); return (
              <Link key={b.id} to={`/bill/${b.id}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 hover:border-brand">
                <div className="min-w-0 flex-1"><div className="text-[15px] font-extrabold">{b.invNo}</div><div className="text-xs text-slate-500">{b.date}</div></div>
                <div className="text-right"><div className="font-extrabold">{inr(t.total)}</div><Badge tone={({ paid: 'green', partial: 'amber', pending: 'red', cancelled: 'slate', 'refund due': 'blue' } as const)[st]}>{st === 'partial' || st === 'pending' ? `${st}: ${inr(t.due)}` : st}</Badge></div>
              </Link>); })}
          </div>
        </div>
      )}
      <ProgressTrend rxs={rxs} />
      <PatientDocs patientId={p.id} />
      <Btn variant="danger" size="sm" onClick={() => setAskDel(true)}><Trash2 size={15} /> Delete patient</Btn>
      {edit && <PatientForm initial={p} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); toast('Patient updated'); }} />}
      {delRx && <DeleteRx rx={delRx} onClose={() => setDelRx(null)} />}
      {askDel && <DeletePatient p={p} onClose={() => setAskDel(false)} onDeleted={() => nav('/patients')} />}
    </div>
  );
}
