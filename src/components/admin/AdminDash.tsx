import { Fragment, useMemo, useState } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import type { Licence } from '../../lib/clinicq';
import { FOREVER } from '../../lib/licence';
import { activeIn, change, docState, trend, type DocState, type Usage } from '../../lib/usage';
import { Badge, Btn, Card, Field } from '../ui';
import { Funnel, HBars, Spark, TrendChart } from './Charts';
import { toISODate } from '../../lib/util';
import { refCode } from '../../lib/referral';

const DAY = 86400000;
export type Kind = 'free' | 'year' | 'month' | 'week';
const TONE: Record<DocState | 'unopened', 'green' | 'blue' | 'amber' | 'slate' | 'red'> = { paying: 'green', free: 'blue', granted: 'blue', trial: 'amber', expired: 'red', unopened: 'slate' };
const LABEL: Record<DocState | 'unopened', string> = { paying: 'Paying', free: 'Free', granted: 'Granted', trial: 'Trial', expired: 'Expired', unopened: 'Not opened yet' };
const fmtDate = (t: number) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }) : '-');
const ago = (t: number) => { const d = Math.floor((Date.now() - t) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + 'd ago'; };
const until = (n: number) => (n >= FOREVER ? 'forever' : fmtDate(n));

interface Person { email: string; u?: Usage; lic?: Licence; state: DocState | 'unopened' }
type SortKey = 'email' | 'created' | 'lastSeen' | 'final' | 'rx7' | 'patients' | 'bills';
const FILTERS = [['all', 'All'], ['active', 'Active 7d'], ['quiet', 'Quiet 7d+'], ['trial', 'Trial'], ['paying', 'Paying'], ['free', 'Free or granted'], ['expired', 'Expired']] as const;

function Kpi({ l, v, sub, delta, spark, color }: { l: string; v: number | string; sub?: string; delta?: number | null; spark?: number[]; color: string }) {
  return (
    <Card className="p-3.5">
      <div className="text-xs font-bold text-slate-500">{l}</div>
      <div className="mt-0.5 flex items-baseline gap-2"><div className="text-[28px] font-extrabold leading-none tracking-tight text-navy">{v}</div>
        {delta !== undefined && delta !== null && <span className={'text-xs font-extrabold ' + (delta >= 0 ? 'text-emerald-600' : 'text-rose-600')}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}%</span>}</div>
      {sub && <div className="mt-1 text-[11px] font-medium text-slate-500">{sub}</div>}
      {spark && <div className="mt-1.5"><Spark data={spark} color={color} /></div>}
    </Card>
  );
}
const Panel = ({ title, sub, children, className }: { title: string; sub?: string; children: React.ReactNode; className?: string }) => (
  <Card className={'p-4 ' + (className || '')}><div className="mb-3"><div className="text-[15px] font-extrabold text-navy">{title}</div>{sub && <div className="text-xs font-medium text-slate-500">{sub}</div>}</div>{children}</Card>
);

