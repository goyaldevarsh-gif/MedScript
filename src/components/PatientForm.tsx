import AgeInput, { DobInput } from './AgeInput';
import { ageOnDate } from '../lib/age';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Patient } from '../lib/types';
import { Btn, Chip, Field, Modal, ModalFooter } from './ui';
import { blankPatient } from '../lib/defaults';
import { db, upsertPatient } from '../lib/db';
import { findSimilar } from '../lib/dupes';
import { ageNow, fmtAge } from '../lib/age';
import { hasWaNumber, openWhatsApp } from '../lib/share';
import { welcomeFor } from '../lib/booklink';
import TemplatePicker from './TemplatePicker';
import { LayoutTemplate, X } from 'lucide-react';

export default function PatientForm({ initial, onClose, onSaved }: { initial?: Patient; onClose: () => void; onSaved: (p: Patient, templateId?: string) => void }) {
  const [p, setP] = useState<Patient>(initial || blankPatient());
  const [tpl, setTpl] = useState<{ id: string; name: string } | null>(null);
  const [pick, setPick] = useState(false);
  const [welcome, setWelcomeOn] = useState(() => { try { return localStorage.getItem('ms-welcome') !== '0'; } catch { return true; } });
  const [err, setErr] = useState<Record<string, string>>({});
  const nav = useNavigate();
  const [dups, setDups] = useState<{ list: { p: Patient; why: 'phone' | 'name' }[]; withRx: boolean } | null>(null);
  const set = (x: Partial<Patient>) => { setDups(null); setP({ ...p, ...x }); };
  async function save(withRx = false, asNew = false) {
    const e: Record<string, string> = {};
    if (!p.name.trim()) e.name = 'Name is required';
    if (p.age && (isNaN(Number(p.age)) || Number(p.age) < 0 || Number(p.age) > 120)) e.age = 'Enter a valid age';
    if (p.phone && p.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter a 10-digit mobile number';
    if (p.weight && (isNaN(Number(p.weight)) || Number(p.weight) <= 0)) e.weight = 'Enter weight in kg';
    setErr(e);
    if (Object.keys(e).length) return;
    if (!initial && !asNew) { const list = findSimilar(await db.patients.toArray(), p); if (list.length) { setDups({ list, withRx }); return; } }
    const saved = await upsertPatient({ ...p, name: p.name.trim() });
    if (!initial && welcome && hasWaNumber(saved.phone || '')) openWhatsApp(saved.phone || '', await welcomeFor(saved));
    onSaved(saved, withRx ? tpl?.id || '' : undefined);
  }
  const E = ({ k }: { k: string }) => (err[k] ? <span className="mt-1 block text-xs font-semibold text-danger">{err[k]}</span> : null);
  return (
    <Modal title={initial ? 'Edit patient' : 'New patient'} onClose={onClose} footer={dups ? <ModalFooter><Btn variant="secondary" onClick={() => setDups(null)}>Go back</Btn><Btn onClick={() => save(dups.withRx, true)}>Save as a new patient</Btn></ModalFooter> : <ModalFooter><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn variant={initial ? 'primary' : 'secondary'} onClick={() => save(false)}>Save patient</Btn>{!initial && <Btn onClick={() => save(true)}>Save & prescribe</Btn>}</ModalFooter>}>
      <div className="space-y-3">
        {dups && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3" role="alert">
            <div className="text-sm font-extrabold text-amber-900">Is this patient already in your list?</div>
            <p className="mt-0.5 text-xs font-medium text-amber-800">{dups.list.some((d) => d.why === 'phone') ? 'Someone with the same mobile number is saved.' : 'Someone with the same name is saved.'} Open them to keep all visits in one place, or save a new patient if this is a different person.</p>
            <div className="mt-2 space-y-1.5">{dups.list.map(({ p: x, why }) => (
              <div key={x.id} className="flex items-center gap-2 rounded-lg bg-white p-2">
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-extrabold">{x.name}</div><div className="truncate text-xs text-slate-500">{x.pid} · {fmtAge(ageNow(x).age, ageNow(x).ageUnit).toUpperCase()} · {x.sex || '—'}{x.phone && ` · ${x.phone}`} · {why === 'phone' ? 'same mobile' : 'same name'}</div></div>
                <Btn size="sm" onClick={() => { onClose(); nav(`/patients/${x.id}`); }}>Open</Btn>
              </div>))}</div>
          </div>
        )}
        <Field label="Patient name *"><input autoFocus className="field" value={p.name} onChange={(e) => set({ name: e.target.value })} /><E k="name" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Age" className="col-span-2"><AgeInput age={p.age} unit={p.ageUnit} onChange={(v) => set({ ...v, dob: undefined })} /><DobInput dob={p.dob} onChange={(dob) => set({ dob, ...(ageOnDate(dob) ?? {}) })} /><E k="age" /></Field>
          <div className="col-span-2"><span className="lbl">Sex</span><div className="flex gap-1.5">{(['Male', 'Female', 'Other'] as const).map((s) => <Chip key={s} className="flex-1 !px-2" active={p.sex === s} onClick={() => set({ sex: s })}>{s}</Chip>)}</div></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone"><input className="field" type="tel" value={p.phone} onChange={(e) => set({ phone: e.target.value })} /><E k="phone" /></Field>
          <Field label="Weight (kg)"><input className="field" type="number" value={p.weight} onChange={(e) => set({ weight: e.target.value })} /><E k="weight" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Locality (optional)"><input className="field" value={p.locality || ''} onChange={(e) => set({ locality: e.target.value })} placeholder="Area or village" /></Field>
          <Field label="Referred by (optional)"><input className="field" value={p.referredBy || ''} onChange={(e) => set({ referredBy: e.target.value })} placeholder="Doctor or source" /></Field>
        </div>
        <Field label="Known allergies"><input className="field" value={p.allergies} onChange={(e) => set({ allergies: e.target.value })} placeholder="e.g. Penicillin" /></Field>
        {!initial && hasWaNumber(p.phone || '') && (
          <label className="flex items-start gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" className="mt-1" checked={welcome} onChange={(e) => { setWelcomeOn(e.target.checked); try { localStorage.setItem('ms-welcome', e.target.checked ? '1' : '0'); } catch { /* ignore */ } }} />
            <span>Open a welcome WhatsApp for this patient after saving<span className="block text-xs font-medium text-slate-500">Message says they are registered, their patient ID and the booking link. You just press send.</span></span></label>
        )}
        {!initial && (
          <div>
            <span className="lbl">Start prescription with a template (optional)</span>
            {tpl ? <div className="flex items-center gap-2"><Chip active>{tpl.name}</Chip><button type="button" className="text-slate-400" onClick={() => setTpl(null)} aria-label="Remove template"><X size={16} /></button></div>
              : <button type="button" className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700 hover:border-brand" onClick={() => setPick(true)}><LayoutTemplate size={15} /> Search templates</button>}
          </div>
        )}
        {pick && <TemplatePicker onClose={() => setPick(false)} onPick={(t) => { setTpl({ id: t.id, name: t.name }); setPick(false); }} />}
        {initial && <div className="text-xs text-slate-500">Patient ID: <b>{p.pid}</b></div>}
      </div>
    </Modal>
  );
}
