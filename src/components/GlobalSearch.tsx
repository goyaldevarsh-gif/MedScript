import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, Receipt, Search, User } from 'lucide-react';
import { db } from '../lib/db';
import { findPatients } from '../lib/find';
import { Modal } from './ui';
import { norm } from '../lib/util';
import type { Invoice, Patient, Prescription } from '../lib/types';

/** One box for the whole app: patient name, mobile or ID, bill number, prescription number. Opens with Ctrl+K or "/". */
export default function GlobalSearch({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [pats, setPats] = useState<Patient[]>([]);
  const [invs, setInvs] = useState<Invoice[]>([]);
  const [rxs, setRxs] = useState<Prescription[]>([]);
  const [cur, setCur] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); (async () => { setPats(await db.patients.toArray()); setInvs(await db.invoices.toArray()); setRxs(await db.prescriptions.filter((r) => r.status === 'final').toArray()); })().catch(() => {}); }, []);

  const res = useMemo(() => {
    const s = q.trim(); if (s.length < 2) return [] as { key: string; icon: 'p' | 'b' | 'r'; title: string; sub: string; to: string; newRx?: string }[];
    const out: { key: string; icon: 'p' | 'b' | 'r'; title: string; sub: string; to: string; newRx?: string }[] = [];
    findPatients(pats, s).slice(0, 6).forEach((p) => out.push({ key: 'p' + p.id, icon: 'p', title: p.name, sub: [p.pid, p.phone].filter(Boolean).join(' · '), to: `/patients/${p.id}`, newRx: `/new?patient=${p.id}` }));
    const n = norm(s);
    const bills = invs.filter((i) => norm(i.invNo).includes(n) || findPatients([{ name: i.patient.name, phone: i.patient.phone, pid: i.patient.pid }], s).length).sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);
    bills.forEach((i) => out.push({ key: 'b' + i.id, icon: 'b', title: `${i.invNo} · ${i.patient.name}`, sub: `Bill · ${i.date}`, to: `/bill/${i.id}` }));
    rxs.filter((r) => norm(r.rxNo || '').includes(n)).slice(0, 4).forEach((r) => out.push({ key: 'r' + r.id, icon: 'r', title: `${r.rxNo} · ${r.patient.name}`, sub: 'Prescription', to: `/rx/${r.id}` }));
    return out;
  }, [q, pats, invs, rxs]);
  useEffect(() => setCur(0), [q]);
  const go = (to: string) => { onClose(); nav(to); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setCur((c) => Math.min(c + 1, res.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCur((c) => Math.max(c - 1, 0)); }
    else if (e.key === 'Enter' && res[cur]) { e.preventDefault(); go(res[cur].to); }
  };
  const Ic = { p: User, b: Receipt, r: FileText } as const;
  return (
    <Modal title="Search" onClose={onClose}>
      <div className="relative"><Search size={18} className="absolute left-3 top-3 text-slate-400" />
        <input ref={ref} className="field pl-10" placeholder="Patient name, mobile, patient ID, bill or Rx number" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} aria-label="Search everything" />
      </div>
      <div className="mt-3 space-y-1.5">
        {res.map((r, i) => { const I = Ic[r.icon]; return (
          <div key={r.key} className={`flex items-center gap-2 rounded-xl border p-2.5 ${i === cur ? 'border-brand bg-brand-50' : 'border-slate-200 bg-white'}`} onMouseEnter={() => setCur(i)}>
            <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => go(r.to)}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-white"><I size={16} /></span>
              <span className="min-w-0"><span className="block truncate text-[15px] font-extrabold">{r.title}</span><span className="block truncate text-xs text-slate-500">{r.sub}</span></span>
            </button>
            {r.newRx && <button type="button" className="shrink-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-brand" onClick={() => go(r.newRx!)}><Plus size={13} className="mr-0.5 inline" />New Rx</button>}
          </div>); })}
        {q.trim().length >= 2 && !res.length && <div className="px-2 py-6 text-center text-sm text-slate-600">Nothing found. Check the spelling, or add the patient from the Patients page.</div>}
        {q.trim().length < 2 && <div className="px-2 py-6 text-center text-sm text-slate-500">Type at least 2 letters. Press Enter to open the first result.</div>}
      </div>
    </Modal>
  );
}
