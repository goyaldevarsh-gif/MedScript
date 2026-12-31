import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { LATEST_NEWS, WHATS_NEW, fmtNewsDate } from '../data/whatsNew';
import { cx } from '../lib/util';

const KEY = 'ms-whatsnew-seen';
const read = () => { try { return localStorage.getItem(KEY) || ''; } catch { return LATEST_NEWS; } };

/* Bell with an unread dot. Opens a panel listing every release by date. */
export default function WhatsNew({ className, label, dark }: { className?: string; label?: boolean; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(read); const btn = useRef<HTMLButtonElement>(null);
  const unread = seen !== LATEST_NEWS;
  const markSeen = () => { try { localStorage.setItem(KEY, LATEST_NEWS); } catch { /* ignore */ } window.dispatchEvent(new Event('ms-whatsnew-seen')); };
  const show = () => { setOpen(true); markSeen(); };
  // the dashboard teaser asks for the list: only the bell that is on screen answers
  useEffect(() => { const f = () => { if (btn.current && btn.current.offsetParent !== null) show(); }; window.addEventListener('ms-whatsnew-open', f); return () => window.removeEventListener('ms-whatsnew-open', f); }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => setSeen(LATEST_NEWS); window.addEventListener('ms-whatsnew-seen', f); return () => window.removeEventListener('ms-whatsnew-seen', f); }, []);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && close(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { setOpen(false); setSeen(LATEST_NEWS); };
  return (
    <>
      <button ref={btn} aria-label={unread ? "What's new (new updates)" : "What's new"} onClick={show} className={cx('relative flex items-center justify-center', className)}>
        <Bell size={label ? 16 : 20} />
        {label && <span className="ml-2 flex-1 text-left">What's new</span>}
        {unread && <span className={cx('absolute h-2.5 w-2.5 rounded-full bg-rose-500 ring-2', label || dark ? 'right-1.5 top-1.5 ring-navy' : 'right-1.5 top-1.5 ring-white')} />}
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] flex justify-end bg-black/40" onClick={close} role="dialog" aria-label="What's new">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div><div className="text-lg font-extrabold text-navy">What's new</div><div className="text-xs font-semibold text-slate-500">Latest updates to MedScript</div></div>
              <button onClick={close} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"><X size={20} /></button>
            </div>
            <div className="scroll-thin flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {WHATS_NEW.map((n, i) => (
                <section key={n.id} className="relative border-l-2 border-slate-200 pl-4">
                  <span className={cx('absolute -left-[7px] top-1 h-3 w-3 rounded-full', i === 0 ? 'bg-brand' : 'bg-slate-300')} />
                  <div className="flex items-center gap-2"><span className="text-xs font-bold text-slate-500">{fmtNewsDate(n.date)}</span>{i === 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-extrabold text-white">Latest</span>}</div>
                  <h3 className="mt-0.5 text-[15px] font-extrabold text-navy">{n.title}</h3>
                  <ul className="mt-1.5 space-y-1.5">{n.items.map((t) => <li key={t} className="text-sm font-medium leading-snug text-slate-700">• {t}</li>)}</ul>
                </section>))}
            </div>
          </div>
        </div>)}
    </>
  );
}
