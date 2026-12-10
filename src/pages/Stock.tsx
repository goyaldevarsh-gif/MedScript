import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Trash2 } from 'lucide-react';
import { db } from '../lib/db';
import { Btn } from '../components/ui';
import { uid, cx } from '../lib/util';

export interface StockItem { id: string; name: string; qty: number; low: number; /** selling price, used when the item is added to a bill */ price?: number }
const KEY = 'stock';
const PRESETS = ['Crepe bandage', 'Arm sling', 'Knee brace', 'Cervical collar', 'LS belt', 'Wrist splint', 'Ankle brace', 'POP roll', 'Elastic knee cap', 'Crutches', 'Walker', 'Cock-up splint'];
export const useStock = () => useLiveQuery(async () => ((await db.settings.get(KEY))?.value as StockItem[]) || [], []) || [];
const save = (l: StockItem[]) => db.settings.put({ key: KEY, value: l });

/** Simple "idea of stock" for splints, braces, bandages. Just counts; nothing else in the app depends on it. */
export default function Stock() {
  const list = useStock();
  const [name, setName] = useState('');
  const add = (n: string) => { const t = n.trim(); if (!t || list.some((x) => x.name.toLowerCase() === t.toLowerCase())) return; save([...list, { id: uid(), name: t, qty: 0, low: 2 }]); setName(''); };
  const bump = (id: string, d: number) => save(list.map((x) => (x.id === id ? { ...x, qty: Math.max(0, x.qty + d) } : x)));
  const lowCount = list.filter((x) => x.qty <= x.low).length;
  return (
    <div className="mx-auto max-w-2xl space-y-3 p-3 pb-24">
      <div className="flex items-center gap-2"><Link to="/settings" aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full"><ArrowLeft size={20} /></Link><h1 className="text-lg font-extrabold">Stock (splints, braces, bandages)</h1></div>
      {lowCount > 0 && <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900">{lowCount} item{lowCount > 1 ? 's' : ''} low or finished</div>}
      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {list.length === 0 && <div className="p-4 text-sm text-slate-500">Nothing added yet. Tap a name below to start.</div>}
        {list.map((x) => (
          <div key={x.id} className="flex items-center gap-2 p-2.5">
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-extrabold">{x.name}</div>
              <label className="text-[11px] font-semibold text-slate-500">low at <input type="number" min={0} className="field !inline-block !w-14 !px-1 !py-0.5 text-center" value={x.low} onChange={(e) => save(list.map((y) => (y.id === x.id ? { ...y, low: Math.max(0, +e.target.value || 0) } : y)))} /></label></div>
            <input type="number" min={0} aria-label={`price ${x.name}`} placeholder="₹ price" className="field !w-20 !px-1.5 !py-1 text-center" value={x.price ?? ''} onChange={(e) => save(list.map((y) => (y.id === x.id ? { ...y, price: e.target.value === '' ? undefined : Math.max(0, +e.target.value) } : y)))} />
            <button type="button" aria-label={`less ${x.name}`} className="h-9 w-9 rounded-lg border border-slate-200" onClick={() => bump(x.id, -1)}><Minus size={16} className="mx-auto" /></button>
            <span className={cx('w-10 text-center text-lg font-extrabold', x.qty <= x.low && 'text-rose-600')}>{x.qty}</span>
            <button type="button" aria-label={`more ${x.name}`} className="h-9 w-9 rounded-lg border border-slate-200" onClick={() => bump(x.id, 1)}><Plus size={16} className="mx-auto" /></button>
            <button type="button" aria-label={`remove ${x.name}`} className="p-2 text-slate-400" onClick={() => confirm(`Remove ${x.name}?`) && save(list.filter((y) => y.id !== x.id))}><Trash2 size={16} /></button>
          </div>))}
      </div>
      <div className="flex gap-2"><input className="field" placeholder="Add item (e.g. Tennis elbow band)" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add(name)} /><Btn onClick={() => add(name)} disabled={!name.trim()}>Add</Btn></div>
      <div className="flex flex-wrap gap-1.5">{PRESETS.filter((p) => !list.some((x) => x.name === p)).map((p) => <button key={p} type="button" onClick={() => add(p)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600">+ {p}</button>)}</div>
    </div>
  );
}