export default function AdminDash({ usage, usageErr, lics, onGrant, onRemove, onRefresh, msg, err }: {
  usage: Usage[] | null; usageErr: string; lics: Licence[]; onGrant: (email: string, kind: Kind) => Promise<void>; onRemove: (email: string) => Promise<void>; onRefresh: () => void; msg: string; err: string;
}) {
  const [range, setRange] = useState(30);
  const [q, setQ] = useState(''); const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'lastSeen', dir: -1 });
  const [open, setOpen] = useState<string | null>(null);
  const [email, setEmail] = useState(''); const [kind, setKind] = useState<Kind>('free'); const [busy, setBusy] = useState(false);
  const now = Date.now();
  const rows = usage || [];
  // invite codes are made from the sign-in email, so the owner can tell who brought whom
  const byCode = useMemo(() => new Map(rows.map((u) => [refCode(u.email), u.email])), [rows]);
  const licBy = useMemo(() => new Map(lics.map((l) => [l.email.toLowerCase(), l])), [lics]);
  const people: Person[] = useMemo(() => {
    const p: Person[] = rows.map((u) => { const lic = licBy.get(u.email); return { email: u.email, u, lic, state: docState(u, lic, now) }; });
    const seen = new Set(rows.map((u) => u.email));
    for (const l of lics) if (!seen.has(l.email.toLowerCase())) p.push({ email: l.email.toLowerCase(), lic: l, state: 'unopened' });
    return p;
  }, [rows, lics, licBy, now]);
  const pts = useMemo(() => trend(rows, 60, now), [rows, now]);
  const view = pts.slice(-range);
  const rxC = change(pts, 'rx', Math.min(range, 30)), billC = change(pts, 'bills', Math.min(range, 30)), sgC = change(pts, 'signups', Math.min(range, 30)), act7 = activeIn(rows, 7, false, now), act7prev = activeIn(rows, 7, true, now), actPct = act7prev === 0 ? null : Math.round(((act7 - act7prev) / act7prev) * 100);
  const short = range <= 30;
  const finals = rows.map((u) => u.final);
  const f = {
    signed: rows.length, opened: rows.filter((u) => u.rx + u.patients > 0).length, tried: finals.filter((n) => n >= 1).length, hooked: finals.filter((n) => n >= 5).length,
    paying: people.filter((p) => p.state === 'paying').length,
  };
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const ok = (p: Person) => filter === 'all' || (filter === 'active' && !!p.u && now - p.u.lastSeen < 7 * DAY) || (filter === 'quiet' && !!p.u && now - p.u.lastSeen >= 7 * DAY)
      || (filter === 'trial' && p.state === 'trial') || (filter === 'paying' && p.state === 'paying') || (filter === 'free' && (p.state === 'free' || p.state === 'granted')) || (filter === 'expired' && p.state === 'expired');
    const val = (p: Person): number | string => sort.k === 'email' ? p.email : (p.u?.[sort.k] ?? -1);
    return people.filter((p) => ok(p) && (!t || p.email.includes(t))).sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
  }, [people, q, filter, sort, now]);
  const th = (k: SortKey, label: string, right?: boolean) => <th className={'cursor-pointer select-none whitespace-nowrap p-2.5 ' + (right ? 'text-right' : '')} onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : -1 }))}>{label}{sort.k === k ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}</th>;
  const top = [...rows].sort((a, b) => b.final - a.final).filter((u) => u.final > 0).slice(0, 8).map((u) => ({ label: u.email, n: u.final }));

  function csv() {
    const head = ['Email', 'Status', 'Joined', 'Last seen', 'Finished Rx', 'Rx last 7d', 'Rx last 30d', 'Patients', 'Bills', 'Bills last 30d', 'Plan', 'Plan until'];
    const lines = people.map((p) => [p.email, LABEL[p.state], p.u ? toISODate(new Date(p.u.created)) : '', p.u ? toISODate(new Date(p.u.lastSeen)) : '', p.u?.final ?? '', p.u?.rx7 ?? '', p.u?.rx30 ?? '', p.u?.patients ?? '', p.u?.bills ?? '', p.u?.bills30 ?? '', p.lic?.plan ?? '', p.lic ? until(p.lic.until) : ''].join(','));
    const url = URL.createObjectURL(new Blob(['﻿' + [head.join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'medscript-doctors.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  async function grant(e: string, k: Kind) { setBusy(true); try { await onGrant(e, k); } finally { setBusy(false); } }

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-[26px] font-extrabold tracking-tight text-navy">MedScript dashboard</h1><div className="text-xs font-medium text-slate-500">Counts only. No patient data is ever sent here.</div></div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-0.5">{[7, 30, 60].map((d) => <button key={d} onClick={() => setRange(d)} className={'rounded-lg px-3 py-1.5 text-sm font-bold transition ' + (range === d ? 'bg-navy text-white' : 'text-slate-600 hover:bg-slate-100')}>{d} days</button>)}</div>
          <Btn variant="secondary" size="sm" onClick={onRefresh}><RefreshCw size={15} /> Refresh</Btn>
          <Btn variant="secondary" size="sm" onClick={csv}><Download size={15} /> CSV</Btn>
        </div>
      </div>

      {usageErr && <Card className="border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">{usageErr}</Card>}
      {!usage && !usageErr && <div className="text-sm text-slate-500">Loading…</div>}

      {usage && <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi l="Doctors" v={f.signed} sub={`${people.filter((p) => p.state === 'trial').length} on trial`} spark={pts.map((p) => p.doctors)} color="#10243A" />
          <Kpi l="Active, last 7 days" v={act7} sub={f.signed ? `${Math.round((act7 / f.signed) * 100)}% of doctors` : ''} delta={actPct} spark={pts.slice(-30).map((p) => p.active)} color="#2563EB" />
          <Kpi l={`Prescriptions, ${range}d`} v={view.reduce((a, p) => a + p.rx, 0)} sub={`${rows.reduce((a, u) => a + u.final, 0)} all time`} delta={short ? rxC.pct : null} spark={view.map((p) => p.rx)} color="#0D9488" />
          <Kpi l={`Bills, ${range}d`} v={view.reduce((a, p) => a + p.bills, 0)} sub={`${rows.reduce((a, u) => a + u.bills, 0)} all time`} delta={short ? billC.pct : null} spark={view.map((p) => p.bills)} color="#2563EB" />
          <Kpi l={`New doctors, ${range}d`} v={view.reduce((a, p) => a + p.signups, 0)} delta={short ? sgC.pct : null} spark={view.map((p) => p.signups)} color="#10243A" />
          <Kpi l="Paying" v={f.paying} sub={`${people.filter((p) => p.state === 'free' || p.state === 'granted').length} free or granted`} color="#16a34a" />
          <Kpi l="Made 5+ prescriptions" v={f.hooked} sub={f.signed ? `${Math.round((f.hooked / f.signed) * 100)}% of doctors` : ''} color="#0D9488" />
          <Kpi l="Patients added" v={rows.reduce((a, u) => a + u.patients, 0)} sub="across all doctors" color="#10243A" />
        </div>

        <div className="grid gap-3 lg:grid-cols-3">
          <Panel title="Prescriptions and bills per day" sub={`Last ${range} days, all doctors. Hover for the day.`} className="lg:col-span-2">
            <TrendChart labels={view.map((p) => p.date)} series={[{ name: 'Prescriptions', color: '#0D9488', data: view.map((p) => p.rx), kind: 'bar' }, { name: 'Bills', color: '#2563EB', data: view.map((p) => p.bills), kind: 'line' }]} />
          </Panel>
          <Panel title="Do they come back?" sub="Doctors who finished 1, then 5 prescriptions">
            <Funnel steps={[{ label: 'Signed up', n: f.signed, color: '#10243A' }, { label: 'Added patients or prescriptions', n: f.opened, color: '#2563EB' }, { label: 'Finished 1 prescription', n: f.tried, color: '#0D9488' }, { label: 'Finished 5 or more', n: f.hooked, color: '#16a34a' }, { label: 'Paying', n: f.paying, color: '#f59e0b' }]} />
          </Panel>
          <Panel title="Active doctors per day" sub="Doctors who opened the app that day"><TrendChart height={200} labels={view.map((p) => p.date)} series={[{ name: 'Active doctors', color: '#2563EB', data: view.map((p) => p.active) }]} /></Panel>
          <Panel title="Doctors over time" sub="Total signed up"><TrendChart height={200} labels={view.map((p) => p.date)} series={[{ name: 'Doctors', color: '#10243A', data: view.map((p) => p.doctors) }]} /></Panel>
          <Panel title="Most active doctors" sub="Finished prescriptions, all time">{top.length ? <HBars rows={top} color="#0D9488" /> : <div className="text-sm text-slate-500">Nothing yet.</div>}</Panel>
        </div>
      </>}

      <Card className="space-y-3 p-4">
        <div><div className="text-[15px] font-extrabold text-navy">Give access to a doctor</div><div className="text-xs font-medium text-slate-500">Use the email they sign in with. Free forever, or a plan for a period.</div></div>
        <div className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
          <Field label="Doctor's email"><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="doctor@gmail.com" /></Field>
          <Field label="Access"><select className="field" value={kind} onChange={(e) => setKind(e.target.value as Kind)}><option value="free">Free forever</option><option value="year">1 year from today</option><option value="month">1 month from today</option><option value="week">7 more days</option></select></Field>
          <Btn disabled={!email.includes('@') || busy} onClick={async () => { await grant(email, kind); setEmail(''); }}>Save access</Btn>
        </div>
        {err && <div className="text-sm font-bold text-red-700">{err}</div>}{msg && <div className="text-sm font-bold text-emerald-700">{msg}</div>}
      </Card>

      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
          <div className="relative min-w-[12rem] flex-1"><Search size={15} className="absolute left-3 top-3 text-slate-400" /><input className="field !pl-9" placeholder="Search doctors by email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="flex flex-wrap gap-1.5">{FILTERS.map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={'rounded-full border px-3 py-1.5 text-xs font-bold transition ' + (filter === k ? 'border-navy bg-navy text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400')}>{l}</button>)}</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-extrabold uppercase tracking-wide text-slate-500"><tr>{th('email', 'Doctor')}<th className="p-2.5">Status</th>{th('created', 'Joined')}{th('lastSeen', 'Last seen')}{th('final', 'Rx', true)}{th('rx7', '7d', true)}{th('patients', 'Patients', true)}{th('bills', 'Bills', true)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((p) => (
                <Fragment key={p.email}>
                  <tr className={'cursor-pointer transition hover:bg-brand-50 ' + (open === p.email ? 'bg-brand-50' : '')} onClick={() => setOpen(open === p.email ? null : p.email)}>
                    <td className="max-w-[14rem] truncate p-2.5 font-bold text-navy">{p.email}</td>
                    <td className="p-2.5"><Badge tone={TONE[p.state]}>{LABEL[p.state]}</Badge></td>
                    <td className="whitespace-nowrap p-2.5 text-slate-600">{p.u ? fmtDate(p.u.created) : '-'}</td>
                    <td className="whitespace-nowrap p-2.5 text-slate-600">{p.u ? ago(p.u.lastSeen) : '-'}</td>
                    <td className="p-2.5 text-right font-extrabold">{p.u?.final ?? '-'}</td><td className="p-2.5 text-right">{p.u?.rx7 ?? '-'}</td><td className="p-2.5 text-right">{p.u?.patients ?? '-'}</td><td className="p-2.5 text-right">{p.u?.bills ?? '-'}</td>
                  </tr>
                  {open === p.email && (
                    <tr className="bg-slate-50"><td colSpan={8} className="p-4">
                      <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
                        <div>{p.u ? <TrendChart height={150} labels={trend([p.u], 30, now).map((x) => x.date)} series={[{ name: 'Prescriptions', color: '#0D9488', data: trend([p.u], 30, now).map((x) => x.rx), kind: 'bar' }, { name: 'Bills', color: '#2563EB', data: trend([p.u], 30, now).map((x) => x.bills), kind: 'line' }]} /> : <div className="text-sm text-slate-500">This doctor has not opened the app yet.</div>}</div>
                        <div className="space-y-2 text-sm">
                          <div className="font-bold text-navy">{p.lic ? `${p.lic.plan} plan, until ${until(p.lic.until)}` : 'No plan yet'}</div>
                          {p.u?.ref && <div className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800">Invited by {byCode.get(p.u.ref) || `unknown (${p.u.ref})`}. Give them +1 month.</div>}
                          {rows.filter((u) => u.ref === refCode(p.email)).length > 0 && <div className="text-xs font-semibold text-slate-600">Invited: {rows.filter((u) => u.ref === refCode(p.email)).map((u) => u.email).join(', ')}</div>}
                          <div className="flex flex-wrap gap-1.5">
                            <Btn size="sm" disabled={busy} onClick={() => grant(p.email, 'free')}>Free forever</Btn>
                            <Btn size="sm" variant="secondary" disabled={busy} onClick={() => grant(p.email, 'month')}>+1 month</Btn>
                            <Btn size="sm" variant="secondary" disabled={busy} onClick={() => grant(p.email, 'year')}>+1 year</Btn>
                            {p.lic && <Btn size="sm" variant="secondary" disabled={busy} onClick={async () => { if (window.confirm('Remove access for ' + p.email + '?')) await onRemove(p.email); }}>Remove</Btn>}
                          </div>
                          {p.u && <div className="text-xs text-slate-500">{p.u.rx30} prescriptions and {p.u.bills30} bills in the last 30 days.</div>}
                        </div>
                      </div>
                    </td></tr>
                  )}
                </Fragment>
              ))}
              {!list.length && <tr><td colSpan={8} className="p-6 text-center text-slate-500">{usage ? 'No doctors match.' : 'No data yet.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="text-xs text-slate-500">A doctor appears after opening the newest version once while signed in. Removing a licence never deletes the doctor's data.</p>
    </div>
  );
}
