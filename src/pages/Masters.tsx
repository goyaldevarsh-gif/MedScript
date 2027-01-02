import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db, updateSettings, useSettings } from '../lib/db';
import { validUpi } from '../lib/upi';
import { Btn, Card } from '../components/ui';
import { CATS, PRESET_FEES, catLabel, clinicKey, priceKey, type Prices } from '../lib/billing';
import { addTests, newId, saveCustomAdvice, savePackages, useCustomAdvice, usePackages } from '../lib/masters';
import type { InvCat } from '../lib/types';
import { cx } from '../lib/util';

type Tab = 'fees' | 'tests' | 'advice';
/** Everything you set once and then reuse: fees, test packages, your own advice lines (with Hindi). */
export default function Masters() {
  const [tab, setTab] = useState<Tab>('fees');
  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4 pb-10">
      <h1 className="text-2xl font-extrabold">Masters</h1>
      <div className="flex gap-1.5">{([['fees', 'Fees & items'], ['tests', 'Test packages'], ['advice', 'My advice lines']] as [Tab, string][]).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('flex-1 rounded-xl border px-2 py-2 text-sm font-bold', tab === k ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600')}>{l}</button>)}</div>
      {tab === 'fees' && <Fees />}{tab === 'tests' && <Tests />}{tab === 'advice' && <Advice />}
    </div>
  );
}

/** two small rules that save time on every bill: free follow-up days, and the clinic's UPI id for pay-by-scan */
function FeeRules() {
  const s = useSettings();
  const [upi, setUpi] = useState<string | null>(null);
  if (!s) return null;
  const shown = upi ?? s.upiId ?? ''; const bad = shown.trim() !== '' && !validUpi(shown);
  return (
    <div className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">
      <label className="block"><span className="text-sm font-extrabold">Free follow-up</span>
        <span className="mt-0.5 block text-xs text-slate-500">A return visit within this many days of the last visit gets no OPD fee on the bill. You can still change any single bill. Leave empty to charge as usual.</span>
        <span className="mt-1.5 flex items-center gap-2"><input type="number" min={0} max={365} inputMode="numeric" className="field !w-24" placeholder="e.g. 7" defaultValue={s.freeFollowUpDays || ''} onBlur={(e) => { const n = Math.max(0, Math.min(365, Math.round(+e.target.value || 0))); if (n !== (s.freeFollowUpDays || 0)) updateSettings((x) => { x.freeFollowUpDays = n; }); }} /> <span className="text-sm font-bold text-slate-500">days</span></span></label>
      <label className="block"><span className="text-sm font-extrabold">UPI ID for payments</span>
        <span className="mt-0.5 block text-xs text-slate-500">Bills then show a QR the patient can scan to pay you directly. Payment goes to your own account; MedScript only makes the QR.</span>
        <input className="field mt-1.5" placeholder="yourname@bank" autoCapitalize="none" autoCorrect="off" value={shown} onChange={(e) => setUpi(e.target.value)} onBlur={() => { const v = shown.trim(); if (v === '' || validUpi(v)) updateSettings((x) => { x.upiId = v; }); }} />
        {bad && <span className="mt-1 block text-xs font-bold text-danger">Check the UPI ID. It looks like name@bank.</span>}</label>
    </div>
  );
}

function Fees() {
  const settings = useSettings();
  const clinics = settings?.clinics || [];
  const [cl, setCl] = useState(''); // '' = common rate for every clinic
  const prices = (useLiveQuery(async () => ((await db.settings.get('prices'))?.value || {}) as Prices, []) || {}) as Prices;
  const names = (useLiveQuery(async () => ((await db.settings.get('pricenames'))?.value || {}) as Record<string, string>, []) || {}) as Record<string, string>;
  const [cat, setCat] = useState<InvCat>('opd'); const [name, setName] = useState(''); const [rate, setRate] = useState('');
  const baseKeys = Object.keys(prices).filter((k) => !k.includes('|'));
  const nice = (k: string, c: string) => names[k] || (() => { const raw = k.slice(c.length + 1); return raw.charAt(0).toUpperCase() + raw.slice(1); })();
  const eff = (k: string) => (cl && prices[clinicKey(cl, k)]) || prices[k] || 0;
  const rows = baseKeys.map((k) => { const c = k.split(':')[0] as InvCat; return { k, c, n: nice(k, c), v: eff(k), own: !!cl && prices[clinicKey(cl, k)] !== undefined }; }).sort((x, y) => x.c.localeCompare(y.c) || x.n.localeCompare(y.n));
  const setP = async (k: string, v: number | null, n?: string) => {
    const p = { ...prices }; const nm = { ...names }; const ck = clinicKey(cl, k);
    if (v === null) { delete p[ck]; if (!cl) delete nm[k]; } else { p[ck] = v; if (n) nm[k] = n; }
    await db.settings.put({ key: 'prices', value: p }); await db.settings.put({ key: 'pricenames', value: nm });
  };
  const presetKeys = new Set(PRESET_FEES.map(([c, n]) => priceKey(c, n)));
  const unpriced = PRESET_FEES.filter(([c, n]) => prices[priceKey(c, n)] === undefined).length;
  const Row = ({ k, n, v, own, tag }: { k: string; n: string; v: number; own: boolean; tag?: string }) => (
    <div key={k + cl + v} className="flex items-center gap-2 border-b border-slate-100 py-1.5">
      {tag && <span className="w-14 shrink-0 text-[9px] font-bold uppercase leading-tight text-slate-400">{tag.split(' ')[0]}</span>}
      <span className="min-w-0 flex-1 text-sm font-bold leading-tight">{n}{own && <span className="ml-1.5 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700">own rate</span>}</span>
      <span className="text-slate-400">₹</span><input type="number" min={0} inputMode="numeric" className="field !w-24 text-right" placeholder="rate" defaultValue={v || ''} onBlur={(e) => +e.target.value > 0 && +e.target.value !== v && setP(k, +e.target.value, n)} />
      <button aria-label={`Clear ${n}`} title={cl ? 'Use the common rate again' : 'Clear'} className="p-1.5 text-slate-400" onClick={() => setP(k, null)}><Trash2 size={15} /></button>
    </div>
  );
  return (
    <Card className="space-y-3 p-3">
      <FeeRules />
      <p className="text-xs text-slate-500">Set your usual rates once. A bill picks them up by itself; you can still change a rate on any single bill.</p>
      {clinics.length > 1 && <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs font-bold text-slate-500">Rates for</span>
        {[{ id: '', name: 'All clinics' }, ...clinics].map((c) => <button key={c.id} onClick={() => setCl(c.id)} className={cx('rounded-full border px-3 py-1 text-xs font-bold', cl === c.id ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600')}>{c.name}</button>)}
        {cl && <span className="w-full text-[11px] text-slate-400">Only rates you change here are different for this clinic. The rest follow "All clinics".</span>}</div>}
      <details className="rounded-xl border border-dashed border-slate-300 p-2" open={unpriced > 0 && !cl}><summary className="cursor-pointer text-sm font-extrabold">Common items{unpriced > 0 ? ` · ${unpriced} still without a rate` : ''}</summary>
        <div className="mt-1">{PRESET_FEES.map(([c, n]) => { const k = priceKey(c, n); return Row({ k, n, v: eff(k), own: !!cl && prices[clinicKey(cl, k)] !== undefined, tag: catLabel(c) }); })}</div>
        <p className="mt-1 text-[11px] text-slate-400">Leave blank what you do not charge. A rate saves when you move to the next box.</p></details>
      {CATS.map((c) => { const r = rows.filter((x) => x.c === c.k && !presetKeys.has(x.k)); return r.length ? (
        <div key={c.k}><div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">{c.l} (yours)</div>
          {r.map((x) => Row({ k: x.k, n: x.n, v: x.v, own: x.own }))}
        </div>) : null; })}
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2">
        <select className="field !w-auto" value={cat} onChange={(e) => setCat(e.target.value as InvCat)}>{CATS.map((c) => <option key={c.k} value={c.k}>{c.l}</option>)}</select>
        <input className="field !w-44" placeholder="Name e.g. Hip spica cast" value={name} onChange={(e) => setName(e.target.value)} />
        <input type="number" min={0} className="field !w-24" placeholder="₹ rate" value={rate} onChange={(e) => setRate(e.target.value)} />
        <Btn size="sm" disabled={!name.trim() || !+rate} onClick={async () => { await setP(priceKey(cat, name), +rate, name.trim()); setName(''); setRate(''); }}>Add {catLabel(cat).toLowerCase()}</Btn>
      </div>
      <p className="text-[11px] text-slate-400">"OPD consultation (new)" and "OPD follow-up" are used automatically for the OPD fee on every bill.</p>
    </Card>
  );
}

function Tests() {
  const list = usePackages(); const [name, setName] = useState(''); const [tests, setTests] = useState('');
  return (
    <Card className="space-y-3 p-3">
      <p className="text-xs text-slate-500">A package is a set of tests you often order together. It shows as one chip under Investigations in the prescription.</p>
      {list.map((p) => <div key={p.id} className="flex items-start gap-2 border-b border-slate-100 py-1.5"><div className="min-w-0 flex-1"><div className="text-sm font-extrabold">{p.name}</div><div className="text-xs text-slate-500">{addTests('', p.tests)}</div></div><button aria-label={`Remove ${p.name}`} className="p-1.5 text-slate-400" onClick={() => savePackages(list.filter((x) => x.id !== p.id))}><Trash2 size={15} /></button></div>)}
      <div className="space-y-2 rounded-xl bg-slate-50 p-2">
        <input className="field" placeholder="Package name e.g. Pre-op work-up" value={name} onChange={(e) => setName(e.target.value)} />
        <textarea className="field min-h-[70px]" placeholder="Tests, separated by commas: CBC, ESR, CRP, HbA1c, ECG" value={tests} onChange={(e) => setTests(e.target.value)} />
        <Btn size="sm" disabled={!name.trim() || !tests.trim()} onClick={() => { savePackages([...list, { id: newId(), name: name.trim(), tests: tests.trim() }]); setName(''); setTests(''); }}>Add package</Btn>
      </div>
    </Card>
  );
}

function Advice() {
  const list = useCustomAdvice(); const [en, setEn] = useState(''); const [hi, setHi] = useState('');
  return (
    <Card className="space-y-3 p-3">
      <p className="text-xs text-slate-500">Your own advice lines. They show as chips in the prescription, and the Hindi version prints when the Rx is in Hindi. The built-in lines already have Hindi.</p>
      {list.map((a) => <div key={a.id} className="flex items-start gap-2 border-b border-slate-100 py-1.5"><div className="min-w-0 flex-1"><div className="text-sm font-bold">{a.en}</div><input className="field mt-1 !py-1 text-sm" placeholder="Hindi (optional)" defaultValue={a.hi} onBlur={(e) => e.target.value !== a.hi && saveCustomAdvice(list.map((x) => (x.id === a.id ? { ...x, hi: e.target.value.trim() } : x)))} /></div>
        <button aria-label="Remove" className="p-1.5 text-slate-400" onClick={() => saveCustomAdvice(list.filter((x) => x.id !== a.id))}><Trash2 size={15} /></button></div>)}
      <div className="space-y-2 rounded-xl bg-slate-50 p-2">
        <input className="field" placeholder="Advice in English" value={en} onChange={(e) => setEn(e.target.value)} />
        <input className="field" placeholder="Hindi (optional)" value={hi} onChange={(e) => setHi(e.target.value)} />
        <Btn size="sm" disabled={!en.trim() || list.some((x) => x.en.toLowerCase() === en.trim().toLowerCase())} onClick={() => { saveCustomAdvice([...list, { id: newId(), en: en.trim(), hi: hi.trim() }]); setEn(''); setHi(''); }}>Add advice line</Btn>
      </div>
    </Card>
  );
}
