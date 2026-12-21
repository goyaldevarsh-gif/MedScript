import { useEffect, useState } from 'react';
import { MessageCircle, UserPlus, X } from 'lucide-react';
import { cqClinicSetting, cqClinicSettings, cqMsg, cqRequestDone, cqRequestsWatch, type CqRequest, type CqSettings } from '../lib/clinicq';
import { waTo } from '../lib/cqAppts';
import { Btn, Card, useToast } from './ui';

/** Appointment requests sent by patients who did not use the OTP booking, plus the two switches that turn them on. */
export default function RequestsCard({ clinicId, clinicName, onBook }: { clinicId: string; clinicName: string; onBook: (r: CqRequest) => void }) {
  const [set, setSet] = useState<CqSettings | null>(null); const [wa, setWa] = useState(''); const [rows, setRows] = useState<CqRequest[]>([]); const [err, setErr] = useState(''); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(''); const toast = useToast();
  useEffect(() => { cqClinicSettings(clinicId).then((s) => { setSet(s); setWa(s.whatsapp); }).catch((e) => setErr(cqMsg(e))); }, [clinicId]);
  useEffect(() => { let un = () => {}; cqRequestsWatch(clinicId, setRows, () => {}).then((u) => { un = u; }).catch(() => {}); return () => un(); }, [clinicId]);
  if (!set) return null;
  // saves one setting: shows "Saving…", a confirmation toast, and an error if it fails or the network does not answer in 12 seconds
  const save = async (p: Partial<CqSettings>, what: string) => {
    setBusy(what); setErr('');
    try {
      await Promise.race([cqClinicSetting(clinicId, p), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 12000))]);
      setSet({ ...set, ...p }); toast(what === 'otp' ? (p.openRequests ? 'Requests without OTP: ON' : 'Requests without OTP: OFF') : 'WhatsApp number saved');
    } catch (e) { setErr((e as Error).message === 'timeout' ? 'Could not save: no response. Check your internet and try again.' : cqMsg(e)); }
    setBusy('');
  };
  const msg = (r: CqRequest) => `Hello ${r.name}, this is ${clinicName}. We received your appointment request${r.when ? ` for ${r.when}` : ''}. ${r.date && r.time ? 'Reply YES to confirm this slot, or tell us a time that suits you better.' : 'Please reply with a time that suits you and we will confirm.'}`;
  return (
    <div className="space-y-2">
      {rows.length > 0 && (
        <Card className="space-y-2 border-amber-300 bg-amber-50 p-3">
          <div className="text-sm font-extrabold text-amber-900">Requests to confirm ({rows.length})</div>
          {rows.map((r) => (
            <div key={r.id} className="rounded-xl bg-white p-3 text-sm">
              <div className="font-bold">{r.name}{r.age ? `, ${r.age}` : ''} · {r.phone}</div>
              <div className="text-slate-600">{r.date && r.time ? <b className="text-slate-900">Slot: {r.when}</b> : (r.when || 'No day given')}{r.reason ? ` · ${r.reason}` : ''}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Btn size="sm" onClick={() => onBook(r)}><UserPlus size={14} /> Book</Btn>
                <Btn size="sm" variant="secondary" onClick={() => window.open(waTo(r.phone, msg(r)), '_blank')}><MessageCircle size={14} /> WhatsApp</Btn>
                <Btn size="sm" variant="ghost" onClick={() => cqRequestDone(clinicId, r.id, 'dismissed').catch((e) => setErr(cqMsg(e)))}><X size={14} /> Dismiss</Btn>
              </div>
            </div>
          ))}
        </Card>
      )}
      <button className="text-xs font-semibold text-slate-500 underline" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Easier booking for patients (no OTP)'}</button>
      {open && (
        <Card className="space-y-3 p-3 text-sm">
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 h-4 w-4" checked={set.openRequests} disabled={busy === 'otp'} onChange={(e) => void save({ openRequests: e.target.checked }, 'otp')} /><span><b>Accept requests without OTP.</b> On by default; untick to turn it off. Patients type name, age, mobile and a preferred day. You confirm by WhatsApp or call. Anyone can send a request, so confirm before booking.</span></label>
          <div><div className="mb-1 font-bold">Clinic WhatsApp number (optional)</div><div className="flex gap-2"><input className="field" inputMode="numeric" maxLength={10} placeholder="10-digit number" value={wa} onChange={(e) => setWa(e.target.value.replace(/\D/g, ''))} /><Btn size="sm" disabled={busy === 'wa' || (wa !== '' && wa.length !== 10)} onClick={() => void save({ whatsapp: wa }, 'wa')}>{busy === 'wa' ? 'Saving…' : set.whatsapp === wa ? 'Saved' : 'Save'}</Btn></div><div className="mt-1 text-xs text-slate-500">When set, patients see a "Book on WhatsApp" button on your booking page.</div></div>
          {err && <div className="font-semibold text-red-700">{err}</div>}
        </Card>
      )}
    </div>
  );
}
