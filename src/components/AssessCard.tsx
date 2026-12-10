import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ClipboardList, ChevronDown, ChevronUp } from 'lucide-react';
import { db } from '../lib/db';
import type { Assessment, Prescription } from '../lib/types';
import { DIGITS, GRADES, LL, SCORES, SENS, SENS_WORD, UL, cycle, guessLimb, hasAssess, rxAssessText, sidesFor, surgeryLine } from '../lib/assess';
import { visitTs } from '../lib/followup';
import { Chip } from './ui';
import { cx } from '../lib/util';

const tone = (v: string, ok: string) => (!v ? 'border-slate-200 bg-white text-slate-300' : v === ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-300 bg-rose-50 text-rose-700');

/** Power / sensation / 2PD / scores / surgery date. Hidden until needed (one line), kept with the visit, printed only if switched on. */
export default function AssessCard({ rx, update }: { rx: Prescription; update: (fn: (r: Prescription) => Prescription) => void }) {
  const a: Assessment = rx.assess || {};
  const [open, setOpen] = useState(hasAssess(rx.assess));
  const limb = a.limb || guessLimb(`${rx.clinical.diagnosis} ${rx.clinical.complaint} ${(rx.clinical.bodyParts || []).join(' ')}`);
  const sides = sidesFor(rx.clinical.side);
  const set = (p: Partial<Assessment>) => update((r) => ({ ...r, assess: { ...(r.assess || {}), ...p } }));
  const rows = limb === 'upper' ? UL : LL;
  const prevSurg = useLiveQuery(async () => {
    if (!rx.patientId || a.surgery?.what || a.surgery?.date) return undefined;
    const l = await db.prescriptions.where('patientId').equals(rx.patientId).filter((r) => r.status === 'final' && r.id !== rx.id && !!r.assess?.surgery).toArray();
    return l.sort((x, y) => visitTs(y) - visitTs(x))[0]?.assess?.surgery;
  }, [rx.patientId, rx.id, a.surgery?.what, a.surgery?.date]);
  const at = rx.visitAt || Date.now();
  const sum = useMemo(() => rxAssessText(rx, at), [rx.assess, rx.clinical.side]); // eslint-disable-line
  const fill = (key: 'motor' | 'sens', v: string) => set({ [key]: { ...(a[key] || {}), ...Object.fromEntries(rows.flatMap(([c]) => sides.map((sd) => [`${c}-${sd}`, v]))) } });
  const tap = (key: 'motor' | 'sens', k: string, list: string[]) => set({ [key]: { ...(a[key] || {}), [k]: cycle(a[key]?.[k], list) } });

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-left text-sm font-bold text-slate-600">
        <ClipboardList size={16} /> Assessment <span className="font-semibold text-slate-400">power · sensation · 2PD · scores · surgery date</span><ChevronDown size={16} className="ml-auto" />
      </button>
    );
  }
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <button type="button" onClick={() => setOpen(false)} className="flex w-full items-center gap-2 text-left text-sm font-extrabold">
        <ClipboardList size={16} /> Assessment <span className="font-semibold text-slate-500">(saved with this visit)</span><ChevronUp size={16} className="ml-auto" />
      </button>

      <div className="flex flex-wrap items-center gap-2">
        <Chip active={limb === 'upper'} onClick={() => set({ limb: 'upper' })}>Upper limb</Chip>
        <Chip active={limb === 'lower'} onClick={() => set({ limb: 'lower' })}>Lower limb</Chip>
        <span className="text-xs text-slate-500">tap a box to change it · empty = not examined</span>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between"><span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Power (MRC)</span><button type="button" className="text-xs font-bold text-brand" onClick={() => fill('motor', '5')}>All 5/5</button></div>
        <Grid rows={rows} sides={sides} val={(k) => a.motor?.[k] || ''} show={(v) => (v ? `${v}/5` : '·')} cls={(v) => tone(v, '5')} onTap={(k) => tap('motor', k, GRADES)} />
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between"><span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Sensation (N normal · R reduced · A absent)</span><button type="button" className="text-xs font-bold text-brand" onClick={() => fill('sens', 'N')}>All normal</button></div>
        <Grid rows={rows} sides={sides} val={(k) => a.sens?.[k] || ''} show={(v) => (v ? SENS_WORD[v].charAt(0).toUpperCase() : '·')} cls={(v) => tone(v, 'N')} onTap={(k) => tap('sens', k, SENS)} />
      </div>

      {limb === 'upper' && (
        <div>
          <div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">2-point discrimination (mm, normal &lt; 6)</div>
          <div className="overflow-x-auto"><table className="text-xs"><tbody>
            {sides.map((sd) => (
              <tr key={sd}><td className="pr-2 font-bold text-slate-500">{sd === 'R' ? 'Rt' : 'Lt'}</td>
                {DIGITS.map((d) => <td key={d} className="p-0.5"><input inputMode="decimal" aria-label={`2PD ${d} ${sd}`} placeholder={d} className="field !w-[4.2rem] !px-1.5 !py-1 text-center" value={a.twopd?.[`${d}-${sd}`] || ''} onChange={(e) => set({ twopd: { ...(a.twopd || {}), [`${d}-${sd}`]: e.target.value } })} /></td>)}
              </tr>))}
          </tbody></table></div>
        </div>
      )}

      <div>
        <div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">Pain VAS</div>
        <div className="flex flex-wrap gap-1">{Array.from({ length: 11 }, (_, i) => <button key={i} type="button" onClick={() => set({ vas: a.vas === i ? undefined : i })} className={cx('h-8 w-8 rounded-lg border text-sm font-bold', a.vas === i ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white')}>{i}</button>)}</div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div><span className="lbl">Outcome score</span>
          <div className="flex gap-2"><input list="score-list" className="field" placeholder="e.g. Oxford Knee" value={a.score?.name || ''} onChange={(e) => set({ score: { name: e.target.value, value: a.score?.value || '' } })} /><input className="field !w-24" placeholder="value" value={a.score?.value || ''} onChange={(e) => set({ score: { name: a.score?.name || '', value: e.target.value } })} /></div>
          <datalist id="score-list">{SCORES.map((s) => <option key={s} value={s} />)}</datalist></div>
        <div><span className="lbl">Surgery done (for POD)</span>
          <div className="flex gap-2"><input type="date" className="field !w-40" value={a.surgery?.date || ''} onChange={(e) => set({ surgery: { what: a.surgery?.what || '', date: e.target.value } })} /><input className="field" placeholder="e.g. ORIF DR plate" value={a.surgery?.what || ''} onChange={(e) => set({ surgery: { date: a.surgery?.date || '', what: e.target.value } })} /></div>
          <input className="field mt-2" placeholder="Implant (optional) e.g. 3.5 mm LCP, 6 holes" value={a.surgery?.implant || ''} onChange={(e) => set({ surgery: { date: a.surgery?.date || '', what: a.surgery?.what || '', implant: e.target.value } })} />
          {prevSurg && <button type="button" className="mt-1 text-xs font-bold text-teal-700" onClick={() => set({ surgery: prevSurg })}>Same as before: {prevSurg.what || 'surgery'} {prevSurg.date ? `(${prevSurg.date})` : ''} · tap to use</button>}
          {a.surgery && (a.surgery.what || a.surgery.date) && <div className="mt-1 text-xs font-bold text-slate-600">{surgeryLine(a, at)}</div>}
        </div>
      </div>

      <label className="flex items-start gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" className="mt-0.5" checked={!!a.print} onChange={(e) => set({ print: e.target.checked })} /> Print this on the prescription (otherwise it stays in the record only){a.print && sum ? <span className="block font-medium text-slate-500">Will print: {sum}</span> : null}</label>
    </div>
  );
}

function Grid({ rows, sides, val, show, cls, onTap }: { rows: [string, string][]; sides: ('R' | 'L')[]; val: (k: string) => string; show: (v: string) => string; cls: (v: string) => string; onTap: (k: string) => void }) {
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `minmax(0,1fr) repeat(${sides.length}, 3.6rem)` }}>
      <span />{sides.map((sd) => <span key={sd} className="text-center text-[11px] font-extrabold text-slate-500">{sd === 'R' ? 'Rt' : 'Lt'}</span>)}
      {rows.map(([c, l]) => (
        <div key={c} className="contents">
          <span className="self-center text-[13px] font-semibold"><b>{c}</b> <span className="text-slate-500">{l}</span></span>
          {sides.map((sd) => { const k = `${c}-${sd}`; const v = val(k); return <button key={k} type="button" aria-label={`${c} ${sd}`} onClick={() => onTap(k)} className={cx('h-9 rounded-lg border text-sm font-extrabold', cls(v))}>{show(v)}</button>; })}
        </div>
      ))}
    </div>
  );
}
