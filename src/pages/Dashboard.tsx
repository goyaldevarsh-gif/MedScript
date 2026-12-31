import { useEffect, useState } from 'react';
import { NewsTeaser } from '../components/InviteFeedback';
import { dayEnd, inr, statusOf, todayISO, totals } from '../lib/billing';
import Copyright from '../components/Copyright';
import { ageNow, fmtAge } from '../lib/age';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarPlus, UserPlus, Plus, Users, Pill, Layers, Clock, X, FileEdit } from 'lucide-react';
import { db, useMedicineIndex, useSettings } from '../lib/db';
import { Btn, Card, Chip, Empty, useToast } from '../components/ui';
import RxRow from '../components/RxRow';
import { isToday } from '../lib/util';
import { TemplateIcon } from '../components/TemplateIcon';
import Appointments from './Appointments';
import { cqWho } from '../lib/clinicq';
import DriveNudge from '../components/DriveNudge';
import OvInbox from '../components/OvInbox';
import DeskQueue from '../components/DeskQueue';
import SampleRx from '../components/SampleRx';
import Collapse from '../components/Collapse';
import GettingStarted from '../components/GettingStarted';
import FollowUpDue from '../components/FollowUpDue';

export default function Dashboard() {
  const nav = useNavigate();
  const [bookSig, setBookSig] = useState(0);
  const [acct, setAcct] = useState(false);
  useEffect(() => { cqWho().then((w) => setAcct(!!w)).catch(() => setAcct(false)); }, []);
  const [more, setMore] = useState(false);
  const toast = useToast();
  const s = useSettings();
  const rxs = useLiveQuery(() => db.prescriptions.orderBy('updatedAt').reverse().limit(60).toArray(), []) || [];
  const patients = useLiveQuery(() => db.patients.orderBy('updatedAt').reverse().limit(5).toArray(), []) || [];
  const tpls = useLiveQuery(() => db.templates.toArray(), []) || [];
  const invs = useLiveQuery(() => db.invoices.toArray(), []) || [];
  const day = dayEnd(invs, todayISO());
  const pendingSum = invs.filter((i) => ['pending', 'partial'].includes(statusOf(i))).reduce((a, i) => a + totals(i).due, 0);
  const idx = useMedicineIndex();
  const today = rxs.filter((r) => r.status === 'final' && isToday(r.authorizedAt || r.updatedAt));
  const recentMeds = idx ? [...idx.meta.values()].filter((m) => m.lastUsedAt).sort((a, b) => b.lastUsedAt - a.lastUsedAt).slice(0, 10).map((m) => idx.all.find((x) => x.id === m.id)).filter(Boolean) : [];
  const favTpls = tpls.filter((t) => t.favourite);
  const name = s?.doctor.fullName.trim();
  const bookNow = () => { if (acct && s?.appointmentsOn !== false) setBookSig(Date.now()); else nav('/appointments', { state: { book: Date.now() } }); };
  const hr = new Date().getHours();
  const incomplete = s && (!s.doctor.fullName.trim() || !s.doctor.regNo.trim());
  const lastCopy = Math.max(s?.lastBackupAt || 0, s?.driveBackupAt || 0); // a file backup or a Google Drive backup, whichever is newer
  const daysSinceBackup = lastCopy ? Math.floor((Date.now() - lastCopy) / 86400000) : null;
  const finals = rxs.filter((r) => r.status === 'final').length;
  const finalRx = rxs.filter((r) => r.status === 'final');
  const seen = new Set<string>();
  // one unfinished draft per patient (the latest); empty drafts are hidden
  const drafts = rxs.filter((r) => r.status === 'draft' && (r.patient.name.trim() || r.items.length)).filter((r) => { const k = r.patientId || r.patient.name.trim().toLowerCase() || r.id; if (seen.has(k)) return false; seen.add(k); return true; });

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
      <h1 className="text-xl font-extrabold sm:text-2xl">{hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'}{name ? `, ${/^dr/i.test(name) ? name : 'Dr. ' + name.split(' ')[0]}` : ''}</h1>
      <DriveNudge />
      <div><NewsTeaser /></div>
      {s && !s.ovEmail && (
        <Link to="/appointments" className="block rounded-2xl border border-brand/30 bg-brand/5 p-4">
          <div className="text-base font-extrabold">Create your account (1 minute)</div>
          <div className="mt-0.5 text-sm text-slate-600">One email and password. It backs up your data, works on all your devices and turns on appointments.</div>
          <div className="mt-2 text-sm font-extrabold text-brand">Create account</div>
        </Link>
      )}
      <GettingStarted />
      {(finals > 0 && (daysSinceBackup === null || daysSinceBackup > 7)) && (
        <Link to="/settings?tab=backup" className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
          <span>Your data lives only on this device. {daysSinceBackup === null ? 'You have never taken a backup.' : `Last backup was ${daysSinceBackup} days ago.`} If the phone is lost, it is gone.</span>
          <span className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-extrabold text-white">Back up now</span>
        </Link>
      )}
      <div className="space-y-3">
        <button onClick={bookNow} className="flex w-full flex-col items-center justify-center rounded-xl bg-gradient-to-r from-brand to-brand-600 px-4 py-4 text-white shadow-md shadow-brand/20 transition active:scale-[.99]">
          <span className="flex items-center gap-2.5 text-2xl font-extrabold"><CalendarPlus size={26} /> Book Appointment</span>
          <span className="text-sm font-semibold text-white/90">Walk-in or phone booking</span>
        </button>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <button onClick={() => nav('/new', { state: { t: Date.now() } })} className="flex items-center justify-center gap-2 rounded-2xl border border-brand/40 bg-white px-4 py-3 text-[15px] font-bold text-brand transition active:scale-[0.99] hover:bg-brand-50">
            <Plus size={18} /> <span className="sm:hidden">New Rx</span><span className="hidden sm:inline">New Prescription</span>
          </button>
          <button onClick={() => nav('/patients', { state: { add: Date.now() } })} className="flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-[15px] font-bold text-slate-700 transition active:scale-[0.99] hover:bg-slate-50">
            <UserPlus size={18} /> Add Patient
          </button>
          <Link to="/templates" className="hidden items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-[15px] font-bold text-slate-700 transition active:scale-[0.99] hover:bg-slate-50 sm:flex">
            <Layers size={18} /> Print / Templates
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Link to="/patients" className="rounded-2xl border border-slate-200 bg-white p-2.5"><div className="text-xl font-extrabold">{today.length}</div><div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Seen today</div></Link>
        <Link to="/bills" className="rounded-2xl border border-slate-200 bg-white p-2.5"><div className="text-xl font-extrabold">{inr(day.collected)}</div><div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Collected</div></Link>
        <Link to="/bills" className="rounded-2xl border border-slate-200 bg-white p-2.5"><div className="text-xl font-extrabold text-rose-600">{inr(pendingSum)}</div><div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Pending</div></Link>
      </div>
      <div className="empty:hidden">
      <DeskQueue />
      </div>
      <div className="lg:columns-2 lg:gap-4">
        <div className="mb-4 break-inside-avoid rounded-2xl border-2 border-brand/30 bg-brand-50/60 p-4 empty:hidden">
          <Appointments embedded bookSignal={bookSig} />
        </div>
        <div className="mb-4 break-inside-avoid empty:hidden">
      {drafts.length > 0 && (
        <Collapse id="drafts" defaultOpen icon={<FileEdit size={16} />} title="Unfinished" count={drafts.length} tone="amber" preview={drafts.slice(0, 3).map((r) => (r.patient.name || 'Unnamed').split(' ')[0]).join(', ')}
          action={<button type="button" className="text-xs font-bold text-slate-500 whitespace-nowrap underline" onClick={async () => { const all = await db.prescriptions.where('status').equals('draft').toArray(); if (!all.length || !confirm(`Discard all ${all.length} unfinished draft${all.length === 1 ? '' : 's'}? Finalized prescriptions are not touched.`)) return; await db.prescriptions.bulkDelete(all.map((x) => x.id)); toast(`${all.length} draft${all.length === 1 ? '' : 's'} discarded`, { action: { label: 'Undo', onClick: () => { void db.prescriptions.bulkPut(all); } }, ms: 9000 }); }}>Discard all</button>}>
          <div className="grid grid-cols-1 gap-2">{drafts.slice(0, 6).map((r) => (
            <div key={r.id} className="flex items-center gap-1"><div className="min-w-0 flex-1"><RxRow rx={r} /></div>
              <button type="button" aria-label="Discard draft" className="p-2 text-slate-400 hover:text-red-600" onClick={async () => { await db.prescriptions.delete(r.id); toast('Draft discarded', { action: { label: 'Undo', onClick: () => { void db.prescriptions.put(r); } } }); }}><X size={18} /></button></div>))}</div>
        </Collapse>
      )}
        </div>
        <div className="mb-4 break-inside-avoid rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-3 empty:hidden">
      <FollowUpDue />
        </div>
      </div>
      <button type="button" onClick={() => setMore(!more)} className="w-full rounded-xl border border-dashed border-slate-300 py-2.5 text-sm font-bold text-slate-500">{more ? 'Show less' : "More: today's prescriptions, medicines, templates, history"}</button>
      {more && <>
      <OvInbox />
      <Card className="p-4">
        <SectionTitle icon={<Users size={16} />} title="Recent patients" link={{ to: '/patients', label: 'All patients' }} />
        <div className="space-y-2">{patients.slice(0, 3).map((p) => (
          <Link key={p.id} to={`/patients/${p.id}`} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 hover:border-brand">
            <div className="min-w-0"><div className="truncate text-[15px] font-extrabold">{p.name}</div><div className="text-xs text-slate-500">{fmtAge(ageNow(p).age, ageNow(p).ageUnit).toUpperCase()} · {p.sex || '—'} · {p.pid}</div></div>
            <button className="shrink-0 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand" onClick={(e) => { e.preventDefault(); nav(`/new?patient=${p.id}`); }}>New Rx</button>
          </Link>))}
          {!patients.length && <Empty title="No patients yet" text="Patients are saved automatically with their first prescription." action={<Btn size="sm" onClick={() => nav('/patients')}><Plus size={15} /> Add a patient</Btn>} />}</div>
      </Card>
      {today.length > 0 && (
        <Collapse id="today" icon={<Clock size={16} />} title="Today's prescriptions" count={today.length} preview={`${today.filter((r) => !invs.some((i) => i.rxId === r.id && !i.cancelled)).length} not billed`}>
          {today.slice(0, 8).map((r) => { const iv = invs.find((i) => i.rxId === r.id && !i.cancelled); const st = iv ? statusOf(iv) : null; return (
            <div key={r.id} className="flex items-center gap-1"><div className="min-w-0 flex-1"><RxRow rx={r} /></div>
              <button type="button" onClick={() => nav(iv ? `/bill/${iv.id}` : `/bill/new?patient=${r.patientId}&rx=${r.id}`)} className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-extrabold ${st === 'paid' ? 'bg-emerald-100 text-emerald-800' : st ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>{st === 'paid' ? 'Paid' : st ? 'Due' : 'Bill'}</button></div>); })}
        </Collapse>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="p-4">
          <SectionTitle icon={<Pill size={16} />} title="Recently used medicines" />
          <div className="flex flex-wrap gap-2">{recentMeds.map((m) => m && <Chip key={m.id} onClick={() => nav(`/new?med=${encodeURIComponent(m.id)}`)}>{m.brand || m.generic} {m.strength}</Chip>)}
            {!recentMeds.length && <div className="text-sm text-slate-500">Medicines you prescribe will appear here for one-tap reuse.</div>}</div>
        </Card>
        <Card className="p-4">
          <SectionTitle icon={<Layers size={16} />} title="Favourite templates" link={{ to: '/templates', label: 'All templates' }} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{favTpls.map((t) => (
            <button key={t.id} onClick={() => nav(`/new?template=${t.id}`)} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-left hover:border-brand hover:bg-brand-50">
              <TemplateIcon name={t.icon} className="h-8 w-8 rounded-lg bg-brand-50 p-1.5 text-brand" /><span className="text-sm font-bold">{t.name}</span></button>))}
            {!favTpls.length && <div className="text-sm text-slate-500">Star a template to pin it here.</div>}</div>
        </Card>
      </div>
      <Card className="p-4">
        <SectionTitle title="Recent prescriptions" />
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">{finalRx.slice(0, 8).map((r) => <RxRow key={r.id} rx={r} />)}</div>
        {!finalRx.length && <Empty title="No prescriptions yet" text="Tap “New Prescription” to make your first one in under a minute." action={<Btn size="sm" onClick={() => nav('/new')}><Plus size={15} /> New prescription</Btn>} />}
      </Card>
      <div className="flex justify-center"><SampleRx /></div>
      </>}
      <Copyright />
    </div>
  );
}
function SectionTitle({ title, icon, link }: { title: string; icon?: React.ReactNode; link?: { to: string; label: string } }) {
  return <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-slate-500">{icon}{title}</div>{link && <Link to={link.to} className="text-xs font-bold text-brand">{link.label}</Link>}</div>;
}
