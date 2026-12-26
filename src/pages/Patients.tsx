import { ageNow, fmtAge } from '../lib/age';
import { useState } from 'react';
import { findPatients } from '../lib/find';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileUp, Download, MessageCircle, MoreVertical, Plus, Receipt, Repeat, Search, Trash2, Users } from 'lucide-react';
import { db } from '../lib/db';
import { Btn, Empty, useToast } from '../components/ui';
import { duplicateRx } from '../lib/db';
import { openWhatsApp } from '../lib/share';
import DeletePatient from '../components/DeletePatient';
import type { Patient } from '../lib/types';
import PatientForm from '../components/PatientForm';
import PatientExport from '../components/PatientExport';
import PatientImport from '../components/PatientImport';
import { fmtDate, norm } from '../lib/util';
import { todayISO } from '../lib/billing';

export default function Patients() {
  const nav = useNavigate();
  const list = useLiveQuery(() => db.patients.orderBy('updatedAt').reverse().toArray(), []);
  const counts = useLiveQuery(async () => { const m = new Map<string, number>(); (await db.prescriptions.toArray()).forEach((r) => m.set(r.patientId, (m.get(r.patientId) || 0) + 1)); return m; }, []);
  const toast = useToast();
  const last = useLiveQuery(async () => { // newest prescription per patient: for Repeat last Rx and the follow-up tag
    const m = new Map<string, { id: string; at: number; fu: string; hasItems: boolean }>();
    (await db.prescriptions.toArray()).filter((r) => r.items.length).forEach((r) => { const at = r.authorizedAt || r.updatedAt; const o = m.get(r.patientId); if (!o || at > o.at) m.set(r.patientId, { id: r.id, at, fu: r.status === 'final' ? r.followUpDate || '' : '', hasItems: true }); });
    return m;
  }, []);
  const [menu, setMenu] = useState<string | null>(null);
  const todayStr = todayISO();
  async function repeat(pid: string) { const l = last?.get(pid); if (!l) return; const c = await duplicateRx(l.id); toast('Last prescription copied as a new draft. Change what is needed.'); nav(`/rx/${c.id}`); }
  const [q, setQ] = useState('');
  const loc = useLocation(); const [add, setAdd] = useState(!!(loc.state as { add?: boolean } | null)?.add); const [imp, setImp] = useState(false); const [exp, setExp] = useState(false);
  const [del, setDel] = useState<Patient | null>(null);
  const f = q.trim() ? findPatients(list || [], q) : (list || []);
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-2 sm:gap-3"><h1 className="mr-auto text-2xl font-extrabold">Patients</h1><Btn variant="secondary" className="!px-3" aria-label="Import patients" onClick={() => setImp(true)}><FileUp size={17} /><span className="hidden sm:inline"> Import</span></Btn><Btn variant="ghost" title="Export patients to Excel" aria-label="Export patients" onClick={() => setExp(true)}><Download size={17} /></Btn><Btn className="whitespace-nowrap" onClick={() => setAdd(true)}><Plus size={17} /> Add<span className="hidden sm:inline"> patient</span></Btn></div>
      <div className="relative"><Search size={18} className="absolute left-3 top-3 text-slate-400" /><input className="field pl-10" placeholder="Search by name, phone or patient ID" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="space-y-2">
        {f.map((p) => (
          <Link key={p.id} to={`/patients/${p.id}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-brand">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-navy text-sm font-extrabold text-white">{p.name.slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-extrabold">{p.name}</div><div className="truncate text-xs text-slate-500">{p.pid} · {fmtAge(ageNow(p).age, ageNow(p).ageUnit).toUpperCase()} · {p.sex || '—'}{p.phone && ` · ${p.phone}`} · {counts?.get(p.id) || 0} Rx · updated {fmtDate(p.updatedAt)}</div>{(() => { const fu = last?.get(p.id)?.fu; if (!fu) return null; const late = fu < todayStr, now = fu === todayStr; if (!late && !now) return null; return <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-extrabold ${late ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>{now ? 'Follow-up due today' : 'Follow-up overdue'}</span>; })()}</div>
            <Btn size="sm" variant="secondary" onClick={(e) => { e.preventDefault(); nav(`/new?patient=${p.id}`); }}>New Rx</Btn>
            <div className="relative">
              <button type="button" aria-label={`More for ${p.name}`} aria-expanded={menu === p.id} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={(e) => { e.preventDefault(); setMenu(menu === p.id ? null : p.id); }}><MoreVertical size={18} /></button>
              {menu === p.id && (<>
                <div className="fixed inset-0 z-30" onClick={(e) => { e.preventDefault(); setMenu(null); }} />
                <div className="absolute right-0 top-full z-40 mt-1 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                  {last?.get(p.id) && <button type="button" className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-bold hover:bg-slate-50" onClick={(e) => { e.preventDefault(); setMenu(null); repeat(p.id); }}><Repeat size={16} /> Repeat last Rx</button>}
                  <button type="button" className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-bold hover:bg-slate-50" onClick={(e) => { e.preventDefault(); setMenu(null); nav(`/bill/new?patient=${p.id}`); }}><Receipt size={16} /> Create bill</button>
                  {p.phone && <button type="button" className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-bold hover:bg-slate-50" onClick={(e) => { e.preventDefault(); setMenu(null); openWhatsApp(p.phone, ''); }}><MessageCircle size={16} /> WhatsApp</button>}
                </div>
              </>)}
            </div>
            <button type="button" aria-label={`Delete ${p.name}`} className="p-2 text-slate-400 hover:text-red-600" onClick={(e) => { e.preventDefault(); setDel(p); }}><Trash2 size={17} /></button>
          </Link>
        ))}
      </div>
      {list && !f.length && <Empty icon={<Users />} title={q ? 'No matching patient' : 'No patients yet'} text={q ? 'Check the spelling or add a new patient.' : 'Add a patient here, or simply create a prescription: the patient is saved automatically.'} action={<Btn onClick={() => setAdd(true)}><Plus size={16} /> Add patient</Btn>} />}
      {exp && <PatientExport all={list || []} shown={f} searching={!!q.trim()} onClose={() => setExp(false)} />}
      {imp && <PatientImport onClose={() => setImp(false)} />}
      {del && <DeletePatient p={del} onClose={() => setDel(null)} />}
      {add && <PatientForm onClose={() => setAdd(false)} onSaved={(p, tid) => { setAdd(false); nav(tid !== undefined ? `/new?patient=${p.id}${tid ? `&template=${tid}` : ''}` : `/patients/${p.id}`); }} />}
    </div>
  );
}
