import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FilePlus2, Users, Layers, Settings as Cog, Plus, WifiOff, ChevronLeft, Menu, X, Receipt, Boxes, BarChart3, TrendingUp, SlidersHorizontal, QrCode, LifeBuoy, BookOpen, ChevronDown, CalendarDays, Search } from 'lucide-react';
import { Logo, Mark } from './Logo';
import { cx } from '../lib/util';
import { useOnline, useUpdate } from '../lib/pwa';
import { useSettings, switchDoctor } from '../lib/db';
import DeskSync from './DeskSync';
import SpecialtyPrompt from './SpecialtyPicker';
import SetupWizard, { useWizardGate } from './SetupWizard';
import FlowTour from './onboarding/FlowTour';
import { useEffect, useState } from 'react';
import { useCustomAdvice } from '../lib/masters';
import { setCustomHi } from '../data/advice';
import { flushOv } from '../lib/ovsync';
import { startSync, stopSync } from '../lib/sync';
import { useLicence } from '../lib/licence';
import LicenceGate, { TrialStrip } from './LicenceGate';
import { db } from '../lib/db';
import GlobalSearch from './GlobalSearch';
import WhatsNew from './WhatsNew';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/new', label: 'New Prescription', short: 'New Rx', icon: FilePlus2 },
  { to: '/appointments', label: 'Appointments', icon: CalendarDays },
  { to: '/patients', label: 'Patients', icon: Users },
  { to: '/bills', label: 'Billing', icon: Receipt },
  { to: '/analytics', label: 'Analytics & reports', icon: TrendingUp },
  { to: '/booking', label: 'Booking link & QR', icon: QrCode },
  { to: '/masters', label: 'Masters', icon: SlidersHorizontal },
  { to: '/stock', label: 'Stock', icon: Boxes },
  { to: '/templates', label: 'My Templates', short: 'Templates', icon: Layers },
  { to: '/settings', label: 'Settings', icon: Cog },
  { to: '/guide', label: 'User guide', icon: BookOpen },
  { to: '/help', label: 'Help & support', icon: LifeBuoy },
];

/** Menu sections: what he uses all day, money, then set-up. */
const GROUPS: { title: string; tos: string[] }[] = [
  { title: 'Clinic', tos: ['/', '/new', '/appointments', '/patients'] },
  { title: 'Money & stock', tos: ['/bills', '/analytics', '/stock'] },
  { title: 'Set up', tos: ['/booking', '/masters', '/templates', '/settings', '/guide', '/help'] },
];
const groupedNav = (apptOn = true) => GROUPS.map((g) => ({ title: g.title, items: g.tos.filter((t) => apptOn || t !== '/appointments').map((t) => NAV.find((n) => n.to === t)).filter(Boolean) as typeof NAV }));

