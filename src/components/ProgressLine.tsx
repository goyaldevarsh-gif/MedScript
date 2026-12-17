import { useLiveQuery } from 'dexie-react-hooks';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { db } from '../lib/db';
import type { Prescription } from '../lib/types';
import { compareVisit, seriesOf } from '../lib/progress';
import { shortDate } from '../lib/followup';

const TONE = { better: 'bg-emerald-50 text-emerald-800 border-emerald-200', same: 'bg-slate-100 text-slate-700 border-slate-200', worse: 'bg-amber-50 text-amber-800 border-amber-300' } as const;

/** For the doctor only (never printed): how pain / score changed since the last visit that has the same measure. Hidden unless two visits can be compared. */
export default function ProgressLine({ rx }: { rx: Prescription }) {
  const all = useLiveQuery(() => (rx.patientId ? db.prescriptions.where('patientId').equals(rx.patientId).toArray() : Promise.resolve([] as Prescription[])), [rx.patientId]) || [];
  const ch = compareVisit(rx.assess, all, rx.visitAt || Date.now(), rx.id);
  if (!ch.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {ch.map((c) => { const I = c.diff === 0 ? Minus : c.diff < 0 ? TrendingDown : TrendingUp; return (
        <span key={c.label} className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${TONE[c.trend]}`}><I size={14} />{c.label}: {c.from}{c.unit} → {c.to}{c.unit}<span className="font-semibold opacity-75">{c.trend === 'better' ? 'better' : c.trend === 'worse' ? 'worse' : 'same'} · since {shortDate(c.at)}</span></span>); })}
    </div>
  );
}

/** Patient page: the readings over all visits, only when there are two or more. */
export function ProgressTrend({ rxs }: { rxs: Prescription[] }) {
  const s = seriesOf(rxs); if (!s.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <div className="mb-1 text-xs font-extrabold text-slate-500">Progress across visits</div>
      {s.map((x) => <div key={x.label} className="flex flex-wrap items-center gap-1.5 py-0.5"><span className="font-bold">{x.label}:</span>{x.values.map((v, i) => <span key={i} className="flex items-center gap-1.5">{i > 0 && <span className="text-slate-400">→</span>}<span className="rounded-md bg-slate-100 px-1.5 font-extrabold">{v}</span></span>)}</div>)}
    </div>
  );
}
