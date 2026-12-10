import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, X } from 'lucide-react';
import { db, useSettings } from '../lib/db';

const KEY = 'ms-start-hide';
/** First-time checklist: only what is still undone, one tap each, gone for good once finished or closed. */
export default function GettingStarted() {
  const s = useSettings();
  const [open, setOpen] = useState(false);
  const [hide, setHide] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } });
  const stock = useLiveQuery(async () => (((await db.settings.get('stock'))?.value as any[]) || []).length, []);
  const bills = useLiveQuery(() => db.invoices.count(), []);
  if (hide || !s || stock === undefined || bills === undefined) return null;
  const c = s.clinics.find((x) => x.id === s.defaultClinicId) || s.clinics[0];
  const items = [
    { done: !!(s.doctor.fullName.trim() && s.doctor.regNo.trim()), label: 'Your name and registration number', to: '/settings' },
    { done: !!(c?.name.trim() && c?.address.trim()), label: 'Clinic name and address', to: '/settings' },
    { done: !!s.signature.dataUrl, label: 'Signature for prescriptions', to: '/settings' },
    { done: stock > 0, label: 'Splints, braces, bandages you keep (optional)', to: '/stock' },
    { done: bills > 0, label: 'Make your first bill: fees are remembered after that', to: '/bills' },
  ];
  const left = items.filter((i) => !i.done);
  if (!left.length) return null;
  const close = () => { try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } setHide(true); };
  return (
    <div className="rounded-2xl border border-teal-200 bg-teal-50/60 px-3 py-2">
      <div className="flex items-center justify-between"><button type="button" onClick={() => setOpen(!open)} className="flex-1 py-1 text-left text-xs font-extrabold uppercase tracking-wide text-teal-800">Set up once · {left.length} left {open ? '▴' : '▾'}</button><button aria-label="Hide" onClick={close} className="p-1 text-teal-700"><X size={15} /></button></div>
      {open && <div className="mt-1.5 flex flex-col gap-1 pb-1">{left.map((i) => <Link key={i.label} to={i.to} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-bold text-slate-700"><span className="h-4 w-4 rounded-full border-2 border-teal-500" /> {i.label}</Link>)}
        {items.filter((i) => i.done).map((i) => <div key={i.label} className="flex items-center gap-2 px-3 py-0.5 text-xs font-semibold text-slate-400"><Check size={13} /> {i.label}</div>)}</div>}
    </div>
  );
}
