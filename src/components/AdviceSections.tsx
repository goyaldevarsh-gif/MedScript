import { useState, type ChangeEvent } from 'react';
import { X } from 'lucide-react';
import type { AppSettings, Clinical, Prescription } from '../lib/types';
import { PACKAGES, SECS, TEST_CHIPS, packageFill, secGet, secSet, type SecKey } from '../data/adviceSecs';

const cls = 'inline-flex max-w-full items-stretch overflow-hidden rounded-full border text-[13px] font-semibold';
const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);

/** top lines of one box: the doctor's most used first, then the built-in ones; the ones already in the box are left out */
export const chipsFor = (k: SecKey, have: string, use?: Record<string, number>, hidden?: string[]) => {
  const def = SECS.find((s) => s.k === k)!; const hid = new Set(hidden || []); const has = new Set(lines(have));
  const built = def.chips.map((c) => c[0]);
  const rank = (a: string, b: string) => (use?.[b] || 0) - (use?.[a] || 0);
  const fresh = Object.keys(use || {}).filter((x) => !built.includes(x) && x.length <= 140 && (use?.[x] || 0) > 0).sort(rank).slice(0, 3);
  const base = built.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t, b.t) || a.i - b.i).map((x) => x.t);
  return [...fresh.map((text) => ({ text, fresh: true })), ...base.map((text) => ({ text, fresh: false }))].filter((c) => !hid.has(c.text) && !has.has(c.text));
};

export default function AdviceSections({ rx, setClin, readOnly, settings, updateSettings, onType }: {
  rx: Prescription; setClin: (c: Partial<Clinical>) => void; readOnly: boolean; settings?: AppSettings;
  updateSettings: (fn: (s: AppSettings) => void) => Promise<unknown>;
  onType: (e: ChangeEvent<HTMLTextAreaElement>, set: (v: string) => void) => void;
}) {
  const c = rx.clinical;
  const [opened, setOpened] = useState<SecKey[]>([]); const [more, setMore] = useState<string>('');
  const shown = SECS.filter((s) => opened.includes(s.k) || secGet(c, s.k).trim());
  const closed = SECS.filter((s) => !shown.includes(s));
  const fill = (key: string) => {
    const p = PACKAGES.find((x) => x.key === key); if (!p) return;
    const f = packageFill(p); const cur = c.adviceSecs || [];
    const merged = [...cur, ...(f.adviceSecs || []).filter((x) => !cur.some((y) => y.k === x.k && y.t.trim()))].sort((a, b) => SECS.findIndex((s) => s.k === a.k) - SECS.findIndex((s) => s.k === b.k));
    setClin({ adviceSecs: merged.filter((x) => x.t.trim()), redFlags: (c.redFlags || '').trim() ? c.redFlags : f.redFlags });
  };
  return (
    <div className="space-y-3" data-testid="advice-secs">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 px-3 py-2">
          <span className="text-sm font-bold text-brand-600">Fill from diagnosis</span>
          <select className="field !h-9 !w-auto min-w-[12rem] !py-1" aria-label="Fill the advice boxes from a diagnosis" value="" onChange={(e) => fill(e.target.value)}>
            <option value="">Choose…</option>
            {PACKAGES.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
          </select>
          <span className="text-xs font-semibold text-slate-500">Fills only the empty boxes. Edit any line after.</span>
        </div>
      )}
      {shown.map((s) => {
        const val = secGet(c, s.k); const all = readOnly ? [] : chipsFor(s.k, val, settings?.secUse?.[s.k], settings?.secHide?.[s.k]);
        const red = s.k === 'red';
        return (
          <div key={s.k} className={red ? 'rounded-xl border border-red-200 bg-red-50/60 p-2.5' : ''}>
            <div className="mb-1 flex items-center justify-between">
              <span className={`lbl !mb-0 ${red ? '!text-danger' : ''}`}>{s.en}</span>
              {!readOnly && !val.trim() && <button type="button" className="text-xs font-bold text-slate-400 hover:text-slate-600" onClick={() => setOpened(opened.filter((x) => x !== s.k))}>Close</button>}
            </div>
            <textarea className="field min-h-[44px]" rows={Math.max(1, Math.min(4, lines(val).length))} value={val} disabled={readOnly} placeholder={s.ph}
              onChange={(e) => onType(e, (v) => setClin(secSet(c, s.k, v)))} />
            {all.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(more === s.k ? all : all.slice(0, 5)).map((ch) => (
                  <span key={ch.text} className={`${cls} ${ch.fresh ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-300 bg-white text-slate-700'}`}>
                    <button type="button" className="min-w-0 px-3 py-1.5 text-left" onClick={() => setClin(secSet(c, s.k, [...lines(val), ch.text].join('\n')))}>+ {ch.text}</button>
                    <button type="button" aria-label={`Remove "${ch.text}" from suggestions`} className="border-l border-black/10 px-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      onClick={() => { void updateSettings((st) => { st.secHide = { ...(st.secHide || {}), [s.k]: [...new Set([...(st.secHide?.[s.k] || []), ch.text])] }; }); }}><X size={13} /></button>
                  </span>))}
                {all.length > 5 && <button type="button" className="rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-[13px] font-bold text-slate-500" onClick={() => setMore(more === s.k ? '' : s.k)}>{more === s.k ? 'Fewer' : `More (${all.length - 5})`}</button>}
              </div>
            )}
          </div>
        );
      })}
      {!readOnly && closed.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Add an advice box">
          {closed.map((s) => <button key={s.k} type="button" className={`rounded-full border px-3 py-1.5 text-[13px] font-bold ${s.k === 'red' ? 'border-red-300 text-danger' : 'border-slate-300 text-slate-700'} hover:bg-slate-50`} onClick={() => setOpened([...opened, s.k])}>+ {s.k === 'red' ? 'Red flags' : s.en}</button>)}
        </div>
      )}
    </div>
  );
}

/** one-tap tests for the next visit: the doctor's most used first */
export function TestChips({ value, use, onAdd }: { value: string; use?: Record<string, number>; onAdd: (v: string) => void }) {
  const have = new Set(value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean));
  const fresh = Object.keys(use || {}).filter((x) => !TEST_CHIPS.includes(x) && x.length <= 40).sort((a, b) => (use?.[b] || 0) - (use?.[a] || 0)).slice(0, 2);
  const list = [...fresh, ...TEST_CHIPS.map((t, i) => ({ t, i })).sort((a, b) => (use?.[b.t] || 0) - (use?.[a.t] || 0) || a.i - b.i).map((x) => x.t)].filter((t) => !have.has(t.toLowerCase())).slice(0, 6);
  if (!list.length) return null;
  return <div className="mt-1.5 flex flex-wrap gap-1.5">{list.map((t) => <button key={t} type="button" className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-700" onClick={() => onAdd([value.trim().replace(/,+$/, ''), t].filter(Boolean).join(', '))}>+ {t}</button>)}</div>;
}
