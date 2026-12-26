import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, MessageCircle, Plus, RefreshCw, Settings, X } from 'lucide-react';
import { db, updateSettings, useSettings } from '../lib/db';
import AccountForm from '../components/AccountForm';
import RequestsCard from '../components/RequestsCard';
import ClinicSettings from '../components/ClinicSettings';
import { matchPatient } from '../lib/desk';
import { enc } from '../lib/orthovault';
import { statusOf, inr, totals } from '../lib/billing';
import { Btn, Card, Chip, Modal, useToast } from '../components/ui';
import { cx } from '../lib/util';
import { cqCancel, cqClinic, cqDay, cqRequestDone, cqMarkArrived, cqMsg, cqPublishLive, cqSetStatus, cqSignIn, cqStaffBook, cqWatchRange, cqWho } from '../lib/clinicq';
import { fmt12, fmtQ, liveRows, toDeskIn, type CqAppt } from '../lib/clinicqLogic';
import { addDays, apptMessage, countsByDay, dayLabel, hasPhone, parseYmd, slotInfos, stageOf, STAGE_LABEL, waTo, weekStart, ymd, type CqClinic, type Day, type MsgKind, type Stage } from '../lib/cqAppts';
import type { Invoice, Patient, Prescription } from '../lib/types';

const TONE: Record<Stage, string> = { booked: 'bg-sky-100 text-sky-800', arrived: 'bg-amber-100 text-amber-800', seen: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-slate-200 text-slate-600' };
const rxDay = (r: Prescription) => ymd(new Date(r.visitAt || r.authorizedAt || r.createdAt));
const d10 = (p: string) => (p || '').replace(/\D/g, '').slice(-10);

/** One screen for the whole visit: Booked → Arrived → Prescription → Bill → Paid. Bookings from patients (ClinicQ link/QR) and the clinic's own bookings are the same list. */
export default function Appointments({ embedded = false, bookSignal = 0 }: { embedded?: boolean; bookSignal?: number } = {}) {
  const nav = useNavigate(); const toast = useToast(); const loc = useLocation();
  const s = useSettings();
  const [who, setWho] = useState<{ clinicId: string; clinicName: string } | null | undefined>(undefined);
  const [clinic, setClinic] = useState<CqClinic | null>(null);
  const [date, setDate] = useState(ymd(new Date())); const [view, setView] = useState<'day' | 'week'>('day');
  const [appts, setAppts] = useState<CqAppt[]>([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [form, setForm] = useState<{ old?: CqAppt; prefill?: { name: string; age: string; phone: string; reason: string; doctorId?: string; date?: string; time?: string }; reqId?: string } | null>(null); const [sent, setSent] = useState<{ a: CqAppt; kind: MsgKind } | null>(null);
  // the dashboard's Book Appointment button lands here and opens the booking form once the clinic is loaded
  useEffect(() => { if (clinic && (loc.state as any)?.book) { setForm({}); nav('.', { replace: true, state: null }); } }, [clinic, loc.state]); // eslint-disable-line react-hooks/exhaustive-deps
  // embedded on the Dashboard: its big Book Appointment button opens the same booking form
  useEffect(() => { if (embedded && bookSignal && clinic) setForm({}); }, [bookSignal, clinic]); // eslint-disable-line react-hooks/exhaustive-deps
  const wk = weekStart(date); const wkEnd = addDays(wk, 6); const today = ymd(new Date());

  useEffect(() => { cqWho().then((w) => setWho(w)).catch((e) => { setWho(null); setErr(cqMsg(e)); }); }, []);
  useEffect(() => { if (who) cqClinic(who.clinicId).then(setClinic).catch((e) => setErr(cqMsg(e))); }, [who?.clinicId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!who) return; let off: (() => void) | undefined; let dead = false;
    cqWatchRange(who.clinicId, wk, wkEnd, (a) => { if (!dead) { setAppts(a); setErr(''); } }, (e) => !dead && setErr(cqMsg(e))).then((u) => { if (dead) u(); else off = u; }).catch((e) => setErr(cqMsg(e)));
    return () => { dead = true; off?.(); };
  }, [who?.clinicId, wk]); // eslint-disable-line react-hooks/exhaustive-deps

  // what MedScript already knows about these patients: their prescriptions that day and the bills
  const pats = useLiveQuery(() => db.patients.toArray(), [], [] as Patient[]);
  const rxs = useLiveQuery(() => db.prescriptions.filter((r) => rxDay(r) >= wk && rxDay(r) <= wkEnd).toArray(), [wk], [] as Prescription[]);
  const invs = useLiveQuery(() => db.invoices.filter((i) => !i.cancelled && i.date >= wk && i.date <= wkEnd).toArray(), [wk], [] as Invoice[]);

  const rows = useMemo(() => appts.filter((a) => a.date === date).map((a) => {
    const p = matchPatient(pats, { name: a.name, phone: a.phone, age: a.age, sex: '' });
    const mine = p ? rxs.filter((r) => r.patientId === p.id && rxDay(r) === a.date) : [];
    const rx = mine.find((r) => r.status === 'final') || mine[0]; const inv = rx ? invs.find((i) => i.rxId === rx.id) : undefined;
    return { a, p, rx, inv };
  }), [appts, date, pats, rxs, invs]);
  const counts = useMemo(() => countsByDay(appts), [appts]);

  // once the prescription is finished the booking becomes Seen (best effort, once per booking)
  const doneSeen = useRef(new Set<string>());
  useEffect(() => { for (const r of rows) if (r.a.status === 'waiting' && r.rx?.status === 'final' && !doneSeen.current.has(r.a.id)) { doneSeen.current.add(r.a.id); cqSetStatus(r.a, 'seen').catch(() => doneSeen.current.delete(r.a.id)); } }, [rows]);
  // patients' phones read "who is checked in" to see how many are ahead
  const lastLive = useRef('');
  useEffect(() => {
    if (!who) return; const rowsLive = liveRows(appts.filter((a) => a.date === today)); const sig = JSON.stringify(rowsLive);
    if (sig === lastLive.current || !Object.keys(rowsLive).length) return; lastLive.current = sig;
    cqPublishLive(who.clinicId, rowsLive).catch(() => { lastLive.current = ''; });
  }, [appts, who, today]);

  const run = async (key: string, f: () => Promise<unknown>) => { setBusy(key); setErr(''); try { await f(); } catch (e) { setErr(cqMsg(e)); } setBusy(''); };
  const docName = (a: CqAppt) => clinic?.doctors.find((d) => d.id === a.doctorId)?.name || '';
  const wa = (a: CqAppt, kind: MsgKind) => window.open(waTo(a.phone, apptMessage(kind, a, clinic?.name || who?.clinicName || '', docName(a))), '_blank');
  const startRx = (a: CqAppt, p?: Patient) => nav(p ? `/new?patient=${p.id}` : `/new?desk=${enc({ ...toDeskIn(a, null), id: a.id, token: a.token, day: a.date, createdAt: Date.now(), status: 'waiting' })}`, { state: { t: Date.now() } });

  if (embedded && (who === undefined || !who || s?.appointmentsOn === false)) return null;
  if (who === undefined) return <div className="p-6 text-sm text-slate-500">Checking ClinicQ…</div>;
  if (s?.appointmentsOn === false) return <div className="mx-auto max-w-md space-y-3 p-4"><h1 className="text-2xl font-extrabold">Appointments are off</h1><Btn onClick={() => updateSettings((x) => { x.appointmentsOn = true; })}>Turn on</Btn></div>;
  if (!who) return <AccountGate s={s} err={err} onDone={async () => { setWho(await cqWho()); setErr(''); }} onStaff={async (e, pw) => { try { await cqSignIn(e, pw); setWho(await cqWho()); setErr(''); } catch (x) { setErr(cqMsg(x)); } }} />;

  const week = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  return (
    <div className={embedded ? 'space-y-3' : 'mx-auto max-w-3xl space-y-3 p-4 pb-10'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {embedded ? <h2 className="flex items-center gap-2 text-lg font-extrabold"><CalendarDays size={20} /> Appointments</h2> : <h1 className="flex items-center gap-2 text-2xl font-extrabold"><CalendarDays size={24} /> Appointments</h1>}
        <div className="flex gap-2"><Btn variant="secondary" onClick={() => setSettingsOpen(true)}><Settings size={16} /> Clinic settings</Btn>{!embedded && <Btn onClick={() => setForm({})}><Plus size={16} /> New appointment</Btn>}</div>
      </div>
      <div className="text-xs font-semibold text-slate-500">{clinic?.name || who.clinicName || who.clinicId} · bookings from the patient link and from here are one list</div>
      {err && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</div>}
      <RequestsCard clinicId={who.clinicId} clinicName={clinic?.name || who.clinicName} onBook={(r) => setForm({ prefill: { name: r.name, age: r.age, phone: r.phone, reason: r.reason, doctorId: r.doctorId, date: r.date, time: r.time }, reqId: r.id })} />

      <div className="flex items-center gap-1.5">
        <Btn size="sm" variant="secondary" aria-label="Previous" onClick={() => setDate(addDays(date, view === 'week' ? -7 : -1))}><ChevronLeft size={16} /></Btn>
        <Btn size="sm" variant="secondary" onClick={() => setDate(today)}>Today</Btn>
        <Btn size="sm" variant="secondary" aria-label="Next" onClick={() => setDate(addDays(date, view === 'week' ? 7 : 1))}><ChevronRight size={16} /></Btn>
        <input type="date" className="field !w-auto !py-1.5 text-sm" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Pick date" />
        <div className="ml-auto flex gap-1"><Chip active={view === 'day'} onClick={() => setView('day')}>Day</Chip><Chip active={view === 'week'} onClick={() => setView('week')}>Week</Chip></div>
      </div>

      {view === 'week' && (
        <div className="grid grid-cols-7 gap-1.5">
          {week.map((d) => (
            <button key={d} onClick={() => { setDate(d); setView('day'); }} className={cx('rounded-xl border px-1 py-2 text-center', d === date ? 'border-brand bg-brand-50' : 'border-slate-200 bg-white', d === today && 'ring-1 ring-brand/40')}>
              <div className="text-[11px] font-bold uppercase text-slate-500">{parseYmd(d).toLocaleDateString('en-IN', { weekday: 'short' })}</div>
              <div className="text-lg font-extrabold">{parseYmd(d).getDate()}</div>
              <div className={cx('text-[11px] font-bold', counts[d] ? 'text-brand' : 'text-slate-300')}>{counts[d] ? `${counts[d]} appt` : '–'}</div>
            </button>
          ))}
        </div>
      )}

      <div className="text-sm font-extrabold text-slate-700">{dayLabel(date)}{date === today ? ' · Today' : ''} · {rows.filter((r) => r.a.status !== 'cancelled').length} appointments</div>
      {!rows.length && <Card className="p-6 text-center text-sm text-slate-500">No appointments this day.<div className="mt-3"><Btn size="sm" onClick={() => setForm({})}><CalendarPlus size={15} /> Book one</Btn></div></Card>}
      {rows.map(({ a, p, rx, inv }) => {
        const st = stageOf(a); const ist = inv ? statusOf(inv) : null; const due = inv ? totals(inv).due : 0; const b = busy === a.id;
        return (
          <Card key={a.id} className={cx(embedded ? 'space-y-1 !p-2' : 'space-y-2 p-3', st === 'cancelled' && 'opacity-60')}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className={cx('truncate font-extrabold', embedded ? 'text-sm' : 'text-base')}>{a.name} <span className="text-sm font-semibold text-slate-500">{a.age ? `· ${a.age}` : ''}</span></div>
                <div className="text-xs font-semibold text-slate-500">{fmt12(a.time)} · {fmtQ(a.token)} · {a.type}{a.walkIn ? ' · walk-in' : ''}{a.phone ? ` · ${a.phone}` : ''}{a.reason ? ` · ${a.reason}` : ''}</div>
              </div>
              <span className={cx('shrink-0 rounded-full px-2.5 text-xs font-extrabold', embedded ? 'py-0.5' : 'py-1', TONE[st])}>{STAGE_LABEL[st]}</span>
            </div>
            {st !== 'cancelled' && (
              <div className={cx('flex flex-wrap items-center', embedded ? 'gap-1.5 [&_button]:!py-1 [&_button]:!text-xs' : 'gap-2')}>
                {/* the one next step */}
                {!a.arrivedAt && st === 'booked' && <Btn size="sm" disabled={b} onClick={() => run(a.id, () => cqMarkArrived(a))}>Arrived</Btn>}
                {st !== 'booked' && !rx && <Btn size="sm" onClick={() => startRx(a, p)}>Start prescription</Btn>}
                {rx && rx.status !== 'final' && <Btn size="sm" onClick={() => nav(`/rx/${rx.id}`)}>Continue prescription</Btn>}
                {rx?.status === 'final' && !inv && <Btn size="sm" onClick={() => nav(`/bill/new?patient=${rx.patientId}&rx=${rx.id}`)}>Create bill</Btn>}
                {inv && <Btn size="sm" variant={ist === 'paid' ? 'secondary' : 'primary'} onClick={() => nav(`/bill/${inv.id}`)}>{ist === 'paid' ? 'Paid ✓' : `Due ${inr(due)}`}</Btn>}
                {st === 'booked' && <Btn size="sm" variant="ghost" onClick={() => startRx(a, p)}>Skip to prescription</Btn>}
                <span className="ml-auto flex gap-1">
                  {hasPhone(a.phone) && <Btn size="sm" variant="ghost" aria-label="WhatsApp reminder" title="WhatsApp reminder" onClick={() => wa(a, 'remind')}><MessageCircle size={15} /></Btn>}
                  {st === 'booked' && !a.walkIn && <Btn size="sm" variant="ghost" onClick={() => setForm({ old: a })}><RefreshCw size={14} /> Move</Btn>}
                  {st === 'booked' && <Btn size="sm" variant="ghost" className="text-red-600" disabled={b} onClick={() => { if (confirm(`Cancel ${a.name}'s appointment?`)) run(a.id, async () => { await cqCancel(a); setSent({ a, kind: 'cancel' }); }); }}><X size={14} /> Cancel</Btn>}
                </span>
              </div>
            )}
          </Card>
        );
      })}

      {settingsOpen && <ClinicSettings clinicId={who.clinicId} onClose={() => setSettingsOpen(false)} onSaved={() => { cqClinic(who.clinicId).then(setClinic).catch(() => {}); toast('Clinic saved'); }} />}
      {form && clinic && <ApptForm clinic={clinic} pats={pats} old={form.old} prefill={form.prefill} date={form.old ? form.old.date : date} onClose={() => setForm(null)}
        onBooked={(a, moved) => { if (form.reqId) cqRequestDone(clinic.id, form.reqId, 'done').catch(() => {}); setForm(null); setDate(a.date); setSent({ a, kind: moved ? 'resched' : 'confirm' }); toast(moved ? 'Moved' : 'Booked'); }} />}
      {sent && (
        <Modal title={sent.kind === 'cancel' ? 'Cancelled' : sent.kind === 'resched' ? 'Moved' : 'Booked'} onClose={() => setSent(null)}>
          <div className="space-y-3 text-sm"><div className="font-bold">{sent.a.name} · {dayLabel(sent.a.date)}, {fmt12(sent.a.time)} · {fmtQ(sent.a.token)}</div>
            {hasPhone(sent.a.phone) ? <Btn onClick={() => { wa(sent.a, sent.kind); setSent(null); }}><MessageCircle size={16} /> Tell the patient on WhatsApp</Btn> : <div className="text-slate-500">No mobile number, so no message.</div>}
            <div><Btn variant="ghost" size="sm" onClick={() => setSent(null)}>Done</Btn></div></div>
        </Modal>
      )}
    </div>
  );
}

function AccountGate({ s, onDone, onStaff, err }: { s: import('../lib/types').AppSettings | undefined; onDone: () => void; onStaff: (e: string, p: string) => void; err: string }) {
  const [old, setOld] = useState(false);
  if (!s) return null;
  return (
    <div className="mx-auto max-w-md space-y-3 p-4">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><CalendarDays size={24} /> Appointments</h1>
      <Card className="space-y-2 p-4">
        <div className="text-sm font-bold text-slate-700">Sign in once. Patients book from your link and bookings appear here.</div>
        <AccountForm s={s} onDone={onDone} />
      </Card>
      {old ? <SignIn err={err} onDone={onStaff} /> : <button className="text-xs font-semibold text-slate-500 underline" onClick={() => setOld(true)}>I only have a clinic staff login</button>}
      {!old && err && <div className="text-sm font-semibold text-red-700">{err}</div>}
    </div>
  );
}

function SignIn({ err, onDone }: { err: string; onDone: (e: string, p: string) => void }) {
  const [e, setE] = useState(''); const [p, setP] = useState('');
  return (
    <div className="mx-auto max-w-md space-y-3 p-4">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><CalendarDays size={24} /> Appointments</h1>
      <Card className="space-y-2 p-4">
        <div className="text-sm text-slate-600">Sign in once with this clinic's ClinicQ staff account. Bookings from the patient link then show here.</div>
        <input className="field" type="email" placeholder="Staff email" value={e} onChange={(x) => setE(x.target.value)} aria-label="Staff email" />
        <input className="field" type="password" placeholder="Password" value={p} onChange={(x) => setP(x.target.value)} aria-label="Password" />
        {err && <div className="text-sm font-semibold text-red-700">{err}</div>}
        <Btn disabled={!e.trim() || !p} onClick={() => onDone(e, p)}>Sign in</Btn>
      </Card>
    </div>
  );
}

function ApptForm({ clinic, pats, old, prefill, date: d0, onClose, onBooked }: { clinic: CqClinic; pats: Patient[]; old?: CqAppt; prefill?: { name: string; age: string; phone: string; reason: string; doctorId?: string; date?: string; time?: string }; date: string; onClose: () => void; onBooked: (a: CqAppt, moved: boolean) => void }) {
  const [docId, setDocId] = useState(old?.doctorId || (prefill?.doctorId && clinic.doctors.some((d) => d.id === prefill.doctorId) ? prefill.doctorId : '') || clinic.doctors[0]?.id || ''); const doc = clinic.doctors.find((d) => d.id === docId);
  const [q, setQ] = useState(''); const [name, setName] = useState(old?.name || prefill?.name || ''); const [phone, setPhone] = useState(old?.phone || prefill?.phone || ''); const [age, setAge] = useState(old?.age || prefill?.age || '');
  const [reason, setReason] = useState(old?.reason || prefill?.reason || ''); const [type, setType] = useState(old?.type || 'OPD');
  const [date, setDate] = useState((prefill?.date && prefill.date >= ymd(new Date()) ? prefill.date : '') || (d0 < ymd(new Date()) ? ymd(new Date()) : d0)); const [time, setTime] = useState(''); const wantTime = useRef(prefill?.time || ''); const [day, setDay] = useState<Day | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const sug = useMemo(() => { const t = q.trim().toLowerCase(); return t.length < 2 ? [] : pats.filter((p) => p.name.toLowerCase().includes(t) || d10(p.phone).includes(t.replace(/\D/g, '') || '§')).slice(0, 5); }, [q, pats]);
  useEffect(() => { setTime(wantTime.current); wantTime.current = ''; setDay(null); if (doc) cqDay(clinic.id, doc.id, date).then(setDay).catch(() => setDay(null)); }, [docId, date]); // eslint-disable-line react-hooks/exhaustive-deps
  const slots = doc ? slotInfos(doc.schedule, date, day, new Date(), old ? { date: old.date, time: old.time } : undefined) : [];
  const ok = name.trim() && hasPhone(phone) && time && doc;
  async function save() {
    if (!doc || !ok) return; setBusy(true); setErr('');
    try { const a = await cqStaffBook(clinic.id, doc.schedule.perSlot, { doctorId: doc.id, date, time, type, name: name.trim(), age: age.trim(), phone: d10(phone), ...(reason.trim() ? { reason: reason.trim() } : {}) }, old); onBooked(a, !!old); }
    catch (e) { setErr(cqMsg(e)); setBusy(false); }
  }
  return (
    <Modal title={old ? 'Move appointment' : 'New appointment'} onClose={onClose} footer={<div className="flex items-center gap-2">{err && <span className="flex-1 text-xs font-bold text-red-700">{err}</span>}<Btn variant="ghost" onClick={onClose}>Close</Btn><Btn disabled={!ok || busy} onClick={save}>{busy ? 'Saving…' : old ? 'Move' : 'Book'}</Btn></div>}>
      <div className="space-y-3">
        {!old && <div className="relative"><input className="field" placeholder="Find saved patient (name or mobile)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find patient" />
          {sug.length > 0 && <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">{sug.map((p) => <button key={p.id} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => { setName(p.name); setPhone(d10(p.phone)); setAge(p.age); setQ(''); }}><b>{p.name}</b> <span className="text-slate-500">{p.age}{p.ageUnit === 'M' ? 'm' : 'y'} · {p.phone}</span></button>)}</div>}</div>}
        <div className="grid grid-cols-2 gap-2">
          <input className="field col-span-2" placeholder="Patient name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Patient name" />
          <input className="field" inputMode="tel" placeholder="Mobile (10 digits)" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Mobile" />
          <input className="field" inputMode="numeric" placeholder="Age" value={age} onChange={(e) => setAge(e.target.value)} aria-label="Age" />
          <input className="field col-span-2" placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" />
        </div>
        {clinic.doctors.length > 1 && <select className="field" value={docId} onChange={(e) => setDocId(e.target.value)} aria-label="Doctor">{clinic.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}
        {doc?.schedule.dressing && <div className="flex gap-1.5"><Chip active={type === 'OPD'} onClick={() => setType('OPD')}>OPD</Chip><Chip active={type === 'Dressing'} onClick={() => setType('Dressing')}>Dressing</Chip></div>}
        <div className="flex flex-wrap items-center gap-1.5">
          {[0, 1, 2, 3].map((n) => { const d = addDays(ymd(new Date()), n); return <Chip key={d} active={date === d} onClick={() => setDate(d)}>{n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : dayLabel(d)}</Chip>; })}
          <input type="date" className="field !w-auto !py-1.5 text-sm" min={ymd(new Date())} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
        </div>
        {!slots.length ? <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">Clinic is closed or has no slots this day.</div> : (
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">{slots.map((s) => (
            <button key={s.time} disabled={s.past || s.left === 0} onClick={() => setTime(s.time)} className={cx('rounded-lg border px-1 py-2 text-xs font-bold', time === s.time ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white', (s.past || s.left === 0) && 'cursor-not-allowed opacity-40')}>
              {fmt12(s.time)}<div className="text-[10px] font-semibold opacity-70">{s.left === 0 ? 'full' : `${s.left} left`}</div></button>))}</div>)}
      </div>
    </Modal>
  );
}
