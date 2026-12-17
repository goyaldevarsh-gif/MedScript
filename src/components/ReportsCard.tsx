import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileSearch, ChevronDown, ChevronUp, X, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { db } from '../lib/db';
import type { Prescription, RepItem } from '../lib/types';
import { BLOOD, FINDINGS, REP_KINDS, bloodOf, bloodSummary, compareBlood, flagOf, flagWord, hasRep, rangeText, repLabel, type RepKind } from '../lib/reports';
import { visitTs } from '../lib/followup';
import { Chip } from './ui';
import { cx, uid } from '../lib/util';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const FLAG = { low: 'border-amber-300 bg-amber-50 text-amber-800', high: 'border-rose-300 bg-rose-50 text-rose-700', ok: 'border-emerald-200 bg-emerald-50 text-emerald-800', '': 'border-slate-200 bg-white text-slate-600' } as const;
const TONE = { better: 'bg-emerald-50 text-emerald-800 border-emerald-200', same: 'bg-slate-100 text-slate-700 border-slate-200', worse: 'bg-amber-50 text-amber-800 border-amber-300' } as const;

/** Reports the patient brought (X-ray, MRI, blood...). One closed line until used. Kept with the visit; printed only if switched on. */
export default function ReportsCard({ rx, update }: { rx: Prescription; update: (fn: (r: Prescription) => Prescription) => void }) {
  const items = rx.reports?.items || [];
  const [open, setOpen] = useState(items.some(hasRep));
  const sex = rx.patient?.sex;
  const set = (fn: (it: RepItem[]) => RepItem[]) => update((r) => ({ ...r, reports: { ...(r.reports || { items: [] }), items: fn(r.reports?.items || []) } }));
  const patch = (id: string, p: Partial<RepItem>) => set((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const add = (k: RepKind) => { set((l) => [...l, { id: uid(), kind: k, date: today(), text: '', vals: k === 'blood' ? {} : undefined }]); setOpen(true); };
  const addText = (it: RepItem, t: string) => patch(it.id, { text: it.text.includes(t) ? it.text.replace(new RegExp(`(^|[.;,]\\s*)${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), '').replace(/^[.;,\s]+/, '') : [it.text.trim().replace(/[.;,]\s*$/, ''), t].filter(Boolean).join('. ') });
  const earlier = useLiveQuery(async () => {
    if (!rx.patientId) return [] as { date: string; vals?: Record<string, string>; ts: number }[];
    const all = await db.prescriptions.where('patientId').equals(rx.patientId).filter((r) => r.status === 'final' && r.id !== rx.id && !!r.reports?.items.length).toArray();
    return all.sort((a, b) => visitTs(b) - visitTs(a)).flatMap((r) => (r.reports?.items || []).filter((x) => x.kind === 'blood').map((x) => ({ date: x.date, vals: x.vals, ts: visitTs(r) })));
  }, [rx.patientId, rx.id]) || [];
  const used = items.filter(hasRep).length;

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-2 rounded-xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50 px-3 py-2 text-left text-sm font-bold text-amber-900 hover:bg-amber-100">
      <FileSearch size={16} /> Reports brought <span className="font-semibold text-amber-800/70">X-ray · MRI · blood</span><ChevronDown size={15} className="ml-auto" />
    </button>
  );
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2"><FileSearch size={15} className="text-slate-500" /><div className="mr-auto text-xs font-extrabold text-navy">Reports brought{used ? ` (${used})` : ''}</div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close reports" className="text-slate-400"><ChevronUp size={16} /></button></div>
      <div className="flex flex-wrap gap-1.5">{REP_KINDS.map((k) => <Chip key={k.k} onClick={() => add(k.k)}>+ {k.l}</Chip>)}</div>
      {items.map((it) => (
        <div key={it.id} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="flex items-center gap-2">
            <div className="text-sm font-extrabold text-navy">{repLabel(it.kind)}</div>
            <input type="date" className="field !w-auto !py-1 text-xs" value={it.date} onChange={(e) => patch(it.id, { date: e.target.value })} aria-label="Report date" />
            <button type="button" onClick={() => set((l) => l.filter((x) => x.id !== it.id))} aria-label="Remove report" className="ml-auto text-slate-400 hover:text-rose-600"><X size={16} /></button>
          </div>
          {it.kind === 'blood' && <>
            <div className="flex flex-wrap gap-1.5">{BLOOD.map((b) => <Chip key={b.k} active={it.vals?.[b.k] !== undefined} onClick={() => { const v = { ...(it.vals || {}) }; if (v[b.k] !== undefined) delete v[b.k]; else v[b.k] = ''; patch(it.id, { vals: v }); }}>{b.name}</Chip>)}</div>
            <div className="grid grid-cols-2 gap-2">{BLOOD.filter((b) => it.vals?.[b.k] !== undefined).map((b) => { const f = flagOf(b.k, it.vals![b.k], sex); return (
              <label key={b.k} className={cx('rounded-lg border px-2 py-1.5 text-xs', FLAG[f])}>
                <span className="flex items-center gap-1 font-bold">{bloodOf(b.k)!.name}<span className="font-medium opacity-70">({rangeText(b.k, sex)} {b.unit})</span>{flagWord(f) && <span className="ml-auto font-extrabold">{flagWord(f)}</span>}</span>
                <input inputMode="decimal" className="field mt-1 !py-1" value={it.vals![b.k]} onChange={(e) => patch(it.id, { vals: { ...it.vals, [b.k]: e.target.value } })} placeholder="value" />
              </label>); })}</div>
            {bloodSummary(it.vals, sex) && <div className="text-xs font-bold text-slate-700">{bloodSummary(it.vals, sex)}</div>}
            {compareBlood(it, earlier, sex).length > 0 && <div className="flex flex-wrap gap-1.5">{compareBlood(it, earlier, sex).map((c) => { const I = c.to === c.from ? Minus : c.to < c.from ? TrendingDown : TrendingUp; return (
              <span key={c.name} className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-bold ${TONE[c.trend]}`}><I size={13} />{c.name}: {c.from} → {c.to}<span className="font-medium opacity-70">since {c.at}</span></span>); })}</div>}
          </>}
          {it.kind !== 'blood' && FINDINGS[it.kind].length > 0 && <div className="flex flex-wrap gap-1.5">{FINDINGS[it.kind].map((t) => <Chip key={t} active={it.text.includes(t)} onClick={() => addText(it, t)}>{t}</Chip>)}</div>}
          <textarea className="field min-h-[48px]" rows={2} value={it.text} onChange={(e) => patch(it.id, { text: e.target.value })} placeholder={it.kind === 'blood' ? 'Anything else (optional)' : 'Finding, in your words'} />
        </div>))}
      {used > 0 && <label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={!!rx.reports?.print} onChange={(e) => update((r) => ({ ...r, reports: { ...(r.reports || { items: [] }), print: e.target.checked } }))} /> Print on prescription (off = only for your record)</label>}
      <div className="text-[11px] text-slate-500">Blood ranges are typical adult values. If your lab uses a different range, trust the lab.</div>
    </div>
  );
}
