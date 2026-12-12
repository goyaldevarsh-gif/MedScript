import type { ReactNode } from 'react';
import { FileText, Receipt, ShieldCheck } from 'lucide-react';
import { Logo, Mark } from './Logo';
import SampleRx from './SampleRx';
import { TRIAL_DAYS } from '../lib/licence';

const POINTS = [
  { Icon: FileText, t: 'Prescriptions that look professional', d: 'Your name, clinic, signature and stamp on every page. Print or send on WhatsApp.' },
  { Icon: Receipt, t: 'Bills, stock and follow-ups in one app', d: 'Invoices, medicine stock, appointments and follow-up reminders. No extra software.' },
  { Icon: ShieldCheck, t: 'One login, your data stays yours', d: 'Works on all your devices. Backup and restore are built in.' },
];

/** First screen a new doctor sees: the pitch on the left (top on phones), the sign-in form on the right (below on phones). */
export default function Welcome({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[200] overflow-y-auto bg-slate-50 md:flex">
      <section className="relative overflow-hidden bg-navy px-6 pb-9 pt-7 text-white md:flex md:w-[46%] md:max-w-xl md:flex-col md:justify-center md:px-12 md:py-12">
        <Mark white className="pointer-events-none absolute -right-10 -top-6 h-56 w-auto opacity-[.07] md:-right-16 md:top-auto md:bottom-[-3rem] md:h-80" />
        <Logo light className="relative" />
        <h1 className="relative mt-7 text-[28px] font-extrabold leading-[1.15] tracking-tight md:text-4xl">A prescription, ready<br className="hidden md:block" /> in under a minute.</h1>
        <p className="relative mt-3 max-w-md text-[15px] font-medium leading-relaxed text-slate-300">Built for busy OPDs, with orthopaedic templates and advice that are ready to use from day one.</p>
        <ul className="relative mt-6 space-y-4">
          {POINTS.map(({ Icon, t, d }) => (
            <li key={t} className="flex gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-teal-200"><Icon size={18} /></span>
              <div><div className="text-[15px] font-extrabold">{t}</div><div className="text-[13px] font-medium leading-snug text-slate-300">{d}</div></div>
            </li>
          ))}
        </ul>
        <div className="relative mt-7 text-navy">
          <SampleRx label="See a sample prescription" className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20" />
        </div>
      </section>
      <section className="flex-1 px-5 py-7 md:flex md:items-center md:justify-center md:py-10">
        <div className="mx-auto w-full max-w-md space-y-4">
          <div>
            <h2 className="text-2xl font-extrabold text-navy">Start your {TRIAL_DAYS}-day free trial</h2>
            <p className="mt-1 text-sm font-medium text-slate-600">No payment now. Sign in with Google or an email and password to begin. Setup takes about 2 minutes.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">{children}</div>
          <p className="text-center text-xs font-medium text-slate-500">Questions? support@medscript.co.in</p>
        </div>
      </section>
    </div>
  );
}
