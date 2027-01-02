import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, MessageCircle, Plus, Search } from 'lucide-react';
import { db, useSettings } from '../lib/db';
import { Badge, Btn, Card, Empty, Modal } from '../components/ui';
import { catLabel, dayEnd, dueMessage, inr, statusOf, todayISO, totals } from '../lib/billing';
import { hasWaNumber, openWhatsApp } from '../lib/share';
import { validUpi } from '../lib/upi';
import { addDays, cx, toISODate } from '../lib/util';

const TONE = { paid: 'green', partial: 'amber', pending: 'red', cancelled: 'slate', 'refund due': 'blue' } as const;
const shift = (d: string, n: number) => toISODate(addDays(new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)), n));

export default function Bills() {
  const nav = useNavigate();
  const st0 = useSettings(); const upi = validUpi(st0?.upiId || '') ? (st0?.upiId || '').trim() : '';
  const [date, setDate] = useState(todayISO());
  const [pendingOnly, setPendingOnly] = useState(false);
  const [pick, setPick] = useState(false);
  const [q, setQ] = useState('');
  const all = useLiveQuery(() => db.invoices.orderBy('date').reverse().toArray(), []) || [];
  const day = useMemo(() => dayEnd(all, date), [all, date]);
  const pending = all.filter((i) => ['pending', 'partial'].includes(statusOf(i)));
  const pendingSum = pending.reduce((a, i) => a + totals(i).due, 0);
  const term = q.trim().toLowerCase();
  const found = term ? all.filter((i) => [i.patient.name, i.patient.phone, i.patient.pid, i.invNo].some((v) => (v || '').toLowerCase().includes(term))) : null;
  const list = (found ?? (pendingOnly ? pending : all.filter((i) => i.date === date))).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4 pb-10">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Billing</h1><Btn onClick={() => setPick(true)}><Plus size={16} /> New bill</Btn></div>
      <div className="flex items-center gap-2">
        <button aria-label="Previous day" className="h-9 w-9 rounded-lg border border-slate-200 bg-white" onClick={() => setDate(shift(date, -1))}><ChevronLeft size={16} className="mx-auto" /></button>
        <input type="date" className="field !w-44" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button aria-label="Next day" className="h-9 w-9 rounded-lg border border-slate-200 bg-white" onClick={() => setDate(shift(date, 1))}><ChevronRight size={16} className="mx-auto" /></button>
        <button className="text-xs font-bold text-brand" onClick={() => setDate(todayISO())}>Today</button>
      </div>
      <div className="relative"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input className="field !pl-9" placeholder="Search all bills: name, mobile, patient ID or bill no." value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Collected" value={inr(day.collected)} sub={Object.entries(day.byMode).map(([m, v]) => `${m} ${inr(v)}`).join(' · ')} />
        <Stat label="Billed" value={inr(day.billed)} sub={Object.entries(day.byCat).map(([k, v]) => `${catLabel(k as any)} ${inr(v as number)}`).join(' · ')} />
        <button type="button" onClick={() => setPendingOnly(!pendingOnly)} className={cx('rounded-2xl border p-3 text-left', pendingOnly ? 'border-brand bg-brand-50' : 'border-slate-200 bg-white')}>
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">Pending (all)</div><div className="text-lg font-extrabold text-rose-600">{inr(pendingSum)}</div><div className="text-[11px] text-slate-500">{pending.length} bill{pending.length === 1 ? '' : 's'} · tap to {pendingOnly ? 'show day' : 'view'}</div>
        </button>
      </div>
      <div className="space-y-2">
        {list.map((i) => { const st = statusOf(i); const t = totals(i); return (
          <Link key={i.id} to={`/bill/${i.id}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 hover:border-brand">
            <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-extrabold">{i.patient.name}</div><div className="text-xs text-slate-500">{i.invNo}{pendingOnly || found ? ` · ${i.date}` : ''} · {i.lines.filter((l) => l.name.trim()).map((l) => l.name).join(', ').slice(0, 60)}</div></div>
            <div className="text-right"><div className="font-extrabold">{inr(t.total)}</div><Badge tone={TONE[st]}>{st === 'partial' || st === 'pending' ? `${st}: ${inr(t.due)}` : st}</Badge></div>
            {(st === 'pending' || st === 'partial') && hasWaNumber(i.patient.phone) && <button type="button" aria-label="WhatsApp reminder" className="rounded-lg bg-teal-600 p-2 text-white" onClick={(e) => { e.preventDefault(); openWhatsApp(i.patient.phone, dueMessage(i.patient.name, t.due, i.invNo, i.date, upi)); }}><MessageCircle size={15} /></button>}
          </Link>); })}
        {!list.length && <Empty title={found ? 'No bill matches' : pendingOnly ? 'Nothing pending' : 'No bills on this day'} text="Tap New bill, or use Bill on a patient's visit." />}
      </div>
      {pick && <PatientPick onClose={() => setPick(false)} onPick={(id) => nav(`/bill/new?patient=${id}&date=${date}`)} />}
    </div>
  );
}
function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <Card className="p-3"><div className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">{label}</div><div className="text-lg font-extrabold">{value}</div>{sub && <div className="text-[11px] leading-snug text-slate-500">{sub}</div>}</Card>;
}
function PatientPick({ onClose, onPick }: { onClose: () => void; onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const ps = useLiveQuery(() => db.patients.orderBy('updatedAt').reverse().toArray(), []) || [];
  const f = ps.filter((p) => { const t = q.trim().toLowerCase(); return !t || p.name.toLowerCase().includes(t) || p.phone.includes(t) || p.pid.toLowerCase().includes(t); }).slice(0, 8);
  return (
    <Modal title="Bill for which patient?" onClose={onClose}>
      <div className="space-y-2">
        <div className="relative"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input autoFocus className="field !pl-9" placeholder="Name, mobile or patient ID" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {f.map((p) => <button key={p.id} type="button" onClick={() => onPick(p.id)} className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left"><span className="font-extrabold">{p.name}</span><span className="text-xs text-slate-500">{p.phone} · {p.pid}</span></button>)}
        {!f.length && <div className="text-sm text-slate-500">No such patient. Add the patient first (New Prescription), then bill.</div>}
      </div>
    </Modal>
  );
}
