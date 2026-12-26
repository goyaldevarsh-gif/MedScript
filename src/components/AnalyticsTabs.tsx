import { NavLink } from 'react-router-dom';
import { cx } from '../lib/util';

/** Analytics and Reports share one menu entry; these two tabs switch between them. */
export default function AnalyticsTabs() {
  const t = ({ isActive }: { isActive: boolean }) => cx('flex-1 rounded-lg px-4 py-1.5 text-center text-sm font-extrabold transition', isActive ? 'bg-white text-brand shadow-sm' : 'text-slate-600 hover:text-slate-900');
  return (
    <div className="flex w-full max-w-xs gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Analytics and reports">
      <NavLink to="/analytics" className={t}>Analytics</NavLink>
      <NavLink to="/reports" className={t}>Reports</NavLink>
    </div>
  );
}
