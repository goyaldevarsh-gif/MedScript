import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import BodyPicker from './BodyPicker';
import { partLabel } from '../lib/body';
import type { Clinical } from '../lib/types';

/** Site of complaint: one closed line until the doctor wants the body figure. The marked parts show in the line. */
export default function SiteCard({ clin, set, readOnly }: { clin: Clinical; set: (c: Partial<Clinical>) => void; readOnly?: boolean }) {
  const parts = clin.bodyParts || [];
  const [open, setOpen] = useState(false);
  const sum = [clin.injury === 'trauma' ? 'Trauma' : clin.injury === 'nontrauma' ? 'Non-trauma' : '', parts.slice(0, 3).map(partLabel).join(', ') + (parts.length > 3 ? ` +${parts.length - 3}` : '')].filter(Boolean).join(' · ');
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 text-left">
        <span className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Site of complaint</span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-500">{sum || '(optional)'}</span>
        {open ? <ChevronUp size={16} className="shrink-0 text-slate-400" /> : <ChevronDown size={16} className="shrink-0 text-slate-400" />}
      </button>
      {open && <div className="mt-2"><BodyPicker clin={clin} set={set} readOnly={readOnly} /></div>}
    </div>
  );
}
