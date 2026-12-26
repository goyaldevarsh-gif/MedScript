import { useState } from 'react';
import { composeAge, parseAge } from '../lib/age';
import { toISODate } from '../lib/util';

/** Age as years, months and days: fill any one or a mix (6 y 5 m, 5 m 7 d). Stored as one short string. */
export default function AgeInput({ age, unit, onChange, compact }: { age: string; unit: string; onChange: (v: { age: string; ageUnit: 'Y' | 'M' }) => void; compact?: boolean }) {
  const a = parseAge(age, unit);
  const raw = !a && age ? age : '';
  const [more, setMore] = useState(false);
  const showMore = more || !!(a && (a.m || a.d)) || (a !== null && a.y === 0 && !!age && Number(age) !== 0 && unit === 'M');
  const cell = (k: 'y' | 'm' | 'd', label: string, suffix: string) => (
    <label key={k} className="relative min-w-0 flex-1">
      <input type="number" min="0" inputMode="numeric" className={'field !pr-10 ' + (compact ? '!px-2.5' : '')} value={a && a[k] ? a[k] : ''} placeholder="0" aria-label={label}
        onChange={(e) => onChange(composeAge({ ...(a ?? { y: 0, m: 0, d: 0 }), [k]: e.target.value }))} />
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-extrabold text-slate-400">{suffix}</span>
    </label>
  );
  return <div className="flex items-center gap-1.5" title={raw ? 'Unreadable age: ' + raw : 'Years · months · days'}>{cell('y', 'Years', 'yr')}{showMore ? <>{cell('m', 'Months', 'mo')}{cell('d', 'Days', 'day')}</> : <button type="button" className="shrink-0 rounded-lg border border-slate-200 px-2 py-2 text-[11px] font-bold text-slate-500 hover:bg-slate-50" onClick={() => setMore(true)} aria-label="Add months and days">+ mo / day</button>}</div>;
}

/** optional date of birth: once it is set, the age updates by itself at every later visit.
 *  block = a normal labelled field (prescription builder); default = the small inline line under the age boxes. */
export function DobInput({ dob, onChange, block }: { dob?: string; onChange: (dob: string | undefined) => void; block?: boolean }) {
  const max = toISODate(new Date());
  if (block) {
    return (
      <label className="block">
        <span className="lbl">Date of birth <span className="text-xs font-semibold normal-case text-slate-400">(optional, keeps age updated)</span></span>
        <input type="date" className="field" max={max} value={dob || ''} onChange={(e) => onChange(e.target.value || undefined)} aria-label="Date of birth" />
        {dob && <button type="button" className="mt-1 text-xs font-bold text-slate-500 hover:text-slate-800" onClick={(e) => { e.preventDefault(); onChange(undefined); }}>Clear date of birth</button>}
      </label>
    );
  }
  return (
    <label className="mt-1.5 flex items-center gap-2 text-[11px] font-bold text-slate-500">Date of birth
      <input type="date" className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-700" max={max} value={dob || ''} onChange={(e) => onChange(e.target.value || undefined)} aria-label="Date of birth" />
      {dob && <button type="button" className="text-slate-400 hover:text-slate-700" aria-label="Clear date of birth" onClick={() => onChange(undefined)}>✕</button>}
    </label>
  );
}
