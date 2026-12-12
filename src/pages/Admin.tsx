import { useEffect, useState } from 'react';
import { cqAdminWhy, cqAuthInfo, cqIsAdmin, cqLicenceList, cqLicenceRemove, cqLicenceSave, cqUsageList, type Licence } from '../lib/clinicq';
import { usageSummary, type Usage } from '../lib/usage';
import { FOREVER } from '../lib/licence';
import { Btn, Card, Field } from '../components/ui';

/** Private page at #/admin. Only an account listed under admins/{uid} in ClinicQ's Firestore can use it. */
const FREE_UNTIL = 4102444800000; // 1 Jan 2100
const DAY = 86400000;
const fmt = (n: number) => (n >= FOREVER ? 'Free forever' : new Date(n).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }));

export default function Admin() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Licence[]>([]);
  const [use, setUse] = useState<Usage[] | null>(null); const [useErr, setUseErr] = useState('');
  const [email, setEmail] = useState(''); const [kind, setKind] = useState('free'); const [err, setErr] = useState(''); const [why, setWhy] = useState(''); const [msg, setMsg] = useState('');
  const load = () => { cqLicenceList().then(setRows).catch((e) => setErr((e as Error).message)); cqUsageList().then((u) => { setUse(u); setUseErr(''); }).catch(() => setUseErr('Usage is not available yet. Publish the newest ClinicQ rules in Firebase (the usage/ section), then reload.')); };
  useEffect(() => { cqAuthInfo().then(async (i) => { const a = !!i && (await cqIsAdmin(i.uid)); setOk(a); if (a) load(); else cqAdminWhy().then(setWhy); }).catch(() => setOk(false)); }, []);
  if (ok === null) return <div className="p-6 text-sm text-slate-500">Checking…</div>;
  if (!ok) return <div className="p-6 text-sm text-slate-600"><div><div>This page is not available for your account.</div><div className="mt-3 break-all text-xs text-slate-500">{why}</div></div></div>;
  async function grant() {
    setErr(''); setMsg('');
    try {
      const until = kind === 'free' ? FREE_UNTIL : Date.now() + (kind === 'month' ? 31 : kind === 'year' ? 366 : 7) * DAY;
      await cqLicenceSave(email, kind === 'free' ? 'free' : kind === 'week' ? 'trial' : kind === 'month' ? 'monthly' : 'yearly', until);
      setMsg('Saved for ' + email.trim().toLowerCase()); setEmail(''); load();
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="text-2xl font-extrabold">Dashboard</h1>
      <UsageDash use={use} err={useErr} paid={rows.filter((r) => r.until > Date.now() && r.plan !== 'free' && r.plan !== 'trial').map((r) => r.email)} />
      <h2 className="pt-2 text-lg font-extrabold">Licences</h2>
      <Card className="space-y-3 p-4">
        <div className="text-sm font-bold">Give access to a doctor</div>
        <Field label="Doctor's email (the one they sign in with)"><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Access"><select className="field" value={kind} onChange={(e) => setKind(e.target.value)}><option value="free">Free forever</option><option value="year">1 year from today</option><option value="month">1 month from today</option><option value="week">7 days from today</option></select></Field>
        {err && <div className="text-sm font-bold text-red-700">{err}</div>}{msg && <div className="text-sm font-bold text-emerald-700">{msg}</div>}
        <Btn disabled={!email.includes('@')} onClick={grant}>Save</Btn>
      </Card>
      <Card className="divide-y p-0">
        {rows.length === 0 && <div className="p-4 text-sm text-slate-500">No licences yet.</div>}
        {rows.map((r) => (
          <div key={r.email} className="flex items-center gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1"><div className="truncate font-bold">{r.email}</div><div className="text-slate-500">{r.plan} · {r.until > Date.now() ? 'until ' : 'ended '}{fmt(r.until)}</div></div>
            <Btn size="sm" variant="secondary" onClick={async () => { if (window.confirm('Remove access for ' + r.email + '?')) { await cqLicenceRemove(r.email); load(); } }}>Remove</Btn>
          </div>
        ))}
      </Card>
      <p className="text-xs text-slate-500">Removing a licence does not delete the doctor's data. They only see the payment screen once their free trial is over.</p>
    </div>
  );
}

const ago = (t: number) => { const d = Math.floor((Date.now() - t) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
const date = (t: number) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '-');
function Kpi({ l, v, sub }: { l: string; v: number | string; sub?: string }) {
  return <Card className="p-3"><div className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">{l}</div><div className="text-2xl font-extrabold">{v}</div>{sub && <div className="text-[11px] text-slate-500">{sub}</div>}</Card>;
}
function UsageDash({ use, err, paid }: { use: Usage[] | null; err: string; paid: string[] }) {
  if (err) return <Card className="p-4 text-sm text-amber-800">{err}</Card>;
  if (!use) return <div className="text-sm text-slate-500">Loading usage…</div>;
  const k = usageSummary(use, paid);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Kpi l="Doctors" v={k.doctors} sub="opened the app after sign-up" />
        <Kpi l="Active, 7 days" v={k.active7} />
        <Kpi l="Made 1+ Rx" v={k.tried} sub={`${k.activated} made 5 or more`} />
        <Kpi l="Paying" v={k.paid} />
        <Kpi l="Prescriptions" v={k.rx} sub={`${k.rx7} in the last 7 days`} />
        <Kpi l="Bills" v={k.bills} sub={`${k.bills30} in the last 30 days`} />
        <Kpi l="Patients" v={k.patients} />
      </div>
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="p-2">Doctor</th><th className="p-2">Joined</th><th className="p-2">Last seen</th><th className="p-2 text-right">Rx</th><th className="p-2 text-right">7d</th><th className="p-2 text-right">Patients</th><th className="p-2 text-right">Bills</th></tr></thead>
          <tbody className="divide-y">
            {use.map((u) => <tr key={u.email}><td className="max-w-[12rem] truncate p-2 font-bold">{u.email}</td><td className="p-2">{date(u.created)}</td><td className="p-2">{ago(u.lastSeen)}</td><td className="p-2 text-right font-bold">{u.final}</td><td className="p-2 text-right">{u.rx7}</td><td className="p-2 text-right">{u.patients}</td><td className="p-2 text-right">{u.bills}</td></tr>)}
            {!use.length && <tr><td className="p-4 text-slate-500" colSpan={7}>No usage yet. A doctor shows up after opening the newest version once, signed in.</td></tr>}
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-slate-500">Counts only: no patient names or medicines are ever sent. Rx counts finished prescriptions.</p>
    </div>
  );
}
