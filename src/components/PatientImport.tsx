import { useMemo, useRef, useState } from 'react';
import { Check, Download, FileUp } from 'lucide-react';
import { Btn, Modal, Spinner, useToast } from './ui';
import { db } from '../lib/db';
import { download } from '../lib/util';
import { FIELDS, SAMPLE_CSV, planImport, readPatientFile, savePlan, type FieldKey, type Mapping, type Parsed } from '../lib/patientImport';

/** Bring an old patient list (Excel or CSV) into the app. Only names and basic details: no prescriptions. */
export default function PatientImport({ onClose }: { onClose: () => void }) {
  const toast = useToast(); const file = useRef<HTMLInputElement>(null);
  const [p, setP] = useState<Parsed | null>(null); const [m, setM] = useState<Mapping>({}); const [fname, setFname] = useState('');
  const [busy, setBusy] = useState(false); const [existing, setExisting] = useState<{ name: string; phone: string }[]>([]);
  const plan = useMemo(() => (p && m.name !== undefined ? planImport(p, m, existing) : null), [p, m, existing]);
  const pick = async (f: File) => {
    setBusy(true);
    try {
      const r = await readPatientFile(f); if (!r.body.length) throw new Error('No rows found in this file.');
      setExisting((await db.patients.toArray()).map((x) => ({ name: x.name, phone: x.phone }))); setP(r); setM(r.mapping); setFname(f.name);
    } catch (e: any) { toast(e.message || 'Could not read this file', { tone: 'err', ms: 7000 }); }
    setBusy(false);
  };
  const run = async () => {
    if (!plan?.patients.length) return; setBusy(true);
    try { const n = await savePlan(plan); toast(`${n} patients added`); onClose(); } catch { toast('Could not save. Nothing was added.', { tone: 'err' }); }
    setBusy(false);
  };
  return (
    <Modal title={<span className="flex items-center gap-2"><FileUp size={18} /> Import old patients</span>} onClose={onClose}
      footer={<div className="flex justify-end gap-2"><Btn variant="secondary" onClick={onClose}>Close</Btn>{plan && plan.patients.length > 0 && <Btn onClick={run} disabled={busy}><Check size={16} /> Add {plan.patients.length} patients</Btn>}</div>}>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Upload your old patient list as Excel or CSV. Only the details below are added (no prescriptions). Patients already in the app, with the same name and mobile, are skipped.</p>
        <input ref={file} type="file" accept=".csv,.tsv,.txt,.xlsx,.xls,.ods" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ''; }} />
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => file.current?.click()} disabled={busy}><FileUp size={16} /> {p ? 'Choose another file' : 'Choose file'}</Btn>
          <Btn variant="secondary" onClick={() => download(new Blob(['\ufeff' + SAMPLE_CSV], { type: 'text/csv' }), 'patients-sample.csv')}><Download size={16} /> Sample file</Btn>
        </div>
        {busy && <div className="flex items-center gap-2 text-sm text-slate-600"><Spinner /> Working…</div>}
        {p && (
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-500">{fname} · {p.body.length} rows. Check that each detail points to the right column.</div>
            <details className="rounded-xl border border-slate-200 bg-white p-3" open={m.name === undefined}><summary className="cursor-pointer text-sm font-bold text-slate-700">Columns used: {FIELDS.filter((f) => m[f.k] !== undefined).map((f) => f.label).join(', ') || 'none yet'} <span className="font-medium text-brand">(change)</span></summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <label key={f.k} className="block"><span className="lbl">{f.label}{f.k === 'name' ? ' *' : ''}</span>
                  <select className="field" value={m[f.k] ?? ''} onChange={(e) => setM({ ...m, [f.k as FieldKey]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                    <option value="">{f.k === 'name' ? 'Choose the name column' : 'Skip'}</option>
                    {p.header.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                  </select></label>))}
            </div></details>
            {plan && (<>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold">
                <span className="text-teal">{plan.patients.length} new</span> · {plan.dup} already in the app{plan.noName ? ` · ${plan.noName} rows without a name skipped` : ''}
              </div>
              <div className="max-h-56 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs"><thead className="sticky top-0 bg-slate-100 font-extrabold"><tr><th className="p-2">Name</th><th className="p-2">Age</th><th className="p-2">Sex</th><th className="p-2">Mobile</th></tr></thead>
                  <tbody>{plan.patients.slice(0, 8).map((x) => <tr key={x.id} className="border-t border-slate-100"><td className="p-2 font-bold">{x.name}</td><td className="p-2">{x.age}{x.age && x.ageUnit === 'M' ? ' m' : ''}</td><td className="p-2">{x.sex}</td><td className="p-2">{x.phone}</td></tr>)}</tbody></table>
              </div>
            </>)}
            {!plan && <div className="text-sm font-semibold text-danger">Choose which column has the patient name.</div>}
          </div>)}
      </div>
    </Modal>
  );
}