/** Collapsible menu sections. Open/closed is remembered; the section holding the current page is always open. */
function NavGroups({ onGo, pad }: { onGo?: () => void; pad: string }) {
  const { pathname } = useLocation();
  const apptOn = useSettings()?.appointmentsOn !== false;
  const [shut, setShut] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem('ms-navshut') || 'null') || { 'Money & stock': true, 'Set up': true }; } catch { return { 'Money & stock': true, 'Set up': true }; } });
  const toggle = (t: string) => setShut((o) => { const n = { ...o, [t]: !o[t] }; try { localStorage.setItem('ms-navshut', JSON.stringify(n)); } catch { /* ignore */ } return n; });
  const here = (to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(to + '/') || (to === '/analytics' && pathname === '/reports'));
  return (
    <nav className="flex flex-col">
      {groupedNav(apptOn).map((g) => {
        const hasHere = g.items.some((n) => here(n.to)); const isOpen = !shut[g.title] || hasHere;
        return (
          <div key={g.title} className="mb-1">
            <button onClick={() => toggle(g.title)} aria-expanded={isOpen} className="flex w-full items-center justify-between rounded-lg px-3 pb-1 pt-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 hover:text-white">
              {g.title}<ChevronDown size={14} className={cx('transition', isOpen ? '' : '-rotate-90')} />
            </button>
            {isOpen && g.items.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} onClick={onGo}
                className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 text-[14.5px] font-semibold transition', pad, isActive ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white')}>
                <n.icon size={18} /> {n.label}
              </NavLink>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

export default function Layout() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const [find, setFind] = useState(false);
  const customAdvice = useCustomAdvice();
  useEffect(() => setCustomHi(Object.fromEntries(customAdvice.filter((a) => a.hi).map((a) => [a.en, a.hi]))), [customAdvice]);
  useEffect(() => setMenu(false), [pathname]);
  const inBuilder = pathname === '/new' || pathname.startsWith('/rx/');
  useEffect(() => { // shortcuts: Ctrl+K or "/" searches everything, "N" starts a new prescription (not while typing, not inside the prescription page)
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(true); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || inBuilder || document.querySelector('[role=dialog]')) return;
      if (e.key === '/') { e.preventDefault(); setFind(true); }
      else if (e.key.toLowerCase() === 'n') { e.preventDefault(); nav('/new', { state: { t: Date.now() } }); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [inBuilder, nav]);
  const apptOn = useSettings()?.appointmentsOn !== false;
  const BAR = [
    { to: '/patients', label: 'Patients', icon: Users },
    apptOn ? { to: '/appointments', label: 'Appointments', icon: CalendarDays } : { to: '/', label: 'Home', icon: LayoutDashboard },
    { to: '/new', label: 'New Rx', icon: Plus },
    { to: '/bills', label: 'Billing', icon: Receipt },
    { to: '', label: 'More', icon: Menu },
  ];
  const showBar = !inBuilder && !pathname.startsWith('/bill/');
  const online = useOnline();
  const upd = useUpdate();
  const s = useSettings();
  const [wizard, closeWizard] = useWizardGate();
  const [tour, setTour] = useState(false);
  const seenTour = () => { try { return localStorage.getItem('ms-tour-seen') === '1'; } catch { return true; } };
  const endTour = () => { try { localStorage.setItem('ms-tour-seen', '1'); } catch { /* ignore */ } setTour(false); };
  useEffect(() => { const f = () => setTour(true); window.addEventListener('ms-tour', f); return () => window.removeEventListener('ms-tour', f); }, []);
  const [lic, recheckLic] = useLicence();
  const doc = s?.doctor.fullName;
  const ovEmail = s?.ovEmail;
  useEffect(() => { // one-off tidy: drop empty drafts (no medicines) left behind by older versions
    db.prescriptions.where('status').equals('draft').filter((r) => !r.items.length && Date.now() - r.updatedAt > 120000).delete().catch(() => {});
  }, []);
  useEffect(() => {
    if (!ovEmail) return;
    flushOv(ovEmail);
    startSync(ovEmail);
    const f = () => flushOv(ovEmail);
    window.addEventListener('online', f);
    return () => window.removeEventListener('online', f);
  }, [ovEmail, online]);
  return (
    <div className="flex h-full">
      <LicenceGate st={lic} recheck={recheckLic} />
      {wizard === false && <SpecialtyPrompt />}
      {wizard === true && <SetupWizard onClose={() => { closeWizard(); if (!seenTour()) setTour(true); }} />}
      {tour && <FlowTour onClose={endTour} cta={seenTour() ? 'Done' : 'Start using MedScript'} />}
      {upd.available && (
        <div className="fixed inset-x-3 top-3 z-[100] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-navy px-4 py-3 text-white shadow-2xl">
          <div className="flex-1 text-sm"><div className="font-extrabold">New version available</div><div className="text-xs text-slate-300">Your data and drafts stay safe.</div></div>
          <button onClick={upd.apply} className="rounded-xl bg-brand px-4 py-2 text-sm font-extrabold hover:bg-brand-600">Update now</button>
        </div>
      )}
      {/* Sidebar */}
      <aside className="scroll-thin hidden h-full w-64 shrink-0 flex-col overflow-y-auto bg-navy p-4 text-white md:flex">
        <div className="relative"><Logo light className="px-2 py-3" tagline /><div className="absolute right-0 top-1"><WhatsNew dark className="h-8 w-8 rounded-full text-slate-300 hover:bg-white/10" /></div></div>
        <button onClick={() => nav('/new')} className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-[15px] font-bold shadow-lg shadow-brand/30 transition hover:bg-brand-600 active:scale-[.98]">
          <Plus size={18} /> New Prescription
        </button>
        <button onClick={() => setFind(true)} className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-left text-sm font-semibold text-slate-300 transition hover:bg-white/15">
          <Search size={16} /> <span className="flex-1">Search</span><kbd className="rounded bg-white/10 px-1.5 text-[10px] font-bold">Ctrl K</kbd>
        </button>
        <div className="mt-3"><NavGroups pad="py-2" /></div>
        <div className="mt-auto shrink-0 rounded-xl bg-white/10 p-3 text-xs text-slate-200">
          <div className="truncate font-bold text-white">{doc ? (/^dr/i.test(doc) ? doc : 'Dr. ' + doc) : 'Doctor profile not set'}</div>
          {(s?.bench?.length || 0) > 0 && (
            <select aria-label="Switch doctor" className="mt-1.5 w-full rounded-lg border-0 bg-white/15 px-2 py-1 text-xs font-bold text-white" value="" onChange={(e) => { if (e.target.value) switchDoctor(e.target.value); }}>
              <option value="" className="text-slate-900">Switch doctor…</option>
              {s!.bench!.map((b) => <option key={b.id} value={b.id} className="text-slate-900">{b.doctor.fullName ? (/^dr/i.test(b.doctor.fullName) ? b.doctor.fullName : 'Dr. ' + b.doctor.fullName) : 'Doctor (name not set)'}</option>)}
            </select>)}
          <div className="mt-0.5 text-slate-300">{online ? 'Works offline · data stored on this device' : 'Offline mode · data is safe on this device'}</div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TrialStrip st={lic} />
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 md:hidden">
          <div className="flex items-center gap-2">
 {!inBuilder && <button aria-label="Menu" onClick={() => setMenu(true)} className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full text-slate-700 active:bg-slate-100"><Menu size={22} /></button>}
            {inBuilder && <button aria-label="Back to dashboard" onClick={() => nav('/')} className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full text-slate-700 active:bg-slate-100"><ChevronLeft size={24} /></button>}
            <button aria-label="Home" onClick={() => nav('/')} className="flex items-center gap-2"><Mark className="h-7 w-auto" /><span className="text-lg font-extrabold">MedScript</span></button>
          </div>
          <div className="flex items-center gap-2">
          <button aria-label="Search" onClick={() => setFind(true)} className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 active:bg-slate-100"><Search size={20} /></button>
          <WhatsNew className="h-9 w-9 rounded-full text-slate-700 active:bg-slate-100" />
          {!online && <span className="flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800"><WifiOff size={13} /> Offline</span>}
          </div>
        </header>
        <DeskSync />
        <main className={cx('scroll-thin min-h-0 flex-1 overflow-y-auto md:pb-6', showBar ? 'pb-20' : 'pb-4')}><Outlet /></main>
        {showBar && (
          <nav aria-label="Main" className="safe-b grid shrink-0 grid-cols-5 border-t border-slate-200 bg-white md:hidden">
            {BAR.map((b) => b.to === '' ? (
              <button key="more" onClick={() => setMenu(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold text-slate-500 active:bg-slate-100"><Menu size={21} />More</button>
            ) : b.to === '/new' ? (
              <NavLink key={b.to} to={b.to} className="flex flex-col items-center gap-0.5 py-1 text-[11px] font-extrabold text-brand"><span className="-mt-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand text-white shadow-lg shadow-brand/30"><Plus size={22} /></span>New Rx</NavLink>
            ) : (
              <NavLink key={b.to} to={b.to} end={b.to === '/'} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold active:bg-slate-100', isActive ? 'text-brand' : 'text-slate-500')}><b.icon size={21} />{b.label}</NavLink>
            ))}
          </nav>
        )}
        {find && <GlobalSearch onClose={() => setFind(false)} />}
        {menu && (
          <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-label="Menu">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMenu(false)} />
            <aside className="safe-b scroll-thin absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col overflow-y-auto bg-navy p-4 text-white shadow-2xl">
              <div className="flex items-center justify-between"><Logo light className="px-2 py-2" /><button aria-label="Close menu" onClick={() => setMenu(false)} className="rounded-full p-2 active:bg-white/10"><X size={20} /></button></div>
              <div className="mt-2"><NavGroups pad="py-2.5" onGo={() => setMenu(false)} /></div>
              <div className="mt-auto rounded-xl bg-white/10 p-3 text-xs text-slate-200"><div className="truncate font-bold text-white">{doc ? (/^dr/i.test(doc) ? doc : 'Dr. ' + doc) : 'Doctor profile not set'}</div></div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
