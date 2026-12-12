import { useEffect, useState } from 'react';
import { cqAdminWhy, cqAuthInfo, cqIsAdmin, cqLicenceList, cqLicenceRemove, cqLicenceSave, type Licence } from '../lib/clinicq';
import { FOREVER } from '../lib/licence';
import { Btn, Card, Field } from '../components/ui';

/** Private page at #/admin. Only an account listed under admins/{uid} in ClinicQ's Firestore can use it. */
const FREE_UNTIL = 4102444800000; // 1 Jan 2100
const DAY = 86400000;
const fmt = (n: number) => (n >= FOREVER ? 'Free forever' : new Date(n).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }));

export default function Admin() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Licence[]>([]);
  const [email, setEmail] = useState(''); const [kind, setKind] = useState('free'); const [err, setErr] = useState(''); const [why, setWhy] = useState(''); const [msg, setMsg] = useState('');
  const load = () => cqLicenceList().then(setRows).catch((e) => setErr((e as Error).message));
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
      <h1 className="text-2xl font-extrabold">Licences</h1>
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
      <p className="text-xs text-slate-500">Removing a licence does not delete the doctor's data. They only see the payment screen once their free month is over.</p>
    </div>
  );
}
