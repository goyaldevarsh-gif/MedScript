import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

const read = (k: string, d = false) => { try { const v = localStorage.getItem('ms-c-' + k); return v === null ? d : v === '1'; } catch { return d; } };
/** One slim row (icon, title, count, small preview). Tap to open the list. Remembers open/closed per section. */
export default function Collapse({ id, icon, title, count, preview, tone, action, defaultOpen, children }: { id: string; defaultOpen?: boolean; icon?: ReactNode; title: string; count: number; preview?: string; tone?: 'red' | 'amber'; action?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(() => read(id, !!defaultOpen));
  const toggle = () => { const n = !open; setOpen(n); try { localStorage.setItem('ms-c-' + id, n ? '1' : '0'); } catch { /* ignore */ } };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center gap-1 pr-2">
        <button type="button" onClick={toggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left">
          <span className="text-slate-500">{icon}</span>
          <span className="text-sm font-extrabold">{title}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${tone === 'red' ? 'bg-rose-100 text-rose-700' : tone === 'amber' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>{count}</span>
          {!open && preview && <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-400">{preview}</span>}
          <span className="ml-auto text-slate-400">{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
        </button>
        {open && action}
      </div>
      {open && <div className="space-y-2 border-t border-slate-100 p-3">{children}</div>}
    </div>
  );
}
