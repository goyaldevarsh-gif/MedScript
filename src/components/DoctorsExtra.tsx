import { useState } from 'react';
import { Plus, Trash2, UserRoundCog } from 'lucide-react';
import type { AppSettings, CoDoctor } from '../lib/types';
import { addDoctor, removeBenchDoctor, switchDoctor, updateSettings } from '../lib/db';
import { uid } from '../lib/util';
import { Btn, Field, useToast } from './ui';

const drName = (n: string) => (/^dr/i.test(n.trim()) ? n.trim() : 'Dr. ' + n.trim());

/** Under Doctor profile: (1) other doctors of the clinic whose name can be added to a prescription, (2) colleagues who use this same device with their own profile. */
export function DoctorsExtra({ s }: { s: AppSettings }) {
  const toast = useToast(); const [c, setC] = useState<CoDoctor | null>(null); const [nd, setNd] = useState<string | null>(null);
  const co = s.coDoctors || []; const bench = s.bench || [];
  const saveCo = async () => {
    if (!c || !c.fullName.trim()) return toast('Enter the doctor\'s name');
    await updateSettings((x) => { x.coDoctors = [...(x.coDoctors || []).filter((y) => y.id !== c.id), { ...c, fullName: c.fullName.trim() }]; });
    setC(null); toast('Saved. Choose this doctor on a prescription to print the name');
  };
  return (
    <div className="space-y-4 border-t border-slate-200 pt-4">
      <div>
        <div className="flex items-center justify-between"><div className="font-bold">Another doctor's name on the prescription</div>{!c && <Btn size="sm" variant="secondary" onClick={() => setC({ id: uid(), fullName: '', qualifications: '', specialty: '', regNo: '', regCouncil: '' })}><Plus size={15} /> Add</Btn>}</div>
        <p className="mt-0.5 text-sm text-slate-600">For a clinic where two doctors share the letterhead (for example orthopaedics and obs &amp; gynae). Their name is added below yours on a prescription only when you tick it while writing.</p>
        {co.map((d) => (
          <div key={d.id} className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <div className="min-w-0 flex-1"><div className="truncate font-bold">{drName(d.fullName)}</div><div className="truncate text-xs text-slate-500">{[d.qualifications, d.specialty].filter(Boolean).join(' · ')}</div></div>
            <Btn size="sm" variant="secondary" onClick={() => setC(d)}>Edit</Btn>
            <button aria-label="Remove" className="rounded p-1.5 text-slate-500 hover:bg-slate-100" onClick={async () => { await updateSettings((x) => { x.coDoctors = (x.coDoctors || []).filter((y) => y.id !== d.id); }); }}><Trash2 size={16} /></button>
          </div>))}
        {c && (
          <div className="mt-2 grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">
            <Field label="Full name *"><input className="field" autoFocus value={c.fullName} onChange={(e) => setC({ ...c, fullName: e.target.value })} /></Field>
            <Field label="Qualifications"><input className="field" value={c.qualifications} onChange={(e) => setC({ ...c, qualifications: e.target.value })} placeholder="e.g. MBBS, MS (Obs & Gynae)" /></Field>
            <Field label="Specialty"><input className="field" value={c.specialty} onChange={(e) => setC({ ...c, specialty: e.target.value })} /></Field>
            <Field label="Registration number"><input className="field" value={c.regNo} onChange={(e) => setC({ ...c, regNo: e.target.value })} /></Field>
            <Field label="Registration council"><input className="field" value={c.regCouncil} onChange={(e) => setC({ ...c, regCouncil: e.target.value })} /></Field>
            <div className="flex items-end justify-end gap-2"><Btn variant="secondary" onClick={() => setC(null)}>Cancel</Btn><Btn onClick={saveCo}>Save doctor</Btn></div>
          </div>)}
      </div>

      <div>
        <div className="flex items-center justify-between"><div className="flex items-center gap-2 font-bold"><UserRoundCog size={17} /> Doctors using this device</div>{nd === null && <Btn size="sm" variant="secondary" onClick={() => setNd('')}><Plus size={15} /> Add doctor</Btn>}</div>
        <p className="mt-0.5 text-sm text-slate-600">For a clinic where several doctors use one computer. Each doctor has their own name, registration, signature and seal on the prescription. Patients, bills and stock stay common to the clinic. Switch doctor from here or from the name at the bottom of the menu. The switch applies to every device signed in to this account.</p>
        {nd !== null && (
          <div className="mt-2 flex flex-wrap gap-2"><input className="field !w-auto min-w-0 flex-1" autoFocus placeholder="Doctor's full name" value={nd} onChange={(e) => setNd(e.target.value)} />
            <Btn onClick={async () => { if (!nd.trim()) return toast('Enter the doctor\'s name'); await addDoctor(nd); setNd(null); toast('Doctor added and selected. Fill in their details above'); }}>Add and switch</Btn><Btn variant="secondary" onClick={() => setNd(null)}>Cancel</Btn></div>)}
        {bench.map((b) => (
          <div key={b.id} className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <div className="min-w-0 flex-1 truncate font-bold">{b.doctor.fullName ? drName(b.doctor.fullName) : 'Doctor (name not set)'}</div>
            <Btn size="sm" onClick={async () => { await switchDoctor(b.id); toast('Now using ' + (b.doctor.fullName ? drName(b.doctor.fullName) : 'this doctor')); }}>Switch to</Btn>
            <button aria-label="Remove" className="rounded p-1.5 text-slate-500 hover:bg-slate-100" onClick={async () => { if (confirm('Remove this doctor profile from this device? Past prescriptions keep their printed details.')) await removeBenchDoctor(b.id); }}><Trash2 size={16} /></button>
          </div>))}
      </div>
    </div>
  );
}
