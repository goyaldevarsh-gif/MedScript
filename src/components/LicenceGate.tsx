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
  if (st.state === 'trial' && (st.days ?? 99) <= 7) return (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm font-bold text-amber-900">Free trial: {st.days} day{st.days === 1 ? '' : 's'} left. <a className="underline" href={PAY.monthly} target="_blank" rel="noopener">Pay ₹299/month</a> or <a className="underline" href={PAY.yearly} target="_blank" rel="noopener">₹2,999/year</a> with the email you sign in with.</div>
  );
  return null;
}
