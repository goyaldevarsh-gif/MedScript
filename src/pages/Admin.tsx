import { useEffect, useState } from 'react';
import { cqAdminWhy, cqAuthInfo, cqIsAdmin, cqLicenceList, cqLicenceRemove, cqLicenceSave, cqUsageList, type Licence } from '../lib/clinicq';
import type { Usage } from '../lib/usage';
import AdminDash, { type Kind } from '../components/admin/AdminDash';

/** Private page at #/admin. Only an account listed under admins/{uid} in ClinicQ's Firestore can use it. */
const FREE_UNTIL = 4102444800000; // 1 Jan 2100
const DAY = 86400000;

export default function Admin() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Licence[]>([]);
  const [use, setUse] = useState<Usage[] | null>(null); const [useErr, setUseErr] = useState('');
  const [err, setErr] = useState(''); const [why, setWhy] = useState(''); const [msg, setMsg] = useState('');
  const load = () => { cqLicenceList().then(setRows).catch((e) => setErr((e as Error).message)); cqUsageList().then((u) => { setUse(u); setUseErr(''); }).catch(() => setUseErr('Usage is not available yet. Publish the newest ClinicQ rules in Firebase (the usage/ section), then press Refresh.')); };
  useEffect(() => { cqAuthInfo().then(async (i) => { const a = !!i && (await cqIsAdmin(i.uid)); setOk(a); if (a) load(); else cqAdminWhy().then(setWhy); }).catch(() => setOk(false)); }, []);
  if (ok === null) return <div className="p-6 text-sm text-slate-500">Checking…</div>;
  if (!ok) return <div className="p-6 text-sm text-slate-600"><div><div>This page is not available for your account.</div><div className="mt-3 break-all text-xs text-slate-500">{why}</div></div></div>;
  async function grant(email: string, kind: Kind) {
    setErr(''); setMsg('');
    try {
      const until = kind === 'free' ? FREE_UNTIL : Date.now() + (kind === 'month' ? 31 : kind === 'year' ? 366 : 7) * DAY;
      await cqLicenceSave(email, kind === 'free' ? 'free' : kind === 'week' ? 'trial' : kind === 'month' ? 'monthly' : 'yearly', until);
      setMsg('Saved for ' + email.trim().toLowerCase()); load();
    } catch (e) { setErr((e as Error).message); }
  }
  async function remove(email: string) { setErr(''); setMsg(''); try { await cqLicenceRemove(email); setMsg('Removed ' + email); load(); } catch (e) { setErr((e as Error).message); } }
  return <AdminDash usage={use} usageErr={useErr} lics={rows} onGrant={grant} onRemove={remove} onRefresh={load} msg={msg} err={err} />;
}
