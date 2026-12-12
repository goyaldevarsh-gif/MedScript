import { useState } from 'react';
import { useSettings, exportAll } from '../lib/db';
import { PAY, TRIAL_DAYS, type LicState } from '../lib/licence';
import { download } from '../lib/util';
import AccountForm from './AccountForm';
import { Btn } from './ui';

/** Full-screen gate when the doctor has no account yet, or the free month / plan has ended. Otherwise a small trial strip. */
export default function LicenceGate({ st, recheck }: { st: LicState; recheck: () => void }) {
  const s = useSettings();
  if (!s) return null;
  if (st.state === 'signedout') return (
    <div className="fixed inset-0 z-[200] overflow-y-auto bg-white p-5">
      <div className="mx-auto max-w-md space-y-4 py-6">
        <h1 className="text-2xl font-extrabold">Start your {TRIAL_DAYS}-day free trial</h1>
        <p className="text-sm text-slate-600">Sign in with Google, or create an account with an email and a password. No payment now. This one login keeps your data safe, works on all your devices and turns on appointments.</p>
        <AccountForm s={s} onDone={recheck} />
      </div>
    </div>
  );
  if (st.state === 'expired') return (
    <div className="fixed inset-0 z-[200] overflow-y-auto bg-white p-5">
      <div className="mx-auto max-w-md space-y-4 py-6">
        <h1 className="text-2xl font-extrabold">Your plan has ended</h1>
        <p className="text-sm text-slate-600">Choose a plan to keep using MedScript. Your data is safe and nothing has been deleted.</p>
        <a className="block rounded-xl bg-brand px-4 py-3 text-center font-extrabold text-white" href={PAY.monthly} target="_blank" rel="noopener">Pay ₹299 for a month</a>
        <a className="block rounded-xl bg-navy px-4 py-3 text-center font-extrabold text-white" href={PAY.yearly} target="_blank" rel="noopener">Pay ₹2,999 for a year</a>
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">Pay with the same email you sign in with{st.email ? ` (${st.email})` : ''}. Your plan starts within a minute of paying.</div>
        <Btn onClick={recheck}>I have paid, check again</Btn>
        <Btn variant="secondary" onClick={async () => { download(new Blob([JSON.stringify(await exportAll())], { type: 'application/json' }), `MedScript_backup_${new Date().toISOString().slice(0, 10)}.json`); }}>Download my backup</Btn>
        <p className="text-xs text-slate-500">Paid but still locked? Write to support@medscript.co.in with the email you paid with.</p>
      </div>
    </div>
  );
  if (st.state === 'trial') return (
    <div className="bg-slate-100 px-4 py-1.5 text-center text-xs font-semibold text-slate-600">Free trial: {st.days} days left. Your data stays safe on this login.</div>
  );
  return null;
}

/** Small strip in the last week of the free trial. */
export function TrialStrip({ st }: { st: LicState }) {
  const [hide, setHide] = useState(() => { try { return sessionStorage.getItem('ms-trial-hide') === '1'; } catch { return false; } });
  if (st.state !== 'trial' || hide) return null;
  const soon = (st.days ?? 99) <= 7;
  const close = () => { setHide(true); try { sessionStorage.setItem('ms-trial-hide', '1'); } catch { /* ignore */ } };
  return (
    <div role="status" className={'fixed inset-x-3 top-3 z-[90] mx-auto flex max-w-md items-start gap-3 rounded-2xl px-4 py-3 shadow-2xl ' + (soon ? 'bg-amber-100 text-amber-950' : 'bg-navy text-white')}>
      <div className="flex-1 text-sm">
        <div className="font-extrabold">Free trial: {st.days} day{st.days === 1 ? '' : 's'} left</div>
        {soon
          ? <div className="mt-0.5 text-xs font-semibold">Pay with the email you sign in with: <a className="underline" href={PAY.monthly} target="_blank" rel="noopener">₹299/month</a> or <a className="underline" href={PAY.yearly} target="_blank" rel="noopener">₹2,999/year</a>.</div>
          : <div className="mt-0.5 text-xs text-slate-300">Your data stays safe on this login.</div>}
      </div>
      <button aria-label="Close" onClick={close} className="-mr-1 rounded-full px-2 text-lg leading-none opacity-70 hover:opacity-100">×</button>
    </div>
  );
}
