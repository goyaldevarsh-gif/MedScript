import { useState } from 'react';
import { Search, Star } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, toggleTemplateFavourite, useSettings } from '../lib/db';
import { isOrtho } from '../lib/defaults';
import type { Template } from '../lib/types';
import { Empty, Modal } from './ui';
import { TemplateIcon } from './TemplateIcon';
import { norm } from '../lib/util';

export default function TemplatePicker({ onClose, onPick }: { onClose: () => void; onPick: (t: Template) => void }) {
  const st = useSettings();
  const list = (useLiveQuery(() => db.templates.toArray(), []) || []).filter((t) => isOrtho(st) || !t.builtIn);
  const [q, setQ] = useState('');
  const f = list.filter((t) => norm(t.name + ' ' + t.clinical.diagnosis).includes(norm(q))).sort((a, b) => Number(b.favourite) - Number(a.favourite) || a.name.localeCompare(b.name));
  return (
    <Modal title="Start from a template" onClose={onClose}>
      <div className="relative mb-3"><Search size={18} className="absolute left-3 top-3 text-slate-400" /><input autoFocus className="field pl-10" placeholder="Search templates" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <p className="mb-3 text-xs text-slate-600">Templates fill diagnosis, examination, investigations and advice. Medicines are never added unless you saved them in your own template. Tap the star on a template to show it in Quick start.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {f.map((t) => (
          <div key={t.id} className="flex items-stretch rounded-xl border border-slate-200 bg-white transition hover:border-brand">
            <button onClick={() => onPick(t)} className="flex min-w-0 flex-1 items-center gap-3 rounded-l-xl p-3 text-left hover:bg-brand-50">
              <TemplateIcon name={t.icon} className="h-9 w-9 shrink-0 rounded-lg bg-brand-50 p-1.5 text-brand" />
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-extrabold">{t.name}</div><div className="truncate text-xs text-slate-500">{t.clinical.diagnosis}{t.items.length ? ` · ${t.items.length} medicines` : ''}</div></div>
            </button>
            <button type="button" aria-label={t.favourite ? `Remove ${t.name} from Quick start` : `Show ${t.name} in Quick start`} title={t.favourite ? 'Shown in Quick start. Tap to remove' : 'Tap to show in Quick start'} onClick={() => toggleTemplateFavourite(t)} className={`rounded-r-xl px-3 hover:bg-amber-50 ${t.favourite ? 'text-amber-500' : 'text-slate-300 hover:text-amber-500'}`}><Star size={17} fill={t.favourite ? 'currentColor' : 'none'} /></button>
          </div>
        ))}
      </div>
      {!f.length && <Empty title="No template found" text="Try a different search, or save your own from any prescription." />}
    </Modal>
  );
}
