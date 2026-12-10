import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Trash2 } from 'lucide-react';
import { db } from '../lib/db';
import { Btn, Card } from '../components/ui';
import { CATS, catLabel, priceKey, type Prices } from '../lib/billing';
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

function Fees() {
  const prices = (useLiveQuery(async () => ((await db.settings.get('prices'))?.value || {}) as Prices, []) || {}) as Prices;
  const names = (useLiveQuery(async () => ((await db.settings.get('pricenames'))?.value || {}) as Record<string, string>, []) || {}) as Record<string, string>;
  const [cat, setCat] = useState<InvCat>('opd'); const [name, setName] = useState(''); const [rate, setRate] = useState('');
  const rows = Object.entries(prices).map(([k, v]) => { const c = k.split(':')[0] as InvCat; const raw = k.slice(c.length + 1); return { k, c, n: names[k] || raw.charAt(0).toUpperCase() + raw.slice(1), v }; }).sort((a, b) => a.c.localeCompare(b.c) || a.n.localeCompare(b.n));
  const setP = async (k: string, v: number | null, n?: string) => { const p = { ...prices }; const nm = { ...names }; if (v === null) { delete p[k]; delete nm[k]; } else { p[k] = v; if (n) nm[k] = n; } await db.settings.put({ key: 'prices', value: p }); await db.settings.put({ key: 'pricenames', value: nm }); };
  return (
    <Card className="space-y-3 p-3">
      <p className="text-xs text-slate-500">Rates fill in by themselves when you make a bill. Edit them here, or add a new one in advance.</p>
      {CATS.map((c) => { const r = rows.filter((x) => x.c === c.k); return r.length ? (
        <div key={c.k}><div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">{c.l}</div>
          {r.map((x) => <div key={x.k} className="flex items-center gap-2 border-b border-slate-100 py-1.5"><span className="min-w-0 flex-1 truncate text-sm font-bold">{x.n}</span>
            <span className="text-slate-400">₹</span><input type="number" min={0} className="field !w-24 text-right" defaultValue={x.v} onBlur={(e) => +e.target.value > 0 && +e.target.value !== x.v && setP(x.k, +e.target.value, x.n)} />
            <button aria-label={`Remove ${x.n}`} className="p-1.5 text-slate-400" onClick={() => setP(x.k, null)}><Trash2 size={15} /></button></div>)}
        </div>) : null; })}
      {!rows.length && <div className="text-sm text-slate-500">Nothing yet. Add your usual fees below, or just make a bill.</div>}
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2">
        <select className="field !w-auto" value={cat} onChange={(e) => setCat(e.target.value as InvCat)}>{CATS.map((c) => <option key={c.k} value={c.k}>{c.l}</option>)}</select>
        <input className="field !w-44" placeholder="Name e.g. OPD follow-up" value={name} onChange={(e) => setName(e.target.value)} />
        <input type="number" min={0} className="field !w-24" placeholder="₹ rate" value={rate} onChange={(e) => setRate(e.target.value)} />
        <Btn size="sm" disabled={!name.trim() || !+rate} onClick={async () => { await setP(priceKey(cat, name), +rate, name.trim()); setName(''); setRate(''); }}>Add {catLabel(cat).toLowerCase()}</Btn>
      </div>
      <p className="text-[11px] text-slate-400">Tip: "OPD consultation (new)" and "OPD follow-up" are used automatically for the OPD fee on every bill.</p>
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
