import { useMemo, useState } from 'react';
import { Calculator, ListChecks } from 'lucide-react';
import { Btn, Chip, Modal } from './ui';
import { CLASSIFICATIONS, bmi, crcl, crclNote } from '../data/classify';
import { ageYears } from '../lib/age';
import type { Patient } from '../lib/types';

/** Optional: look up a classification or run a calculator. "Add" puts one short line in the diagnosis or the notes; nothing happens if the doctor does not tap it. */
export default function ClassifyTool({ patient, onDiagnosis, onNote }: { patient: Patient; onDiagnosis: (t: string) => void; onNote: (t: string) => void }) {
  const [open, setOpen] = useState(false); const [tab, setTab] = useState<'cls' | 'calc'>('cls'); const [q, setQ] = useState(''); const [sel, setSel] = useState('');
  const [h, setH] = useState(''); const [w, setW] = useState(patient.weight || ''); const [cr, setCr] = useState('');
  const list = useMemo(() => CLASSIFICATIONS.filter((c) => !q.trim() || (c.name + ' ' + c.area).toLowerCase().includes(q.trim().toLowerCase())), [q]);
  const cur = CLASSIFICATIONS.find((c) => c.id === sel);
  const b = bmi(Number(w), Number(h)); const age = ageYears(patient.age, patient.ageUnit); const cc = crcl(age, Number(w), Number(cr), patient.sex === 'Female');
  const done = () => { setOpen(false); setSel(''); };
  return (
    <>
      <button type="button" className="flex items-center gap-1.5 text-xs font-bold text-brand underline-offset-2 hover:underline" onClick={() => setOpen(true)}><ListChecks size={14} /> Classification & calculators (optional)</button>
      {open && (
        <Modal title="Classification & calculators" onClose={done} wide footer={<div className="text-xs text-slate-500">For your own use. Nothing goes on the prescription unless you tap Add.</div>}>
          <div className="space-y-3">
            <div className="flex gap-2"><Chip active={tab === 'cls'} onClick={() => setTab('cls')}><ListChecks size={14} className="mr-1" /> Classifications</Chip><Chip active={tab === 'calc'} onClick={() => setTab('calc')}><Calculator size={14} className="mr-1" /> Calculators</Chip></div>
            {tab === 'cls' && !cur && (<>
              <input className="field" placeholder="Search: Garden, Schatzker, hip, ankle…" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="grid gap-2 sm:grid-cols-2">{list.map((c) => <button key={c.id} type="button" className="rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-brand" onClick={() => setSel(c.id)}><div className="text-sm font-extrabold">{c.name}</div><div className="text-xs text-slate-500">{c.area}</div></button>)}</div>
              {!list.length && <div className="text-sm text-slate-500">No classification with that name.</div>}
            </>)}
            {tab === 'cls' && cur && (<>
              <button type="button" className="text-sm font-bold text-brand" onClick={() => setSel('')}>← All classifications</button>
              <div className="text-base font-extrabold">{cur.name}</div>
              <div className="space-y-2">{cur.grades.map((g) => (
                <div key={g.g} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
                  <div className="min-w-0 flex-1"><div className="text-sm font-extrabold">{g.g}</div><div className="text-xs text-slate-600">{g.d}</div></div>
                  <Btn size="sm" variant="secondary" onClick={() => { onDiagnosis(`${cur.name.split(' (')[0]} ${g.g}`); done(); }}>Add to diagnosis</Btn>
                  <Btn size="sm" variant="secondary" onClick={() => { onNote(`${cur.name.split(' (')[0]}: ${g.g} (${g.d})`); done(); }}>Add to notes</Btn>
                </div>))}</div>
            </>)}
            {tab === 'calc' && (<div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-3"><div className="mb-2 text-sm font-extrabold">BMI</div>
                <div className="grid grid-cols-2 gap-2"><label className="block"><span className="lbl">Weight (kg)</span><input inputMode="decimal" className="field" value={w} onChange={(e) => setW(e.target.value)} /></label><label className="block"><span className="lbl">Height (cm)</span><input inputMode="decimal" className="field" value={h} onChange={(e) => setH(e.target.value)} /></label></div>
                {b && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><b>{b.v}</b> kg/m² · {b.label}<Btn size="sm" variant="secondary" onClick={() => { onNote(`BMI ${b.v} (${b.label})`); done(); }}>Add to notes</Btn></div>}</div>
              <div className="rounded-xl border border-slate-200 bg-white p-3"><div className="mb-2 text-sm font-extrabold">Creatinine clearance (Cockcroft-Gault)</div>
                <div className="grid grid-cols-2 gap-2"><label className="block"><span className="lbl">Serum creatinine (mg/dL)</span><input inputMode="decimal" className="field" value={cr} onChange={(e) => setCr(e.target.value)} /></label><div className="text-xs text-slate-500 self-end pb-2">Uses age {isFinite(age) ? Math.floor(age) : '?'} y, weight {w || '?'} kg, {patient.sex === 'Female' ? 'female' : 'male'} from this patient.</div></div>
                {cc !== null && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><b>{cc}</b> mL/min · {crclNote(cc)}<Btn size="sm" variant="secondary" onClick={() => { onNote(`CrCl ${cc} mL/min (creatinine ${cr})`); done(); }}>Add to notes</Btn></div>}</div>
            </div>)}
          </div>
        </Modal>)}
    </>
  );
}
