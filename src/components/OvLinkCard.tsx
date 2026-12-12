import { useEffect, useState } from 'react';
import { onSyncStatus, startSync, stopSync, syncNow, syncStatus } from '../lib/sync';
import { Link2 } from 'lucide-react';
import { updateSettings } from '../lib/db';
import type { AppSettings } from '../lib/types';
import { ovCheck, ovMsg, ovSignOut } from '../lib/ovcloud';
import { cqSignOut } from '../lib/clinicq';
import AccountForm from './AccountForm';
import { Btn, Card, useToast } from './ui';

export default function OvLinkCard({ s }: { s: AppSettings }) {
  const toast = useToast();
  const [sync, setSync] = useState(syncStatus());
  useEffect(() => onSyncStatus(setSync), []);
  const [chk, setChk] = useState('');
  async function check() { setChk('Checking…'); try { setChk(await ovCheck(s.ovEmail || '')); } catch (e) { setChk(ovMsg(e)); } }
  async function unlink() { stopSync(); await ovSignOut(); await cqSignOut().catch(() => {}); await updateSettings((x) => { x.ovEmail = ''; }); toast('Signed out on this device'); }
  return (
    <Card className="space-y-4 p-5">
      <div><h2 className="flex items-center gap-2 text-lg font-extrabold"><Link2 size={19} /> Your account</h2>
        <p className="text-sm text-slate-600">One login for backup, your devices, appointments and OrthoVault. Each account sees only its own data.</p></div>
      {s.ovEmail ? (
        <div className="space-y-3">
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">Signed in as {s.ovEmail}</div>
          <label className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={s.appointmentsOn !== false} onChange={(e) => updateSettings((x) => { x.appointmentsOn = e.target.checked; })} /> Appointments on</label>
          <div className="flex flex-wrap gap-2"><Btn onClick={check}>Test connection</Btn><Btn variant="secondary" onClick={() => { syncNow(); startSync(s.ovEmail || ''); }}>Sync now</Btn><Btn variant="secondary" onClick={unlink}>Sign out on this device</Btn></div>
          <div className="rounded-xl bg-blue-50 px-4 py-3 text-sm font-bold text-blue-900">Auto-sync: {sync}<div className="mt-1 text-xs font-semibold text-blue-800">Patients, prescriptions, bills, fees, stock, templates, logo, signature and settings stay the same on every device where you sign in with this account.</div></div>
          {chk && <div className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-800">{chk}</div>}
        </div>
      ) : (
        <AccountForm s={s} onDone={() => toast('Signed in. Syncing your data…')} />
      )}
    </Card>
  );
}
