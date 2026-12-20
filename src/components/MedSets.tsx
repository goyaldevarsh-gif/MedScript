import { useState } from 'react';
import { BookmarkPlus, X } from 'lucide-react';
import type { MedSet, RxItem } from '../lib/types';
import { Btn, Chip, Field, Modal, useToast } from './ui';
import { updateSettings } from '../lib/db';
import { uid } from '../lib/util';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
/** a saved set is suggested first when its diagnosis words appear in the visit diagnosis */
export const setMatches = (s: MedSet, diagnosis: string) => {
  const a = norm(s.dx || ''); const d = norm(diagnosis);
  return !!a && !!d && (d.includes(a) || a.includes(d));
};
export const cloneItems = (items: RxItem[]): RxItem[] => items.map((i) => ({ ...JSON.parse(JSON.stringify(i)), id: uid(), carried: undefined }));

export default function MedSets({ sets, items, diagnosis, onApply }: { sets: MedSet[]; items: RxItem[]; diagnosis: string; onApply: (items: RxItem[], name: string) => void }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [manage, setManage] = useState(false);
  const ordered = [...sets].sort((a, b) => Number(setMatches(b, diagnosis)) - Number(setMatches(a, diagnosis)) || a.name.localeCompare(b.name));
  async function save() {
    const nm = name.trim(); if (!nm || !items.length) return;
    const set: MedSet = { id: 'ms-' + uid(), name: nm, dx: diagnosis.trim(), items: cloneItems(items) };
    await updateSettings((s) => { s.medSets = [...(s.medSets || []), set]; });
    setSaving(false); setName(''); toast(`Set saved: ${nm}`);
  }
  async function remove(id: string) { await updateSettings((s) => { s.medSets = (s.medSets || []).filter((x) => x.id !== id); }); }
  if (!sets.length && !items.length) return null;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      {sets.length > 0 && <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">My sets</span>}
      {ordered.map((s) => <Chip key={s.id} active={setMatches(s, diagnosis)} tone="teal" className="whitespace-nowrap" title={s.items.map((i) => i.brand || i.generic).join(', ')} onClick={() => onApply(cloneItems(s.items), s.name)}>+ {s.name} ({s.items.length})</Chip>)}
      {items.length > 0 && <button type="button" onClick={() => setSaving(true)} className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50"><BookmarkPlus size={14} /> Save these as a set</button>}
      {sets.length > 0 && <button type="button" onClick={() => setManage(true)} className="text-xs font-bold text-slate-500 underline">Manage</button>}
      {saving && (
        <Modal title="Save medicines as a set" onClose={() => setSaving(false)} footer={<div className="flex gap-2 [&>button]:flex-1 sm:justify-end sm:[&>button]:flex-none"><Btn variant="secondary" onClick={() => setSaving(false)}>Cancel</Btn><Btn onClick={save} disabled={!name.trim()}>Save set</Btn></div>}>
          <div className="space-y-3">
            <Field label="Set name"><input autoFocus className="field" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="e.g. Knee OA routine" /></Field>
            <p className="text-sm text-slate-600">Saves these {items.length} medicine{items.length > 1 ? 's' : ''} with their doses{diagnosis.trim() ? <> and links the set to <b>{diagnosis.trim()}</b>, so it is suggested first for that diagnosis</> : ''}. Check the doses once before you save: they are applied as they are.</p>
          </div>
        </Modal>
      )}
      {manage && (
        <Modal title="My medicine sets" onClose={() => setManage(false)}>
          <div className="space-y-2">
            {sets.map((s) => (
              <div key={s.id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
                <div className="min-w-0 flex-1"><div className="font-extrabold">{s.name}</div>{s.dx && <div className="text-xs font-semibold text-teal">{s.dx}</div>}<div className="mt-0.5 text-xs text-slate-600">{s.items.map((i) => `${i.brand || i.generic} ${i.strength}`.trim()).join(' · ')}</div></div>
                <button className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label={`Delete ${s.name}`} onClick={() => remove(s.id)}><X size={16} /></button>
              </div>
            ))}
            {!sets.length && <p className="text-sm text-slate-500">No sets left.</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}
