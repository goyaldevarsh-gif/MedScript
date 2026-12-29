import { useState } from 'react';
import { accountContinue, googleStep1, googleStep2 } from '../lib/account';
import type { AppSettings } from '../lib/types';
import { Btn, Field } from './ui';

/** The one login: email + password. New email creates everything, existing email signs in. */
export default function AccountForm({ s, onDone }: { s: AppSettings; onDone?: () => void }) {
  const clinic0 = (s.clinics.find((c) => c.id === s.defaultClinicId) || s.clinics[0])?.name || '';
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [clinic, setClinic] = useState(clinic0);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [pend, setPend] = useState('');
  async function go() {
    setBusy(true); setErr('');
    try { await accountContinue(email, pw, clinic, s.doctor.fullName || ''); setPw(''); onDone?.(); }
    catch (e) { setErr((e as Error).message || 'Something went wrong.'); }
    setBusy(false);
  }
  async function google() {
    setBusy(true); setErr('');
    try {
      const em = pend || await googleStep1(); setPend(em);
      await googleStep2(em, clinic, s.doctor.fullName || ''); setPend(''); onDone?.();
    } catch (e) {
      const m = (e as Error).message;
      setErr(m === 'popup-blocked' ? 'One more tap: press the Google button again to finish.' : m || 'Something went wrong.');
    }
    setBusy(false);
  }
  return (
    <div className="space-y-3">
      <button type="button" disabled={busy} onClick={google} className="flex w-full items-center justify-center gap-3 rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-[15px] font-bold text-slate-800 disabled:opacity-50">
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
        {pend ? 'Finish with Google' : 'Continue with Google'}
      </button>
      <div className="flex items-center gap-3 text-xs font-bold text-slate-400"><span className="h-px flex-1 bg-slate-200" />or use email<span className="h-px flex-1 bg-slate-200" /></div>
      <Field label="Email"><input className="field" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password (6+ characters)"><input className="field" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      <Field label="Clinic name (for new accounts)"><input className="field" value={clinic} onChange={(e) => setClinic(e.target.value)} /></Field>
      {err && <div className="text-sm font-bold text-red-700">{err}</div>}
      <Btn disabled={busy || !email.trim() || pw.length < 6} onClick={go}>{busy ? 'Please wait…' : 'Continue'}</Btn>
      <p className="text-xs text-slate-500">New here? Enter any email and a password and your account is created. Already have one? The same button signs you in. One account covers backup, devices and appointments.</p>
      <p className="text-xs text-slate-500">By continuing you agree to the <a className="font-bold underline" href="https://medscript.co.in/privacy.html" target="_blank" rel="noopener noreferrer">Privacy and terms</a>.</p>
    </div>
  );
}
