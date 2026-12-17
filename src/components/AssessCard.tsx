import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ClipboardList, ChevronDown, ChevronUp, X } from 'lucide-react';
import { db } from '../lib/db';
import type { Assessment, Prescription } from '../lib/types';
import { DIGITS, GRADES, MUSCLES, LL, SCORES, SENS, SENS_WORD, UL, cycle, guessLimb, hasAssess, PRESETS, ROM_MOVES, regionOf, type Sec, rxAssessText, sidesFor, surgeryLine } from '../lib/assess';
import { visitTs } from '../lib/followup';
import { Chip } from './ui';
import ProgressLine from './ProgressLine';
import { cx } from '../lib/util';

const tone = (v: string, ok: string) => (!v ? 'border-slate-200 bg-white text-slate-300' : v === ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-300 bg-rose-50 text-rose-700');

/** Power / sensation / 2PD / scores / surgery date. Hidden until needed (one line), kept with the visit, printed only if switched on. */
export default function AssessCard({ rx, update }: { rx: Prescription; update: (fn: (r: Prescription) => Prescription) => void }) {
  const a: Assessment = rx.assess || {};
  const [open, setOpen] = useState(hasAssess(rx.assess));
  const txt = `${rx.clinical.diagnosis} ${rx.clinical.complaint} ${(rx.clinical.bodyParts || []).join(' ')}`;
  const region = regionOf(txt);
  const pre = PRESETS[region];
  const [more, setMore] = useState<Sec[]>([]);
  const [allRows, setAllRows] = useState(false);
  const [nerve, setNerve] = useState('');
  const limb = a.limb || (region === 'other' ? guessLimb(txt) : pre.limb);
  const sides = sidesFor(rx.clinical.side);
  const set = (p: Partial<Assessment>) => update((r) => ({ ...r, assess: { ...(r.assess || {}), ...p } }));
  const base = limb === 'upper' ? UL : LL;
  const rows = allRows || !pre.rows || limb !== pre.limb ? base : base.filter(([c]) => pre.rows!.includes(c));
  const baseCodes = [...UL, ...LL].map(([c]) => c);
  const musc = [...new Set(Object.keys(a.motor || {}).map((k) => k.slice(0, -2)).filter((c) => !baseCodes.includes(c)))];
  const mLabel = (c: string) => Object.values(MUSCLES).flat().find(([n]) => n === c)?.[1] || '';
  const addMusc = (c: string) => set({ motor: { ...(a.motor || {}), ...Object.fromEntries(sides.map((sd) => [`${c}-${sd}`, a.motor?.[`${c}-${sd}`] || '5'])) } });
  const filled = (m?: Record<string, string>) => !!m && Object.values(m).some(Boolean);
  const prevSurg = useLiveQuery(async () => {
    if (!rx.patientId || a.surgery?.what || a.surgery?.date) return undefined;
    const l = await db.prescriptions.where('patientId').equals(rx.patientId).filter((r) => r.status === 'final' && r.id !== rx.id && !!r.assess?.surgery).toArray();
    return l.sort((x, y) => visitTs(y) - visitTs(x))[0]?.assess?.surgery;
  }, [rx.patientId, rx.id, a.surgery?.what, a.surgery?.date]);
  const at = rx.visitAt || Date.now();
  const sum = useMemo(() => rxAssessText(rx, at), [rx.assess, rx.clinical.side]); // eslint-disable-line
  const fill = (key: 'motor' | 'sens', v: string) => set({ [key]: { ...(a[key] || {}), ...Object.fromEntries(rows.flatMap(([c]) => sides.map((sd) => [`${c}-${sd}`, v]))) } });
  const tap = (key: 'motor' | 'sens', k: string, list: string[]) => set({ [key]: { ...(a[key] || {}), [k]: cycle(a[key]?.[k], list) } });

  const showSec = (k: Sec) => pre.sec.includes(k) || more.includes(k) || (k === 'motor' && filled(a.motor)) || (k === 'sens' && filled(a.sens)) || (k === 'twopd' && filled(a.twopd)) || (k === 'score' && !!a.score?.value) || (k === 'surgery' && (!!(a.surgery?.what || a.surgery?.date) || !!prevSurg));
  const hidden = (['motor', 'sens', 'twopd', 'score', 'surgery'] as Sec[]).filter((k) => !showSec(k) && (k !== 'twopd' || limb === 'upper'));
  const LBL: Record<Sec, string> = { motor: 'Power', sens: 'Sensation', twopd: '2PD', score: 'Score', surgery: 'Surgery / POD' };

  if (!open) {
    return (
      <div className="space-y-1.5"><ProgressLine rx={rx} />
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-2 rounded-xl border border-indigo-200 border-l-4 border-l-indigo-500 bg-indigo-50 px-3 py-2 text-left text-sm font-bold text-indigo-900 hover:bg-indigo-100">
        <ClipboardList size={16} /> Assessment <span className="font-semibold text-indigo-700/70">{region === 'other' ? 'pain · power · sensation' : pre.label + ' · ' + ['pain', ...pre.sec.filter((x) => x !== 'surgery').map((x) => LBL[x].toLowerCase())].join(' · ')}</span><ChevronDown size={16} className="ml-auto" />
      </button></div>
    );
  }
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <button type="button" onClick={() => setOpen(false)} className="flex w-full items-center gap-2 text-left text-sm font-extrabold">
        <ClipboardList size={16} /> Assessment <span className="font-semibold text-slate-500">(saved with this visit)</span><ChevronUp size={16} className="ml-auto" />
      </button>
      <ProgressLine rx={rx} />

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-extrabold text-slate-700">{region === 'other' ? 'General' : pre.label}</span>
        {region === 'other' && <><Chip active={limb === 'upper'} onClick={() => set({ limb: 'upper' })}>Upper limb</Chip><Chip active={limb === 'lower'} onClick={() => set({ limb: 'lower' })}>Lower limb</Chip></>}
        <span>tap a box to change · empty = not examined</span>
      </div>

      {showSec('motor') && <div>
        <div className="mb-1 flex items-center justify-between"><span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Power (MRC)</span><button type="button" className="text-xs font-bold text-brand" onClick={() => fill('motor', '5')}>All 5/5</button></div>
        <Grid rows={rows} sides={sides} val={(k) => a.motor?.[k] || ''} show={(v) => (v ? `${v}/5` : '·')} cls={(v) => tone(v, '5')} onTap={(k) => tap('motor', k, GRADES)} />
        {rows.length < base.length && <button type="button" className="mt-1 text-xs font-bold text-brand" onClick={() => setAllRows(true)}>+ other myotomes</button>}
      </div>}
      {limb === 'upper' && region === 'hand' && (
        <div>
          <div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">Muscle power (tap only what you tested)</div>
          <div className="flex flex-wrap gap-1">{Object.keys(MUSCLES).map((n) => <Chip key={n} active={nerve === n} onClick={() => setNerve(nerve === n ? '' : n)}>{n}</Chip>)}</div>
          {nerve && <div className="mt-1.5 flex flex-wrap gap-1">{MUSCLES[nerve].map(([c, l]) => <button key={c} type="button" title={l} onClick={() => addMusc(c)} className={cx('rounded-full border px-2.5 py-1 text-xs font-bold', musc.includes(c) ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-white text-slate-600')}>{musc.includes(c) ? '✓ ' : '+ '}{c}</button>)}</div>}
          {musc.length > 0 && <div className="mt-2"><Grid rows={musc.map((c) => [c, mLabel(c)] as [string, string])} sides={sides} val={(k) => a.motor?.[k] || ''} show={(v) => (v ? `${v}/5` : '·')} cls={(v) => tone(v, '5')} onTap={(k) => tap('motor', k, GRADES)} /></div>}
        </div>
      )}

      {showSec('sens') && <div>
        <div className="mb-1 flex items-center justify-between"><span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Sensation (N normal · R reduced · A absent)</span><button type="button" className="text-xs font-bold text-brand" onClick={() => fill('sens', 'N')}>All normal</button></div>
        <Grid rows={rows} sides={sides} val={(k) => a.sens?.[k] || ''} show={(v) => (v ? SENS_WORD[v].charAt(0).toUpperCase() : '·')} cls={(v) => tone(v, 'N')} onTap={(k) => tap('sens', k, SENS)} />
      </div>}

      {limb === 'upper' && showSec('twopd') && (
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

      <div>
        <div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">Range of motion (degrees)</div>
        <div className="space-y-1.5">{(a.rom || []).map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <input aria-label="Movement" className="field" value={r.move} onChange={(e) => set({ rom: (a.rom || []).map((x, j) => (j === i ? { ...x, move: e.target.value } : x)) })} placeholder="Movement" />
            <input aria-label="Degrees" inputMode="numeric" className="field !w-20" value={r.deg} onChange={(e) => set({ rom: (a.rom || []).map((x, j) => (j === i ? { ...x, deg: e.target.value.replace(/[^0-9.]/g, '') } : x)) })} placeholder="°" />
            <button type="button" aria-label="Remove movement" className="p-1.5 text-slate-400 hover:text-red-600" onClick={() => set({ rom: (a.rom || []).filter((_, j) => j !== i) })}><X size={16} /></button>
          </div>))}
          <div className="flex flex-wrap gap-1.5">{ROM_MOVES[region].filter((m) => !(a.rom || []).some((r) => r.move.toLowerCase() === m.toLowerCase())).map((m) => <Chip key={m} onClick={() => set({ rom: [...(a.rom || []), { move: m, deg: '' }] })}>+ {m}</Chip>)}
            <Chip onClick={() => set({ rom: [...(a.rom || []), { move: '', deg: '' }] })}>+ Other</Chip></div></div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {showSec('score') && <div><span className="lbl">Outcome score</span>
          <div className="flex gap-2"><input list="score-list" className="field" placeholder={`e.g. ${pre.score || 'Oxford Knee'}`} value={a.score?.name || ''} onChange={(e) => set({ score: { name: e.target.value, value: a.score?.value || '' } })} /><input className="field !w-24" placeholder="value" value={a.score?.value || ''} onChange={(e) => set({ score: { name: a.score?.name || '', value: e.target.value } })} /></div>
          <datalist id="score-list">{SCORES.map((s) => <option key={s} value={s} />)}</datalist>
          {pre.score && !a.score?.name && <button type="button" className="mt-1 text-xs font-bold text-teal-700" onClick={() => set({ score: { name: pre.score!, value: '' } })}>Use {pre.score}</button>}</div>}
        {showSec('surgery') && <div><span className="lbl">Surgery done (for POD)</span>
          <div className="flex gap-2"><input type="date" className="field !w-40" value={a.surgery?.date || ''} onChange={(e) => set({ surgery: { what: a.surgery?.what || '', date: e.target.value } })} /><input className="field" placeholder="e.g. ORIF DR plate" value={a.surgery?.what || ''} onChange={(e) => set({ surgery: { date: a.surgery?.date || '', what: e.target.value } })} /></div>
          <input className="field mt-2" placeholder="Implant (optional) e.g. 3.5 mm LCP, 6 holes" value={a.surgery?.implant || ''} onChange={(e) => set({ surgery: { date: a.surgery?.date || '', what: a.surgery?.what || '', implant: e.target.value } })} />
          {prevSurg && <button type="button" className="mt-1 text-xs font-bold text-teal-700" onClick={() => set({ surgery: prevSurg })}>Same as before: {prevSurg.what || 'surgery'} {prevSurg.date ? `(${prevSurg.date})` : ''} · tap to use</button>}
          {a.surgery && (a.surgery.what || a.surgery.date) && <div className="mt-1 text-xs font-bold text-slate-600">{surgeryLine(a, at)}</div>}
        </div>}
      </div>

      {hidden.length > 0 && <div className="flex flex-wrap items-center gap-1.5 text-xs"><span className="font-semibold text-slate-400">Add:</span>{hidden.map((k) => <button key={k} type="button" onClick={() => { setMore((m) => [...m, k]); if (k === 'score' && pre.score && !a.score?.name) set({ score: { name: pre.score, value: '' } }); }} className="rounded-full border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-600">+ {LBL[k]}{k === 'score' && pre.score ? ` (${pre.score})` : ''}</button>)}</div>}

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
