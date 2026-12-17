import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download } from 'lucide-react';
import { db } from '../lib/db';
import type { Patient } from '../lib/types';
import { Btn, Field, Modal, useToast } from './ui';
import { patientsCsv, patientsFileName } from '../lib/patientExport';
import { findPatients } from '../lib/find';
import { download } from '../lib/util';

/** Patients to an Excel-readable file: everyone, the ones in the current search, or a hand-picked set. */
export default function PatientExport({ all, shown, searching, onClose }: { all: Patient[]; shown: Patient[]; searching: boolean; onClose: () => void }) {
  const toast = useToast();
  const [who, setWho] = useState<'all' | 'shown' | 'pick'>(searching ? 'shown' : 'all'); const [what, setWhat] = useState<'list' | 'visits'>('list');
  const [pick, setPick] = useState<Set<string>>(new Set()); const [q, setQ] = useState('');
  const rxs = useLiveQuery(() => db.prescriptions.where('status').equals('final').toArray(), []) || [];
  const chosen = who === 'all' ? all : who === 'shown' ? shown : all.filter((p) => pick.has(p.id));
  const opts = q.trim() ? findPatients(all, q) : all;
  const go = () => { if (!chosen.length) { toast('Pick at least one patient', { tone: 'err' }); return; } download(new Blob([patientsCsv(chosen, rxs, what === 'visits')], { type: 'text/csv;charset=utf-8' }), patientsFileName(who === 'all' ? 'all' : who === 'shown' ? 'selected' : 'picked')); toast(`${chosen.length} patient${chosen.length === 1 ? '' : 's'} exported`); onClose(); };
  return (
    <Modal title="Export patients" onClose={onClose} footer={<div className="flex items-center gap-2"><span className="text-xs font-semibold text-slate-500">{chosen.length} patient{chosen.length === 1 ? '' : 's'}</span><Btn variant="ghost" className="ml-auto" onClick={onClose}>Close</Btn><Btn onClick={go}><Download size={16} /> Download</Btn></div>}>
      <div className="space-y-3">
        <Field label="Who"><select className="field" value={who} onChange={(e) => setWho(e.target.value as typeof who)}>
          <option value="all">All patients ({all.length})</option>{searching && <option value="shown">Only the {shown.length} in the current search</option>}<option value="pick">Pick patients…</option></select></Field>
        {who === 'pick' && <div className="space-y-2">
          <input className="field" placeholder="Search to find patients" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="flex gap-3 text-xs font-bold text-brand"><button type="button" onClick={() => setPick(new Set([...pick, ...opts.map((p) => p.id)]))}>Select these</button><button type="button" onClick={() => setPick(new Set())}>Clear</button></div>
          <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">{opts.slice(0, 80).map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={pick.has(p.id)} onChange={() => { const n = new Set(pick); n.has(p.id) ? n.delete(p.id) : n.add(p.id); setPick(n); }} /><span className="min-w-0 flex-1 truncate font-bold">{p.name}</span><span className="text-xs text-slate-500">{p.pid}</span></label>))}
            {opts.length > 80 && <div className="px-3 py-2 text-xs text-slate-500">Showing 80 of {opts.length}. Search to narrow down.</div>}</div></div>}
        <Field label="What"><select className="field" value={what} onChange={(e) => setWhat(e.target.value as typeof what)}>
          <option value="list">Patient list (one row per patient)</option><option value="visits">Patient list with every visit (one row per visit)</option></select></Field>
        <p className="text-xs text-slate-500">A CSV file that opens in Excel or Google Sheets. Private notes are not included. This is not a backup: use Settings &gt; Backup for that.</p>
      </div>
    </Modal>
  );
}
