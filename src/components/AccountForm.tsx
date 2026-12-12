import { useState } from 'react';
import { accountContinue } from '../lib/account';
import type { AppSettings } from '../lib/types';
import { Btn, Field } from './ui';

/** The one login: email + password. New email creates everything, existing email signs in. */
export default function AccountForm({ s, onDone }: { s: AppSettings; onDone?: () => void }) {
  const clinic0 = (s.clinics.find((c) => c.id === s.defaultClinicId) || s.clinics[0])?.name || '';
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [clinic, setClinic] = useState(clinic0);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function go() {
    setBusy(true); setErr('');
    try { await accountContinue(email, pw, clinic, s.doctor.fullName || ''); setPw(''); onDone?.(); }
    catch (e) { setErr((e as Error).message || 'Something went wrong.'); }
    setBusy(false);
  }
  return (
    <div className="space-y-3">
      <Field label="Email"><input className="field" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password (6+ characters)"><input className="field" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      <Field label="Clinic name (for new accounts)"><input className="field" value={clinic} onChange={(e) => setClinic(e.target.value)} /></Field>
      {err && <div className="text-sm font-bold text-red-700">{err}</div>}
      <Btn disabled={busy || !email.trim() || pw.length < 6} onClick={go}>{busy ? 'Please wait…' : 'Continue'}</Btn>
      <p className="text-xs text-slate-500">New here? Enter any email and a password and your account is created. Already have one? The same button signs you in. One account covers backup, devices and appointments.</p>
    </div>
  );
}
