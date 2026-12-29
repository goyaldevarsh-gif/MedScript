import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, ArrowRight, Bone, Building2, ChevronRight, Check, Cloud, Copy, FileSignature, KeyRound, Languages, MessageCircle, Monitor, Palette, QrCode, Smartphone, Sparkles, Stethoscope, Upload, User } from 'lucide-react';
import QRCode from 'qrcode';
import { Mark } from './Logo';
import { db, updateSettings, useSettings } from '../lib/db';
import type { AppSettings } from '../lib/types';
import { SPECIALTIES } from '../lib/defaults';
import { cleanSignature, fileToDataUrl, sealPossible, trimLogo } from '../lib/imaging';
import { chooseSpecialty } from './SpecialtyPicker';
import SignaturePad from './SignaturePad';
import SampleRx from './SampleRx';
import { Btn, Field, useToast } from './ui';
import RxPaper from './onboarding/RxPaper';
import { Confetti, SceneBackup, SceneDesk, SceneLang, SceneRx } from './onboarding/Scenes';
import { RX_COLOURS, RX_STYLES } from '../data/rxLook';
import { driveAutoAvailable, driveAutoConnect } from '../lib/driveAuto';
import { driveMsg } from '../lib/drive';
import { useInstall } from '../lib/pwa';
import AccountForm from './AccountForm';
import { bookLink, bookMessage, DEFAULT_BOOK_BASE, fixBase, guessCqId } from '../pages/Booking';
import { cx } from '../lib/util';

/** Decides ONCE per app start whether the first-run setup shows. ONLY for a brand-new, completely empty profile: never for a doctor who has
 *  any prescription, any saved profile detail (name, registration, phone, clinic, signature), or has finished/skipped it. Latched so it doesn't vanish mid-way. */
export function useWizardGate() {
  const s = useSettings();
  const n = useLiveQuery(() => db.prescriptions.count(), []);
  const [on, setOn] = useState<boolean | undefined>();
  useEffect(() => {
    if (on !== undefined || !s || n === undefined) return;
    const cl = s.clinics[0];
    const untouched = !s.doctor.fullName.trim() && !s.doctor.regNo.trim() && !s.doctor.phone.trim() && !(cl?.name || '').trim() && !s.signature.dataUrl;
    setOn(!s.setupDone && n === 0 && untouched);
  }, [s, n, on]);
  return [on, () => setOn(false)] as const;
}

const ORDER = ['spec', 'you', 'clinic', 'look', 'lang', 'sign', 'acct', 'backup', 'book', 'install', 'done'] as const;
const STEPS: [string, typeof User][] = [['Specialty', Stethoscope], ['About you', User], ['Clinic', Building2], ['Rx look', Palette], ['Language', Languages], ['Signature', FileSignature], ['Account', KeyRound], ['Backup', Cloud], ['Booking', QrCode], ['Install', Smartphone], ['Done', Check]];
const SPEC_ICON = { ortho: Bone, general: Stethoscope, other: Sparkles } as const;
const SLIDES = [
  { Scene: SceneRx, t: 'A prescription, ready in under a minute', d: 'Pick the complaint, tap the medicines, then print it or send it on WhatsApp. Your name, clinic, signature and stamp are on every page.' },
  { Scene: SceneDesk, t: 'Your whole desk in one place', d: 'Appointments, a live queue, bills, medicine stock and follow-up reminders. No extra software to learn.' },
  { Scene: SceneLang, t: 'Prescriptions in English and हिंदी', d: 'Patients get instructions they can read. Switch the language on any prescription, and the advice prints in it.' },
  { Scene: SceneBackup, t: 'Your data stays yours', d: 'Works without internet. Keep a safe copy in your own Google Drive and restore it on any device, any time.' },
];

function Head({ Icon, t, d }: { Icon: typeof User; t: string; d: string }) {
  return (
    <div className="flex items-start gap-3.5">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-600 text-white shadow-md shadow-brand/30"><Icon size={23} /></span>
      <div className="min-w-0"><h1 className="text-2xl font-extrabold leading-tight tracking-tight text-navy">{t}</h1><p className="mt-1 text-sm font-medium leading-relaxed text-slate-600">{d}</p></div>
    </div>
  );
}

export default function SetupWizard({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  const nav = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [slide, setSlide] = useState(0);
  const [intro, setIntro] = useState(true);
  const [pad, setPad] = useState(false);
  const [busy, setBusy] = useState('');
  const [focus, setFocus] = useState<'' | 'doctor' | 'clinic' | 'logo' | 'sign'>('');
  const file = useRef<HTMLInputElement>(null);
  const logoFile = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState('');
  const [d, setD] = useState({ fullName: '', qualifications: '', specialty: '', regNo: '', regCouncil: '', phone: '' });
  const [c, setC] = useState({ name: '', address: '', timings: '', phone: '', whatsapp: '', mapsUrl: '' });
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const inst = useInstall();
  const bookBase = useLiveQuery(async () => fixBase((await db.settings.get('bookbase'))?.value as string), []) || DEFAULT_BOOK_BASE;
  const bookIds = (useLiveQuery(async () => ((await db.settings.get('bookids'))?.value || {}) as Record<string, string>, []) || {}) as Record<string, string>;
  const loaded = useRef(false);
  useEffect(() => { // start from whatever is already saved; never blank it out
    if (!s || loaded.current) return; loaded.current = true;
    const cl = s.clinics.find((x) => x.id === s.defaultClinicId) || s.clinics[0];
    setD({ fullName: s.doctor.fullName, qualifications: s.doctor.qualifications, specialty: s.doctor.specialty, regNo: s.doctor.regNo, regCouncil: s.doctor.regCouncil, phone: s.doctor.phone });
    setC({ name: cl?.name || '', address: cl?.address || '', timings: cl?.timings || '', phone: cl?.phone || '', whatsapp: cl?.whatsapp || '', mapsUrl: cl?.mapsUrl || '' });
  }, [s]);
  const k = ORDER[step];
  const own0 = s?.clinics.find((x) => x.id === s.defaultClinicId) || s?.clinics[0];
  const link = own0 ? bookLink(bookBase, bookIds[own0.id] || guessCqId(own0)) : '';
  const signedIn = !!s?.ovEmail;
  useEffect(() => { if (k !== 'book' || !signedIn || !link) return; let on = true; QRCode.toDataURL(link, { margin: 1, width: 480 }).then((u) => on && setQr(u)).catch(() => {}); return () => { on = false; }; }, [k, signedIn, link]);
  if (!s) return null;

  async function finish() {
    await updateSettings((x) => {
      x.setupDone = true;
      if (!x.specialtyKey) x.specialtyKey = 'ortho';
    });
    onClose();
  }

  if (intro) {
    const S = SLIDES[slide].Scene; const last = slide === SLIDES.length - 1;
    return (
      <div className="fixed inset-0 z-[45] flex flex-col overflow-hidden bg-gradient-to-br from-navy via-navy to-navy-700 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(rgba(255,255,255,.09)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-teal/30 blur-3xl" />
        <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-5 lg:px-8 lg:pt-7">
          <div className="flex items-center gap-2.5"><Mark white className="h-7 w-auto lg:h-8" /><span className="text-lg font-extrabold tracking-tight lg:text-xl">MedScript</span></div>
          <button onClick={() => finish()} className="rounded-lg px-2 py-1 text-sm font-bold text-white/70 underline-offset-2 hover:text-white hover:underline">Skip setup</button>
        </div>
        <div className="relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 items-center px-6 lg:px-8">
          <div key={slide} className="ob-slide grid w-full items-center gap-5 text-center lg:grid-cols-2 lg:gap-16 lg:text-left">
            <div className="flex justify-center lg:order-2"><S /></div>
            <div className="flex flex-col items-center lg:order-1 lg:items-start">
              <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-white/80">{slide + 1} of {SLIDES.length}</span>
              <h1 className="mt-3 max-w-md text-[28px] font-extrabold leading-[1.12] tracking-tight sm:text-[34px] lg:max-w-lg lg:text-[46px]">{SLIDES[slide].t}</h1>
              <p className="mt-3 max-w-md text-[15px] font-medium leading-relaxed text-white/75 lg:mt-4 lg:text-lg">{SLIDES[slide].d}</p>
              <div className="mt-7 hidden w-full max-w-sm items-center gap-2 lg:flex">
                {slide > 0 && <button onClick={() => setSlide(slide - 1)} aria-label="Previous slide" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/25 text-white hover:bg-white/10"><ArrowLeft size={18} /></button>}
                <button onClick={() => (last ? setIntro(false) : setSlide(slide + 1))} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-extrabold text-navy shadow-lg transition hover:-translate-y-0.5 active:scale-[.98]">{last ? "Let's set up" : 'Next'} <ArrowRight size={17} /></button>
              </div>
            </div>
          </div>
        </div>
        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-4 px-5 pb-7 lg:items-start lg:px-8 lg:pb-9">
          <div className="flex items-center gap-2" role="tablist" aria-label="Welcome slides">{SLIDES.map((_, i) => <button key={i} role="tab" aria-selected={i === slide} aria-label={'Slide ' + (i + 1)} onClick={() => setSlide(i)} className={cx('h-2 rounded-full transition-all', i === slide ? 'w-7 bg-white' : 'w-2 bg-white/35 hover:bg-white/60')} />)}</div>
          <div className="flex w-full max-w-sm items-center gap-2 lg:hidden">
            {slide > 0 && <button onClick={() => setSlide(slide - 1)} aria-label="Previous slide" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/25 text-white hover:bg-white/10"><ArrowLeft size={18} /></button>}
            <button onClick={() => (last ? setIntro(false) : setSlide(slide + 1))} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-extrabold text-navy shadow-lg transition active:scale-[.98]">{last ? "Let's set up" : 'Next'} <ArrowRight size={17} /></button>
          </div>
          <p className="text-xs font-medium text-white/60">{last ? 'Takes about 2 minutes. Skip any step and change everything later in Settings.' : '\u00a0'}</p>
        </div>
      </div>
    );
  }

  async function saveDoctor() {
    if (!d.fullName.trim()) { setErr('Please enter your full name.'); return false; }
    if (d.phone.trim() && d.phone.replace(/\D/g, '').length < 10) { setErr('Mobile number should be 10 digits.'); return false; }
    setErr('');
    await updateSettings((x) => { x.doctor = { ...x.doctor, fullName: d.fullName.trim(), qualifications: d.qualifications.trim(), specialty: d.specialty.trim(), regNo: d.regNo.trim(), regCouncil: d.regCouncil.trim(), phone: d.phone.trim() };
      // stamp is made from the doctor's own name + registration number, only when both are filled and no stamp is set yet
      if (x.seal.mode === 'none' && sealPossible(x.doctor)) x.seal = { ...x.seal, mode: 'generated' };
    });
    return true;
  }
  async function saveClinic() {
    await updateSettings((x) => { const k = x.clinics.find((z) => z.id === x.defaultClinicId) || x.clinics[0]; if (k) Object.assign(k, { name: c.name.trim(), address: c.address.trim(), timings: c.timings.trim(), phone: c.phone.trim(), whatsapp: c.whatsapp.trim(), mapsUrl: c.mapsUrl.trim() }); });
    return true;
  }
  async function next() {
    if (ORDER[step] === 'you' && !(await saveDoctor())) return;
    if (ORDER[step] === 'clinic') await saveClinic();
    setErr(''); setStep(step + 1);
  }
  async function upload(f?: File) {
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast('Please choose an image', { tone: 'err' });
    try { const u = await cleanSignature(await fileToDataUrl(f), true); await updateSettings((x) => { x.signature = { ...x.signature, dataUrl: u, source: 'upload' }; }); }
    catch { toast('Could not read that image', { tone: 'err' }); }
  }
  async function uploadLogo(f?: File) {
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast('Please choose an image', { tone: 'err' });
    try { const u = await trimLogo(await fileToDataUrl(f)); await updateSettings((x) => { const k = x.clinics.find((z) => z.id === x.defaultClinicId) || x.clinics[0]; if (k) k.logo = u; }); }
    catch { toast('Could not read that image', { tone: 'err' }); }
  }
  const sp = s.specialtyKey;
  const needReg = !s.doctor.regNo.trim();
  const own = s.clinics.find((x) => x.id === s.defaultClinicId) || s.clinics[0];
  const accent = s.layout.accent || '#2563EB';
  const L = s.layout;
  const patch = (x: Partial<AppSettings['layout']>) => updateSettings((z) => { z.layout = { ...z.layout, ...x }; });
  const paper = (cls?: string, flat?: boolean) => (
    <RxPaper className={cls} flat={flat} name={d.fullName} quals={d.qualifications} reg={d.regNo} phone={d.phone} clinic={c.name} address={c.address} timings={c.timings}
      logo={own?.logo || ''} signature={s.signature.dataUrl || ''} accent={accent} style={L.style || 'classic'} focus={k === 'sign' ? 'sign' : focus} hasStamp={s.seal.mode !== 'none' && sealPossible({ ...s.doctor, fullName: d.fullName, regNo: d.regNo })} />
  );
  const ready = Math.round(([d.fullName, d.qualifications, d.regNo, d.phone, c.name, c.address, own?.logo, s.signature.dataUrl].filter((v) => !!(v && String(v).trim())).length / 8) * 100);
  const isLast = k === 'done';
  const showSkip = k !== 'spec' && k !== 'done';
  const emptyClinic = !c.name.trim() && !c.address.trim() && !c.timings.trim() && !c.phone.trim() && !own?.logo;
  const nextLabel = (k === 'clinic' && emptyClinic) || (k === 'sign' && !s.signature.dataUrl) || (k === 'acct' && !s.ovEmail) || (k === 'backup' && !s.driveRemind && !s.driveAuto) || (k === 'book' && !s.ovEmail) || (k === 'install' && !inst.standalone) ? 'Skip for now' : 'Next';

  return (
    <div className="fixed inset-0 z-[45] flex bg-white">
      {/* left: the prescription that fills in as you go (wide screens) */}
      <aside className="relative hidden w-[42%] max-w-[520px] shrink-0 flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-navy via-navy to-navy-700 px-10 lg:flex">
        <div aria-hidden className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-brand/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-10 h-72 w-72 rounded-full bg-teal/25 blur-3xl" />
        <div className="absolute left-8 top-7 flex items-center gap-2.5 text-white"><Mark white className="h-7 w-auto" /><span className="text-lg font-extrabold tracking-tight">MedScript</span></div>
        <div className="relative w-full max-w-[370px] -rotate-[1.5deg]">
          <div className="ob-float">{paper()}</div>
          {isLast && <span className="ob-pop absolute -right-3 -top-3 flex items-center gap-1.5 rounded-full bg-teal px-3.5 py-1.5 text-sm font-extrabold text-white shadow-lg"><Check size={15} strokeWidth={3} /> Ready to print</span>}
        </div>
        <div className="relative mt-7 w-full max-w-[300px]">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-white/70"><span>Your pad is filling in</span><span>{ready}%</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-brand to-teal transition-all duration-700" style={{ width: Math.max(ready, 4) + '%' }} /></div>
        </div>
      </aside>
      <div className="relative flex min-w-0 flex-1 flex-col bg-slate-50">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between px-4 pt-4">
          <div className="text-sm font-extrabold text-navy lg:invisible">Set up MedScript</div>
          <button onClick={() => finish()} className="text-sm font-bold text-slate-500 underline">Skip setup</button>
        </div>
        <nav aria-label="Setup progress" className="mx-auto w-full max-w-xl px-4 pt-3">
          <div className="flex gap-1 sm:hidden" aria-hidden>{STEPS.map(([l], i) => <span key={l} className={cx('h-1.5 flex-1 rounded-full transition-colors', i < step ? 'bg-teal' : i === step ? 'bg-brand' : 'bg-slate-200')} />)}</div>
          <ol className="hidden items-center sm:flex">
            {STEPS.map(([l, Icon], i) => (
              <li key={l} className={cx('flex items-center', i < STEPS.length - 1 && 'flex-1')} aria-current={i === step ? 'step' : undefined}>
                <span title={l} className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs transition-colors', i < step ? 'border-teal bg-teal text-white' : i === step ? 'border-brand bg-white text-brand ring-4 ring-brand/15' : 'border-slate-200 bg-white text-slate-400')}>{i < step ? <Check size={15} strokeWidth={3} /> : <Icon size={15} />}</span>
                {i < STEPS.length - 1 && <span className={cx('mx-1 h-0.5 flex-1 rounded-full transition-colors', i < step ? 'bg-teal' : 'bg-slate-200')} />}
              </li>
            ))}
          </ol>
          <div className="mt-2 text-xs font-bold uppercase tracking-wide text-slate-500">Step {step + 1} of {STEPS.length}: {STEPS[step][0]}</div>
        </nav>
        <div className="scroll-thin mx-auto min-h-0 w-full max-w-xl flex-1 overflow-y-auto px-4 py-4">
          <div key={step} className="ob-slide" onFocusCapture={(e) => setFocus(((e.target as HTMLElement).dataset?.f as typeof focus) || '')} onBlurCapture={() => setFocus('')}>
        {k === 'spec' && <div className="space-y-2.5">
          <Head Icon={Stethoscope} t="What is your specialty?" d="The form, templates and advice are set up for it. You can change it later in Settings." />
          {SPECIALTIES.map((x) => { const Ic = SPEC_ICON[x.key]; return (
            <button key={x.key} onClick={async () => { await chooseSpecialty(x.key); setD((p) => ({ ...p, specialty: p.specialty.trim() ? p.specialty : x.title })); setStep(1); }} className={cx('group flex w-full items-center gap-4 rounded-2xl border-2 bg-white p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[.99]', sp === x.key ? 'border-brand' : 'border-slate-200 hover:border-brand')}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand"><Ic size={24} /></span>
              <span className="min-w-0 flex-1"><span className="block text-lg font-extrabold text-navy">{x.label}</span><span className="block text-sm font-medium text-slate-500">{x.sub}</span></span><ChevronRight size={20} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand" />
            </button>
          ); })}
        </div>}
        {k === 'you' && <div className="space-y-3">
          <Head Icon={User} t="About you" d="This prints on every prescription. Enter it exactly as registered. Only the name is required." />
          <Field label="Full name *"><input className="field" data-f="doctor" autoFocus value={d.fullName} onChange={(e) => setD({ ...d, fullName: e.target.value })} placeholder="e.g. Anita Sharma" /></Field>
          <Field label="Qualifications"><input className="field" data-f="doctor" value={d.qualifications} onChange={(e) => setD({ ...d, qualifications: e.target.value })} placeholder="e.g. MBBS, MS (Orthopaedics)" /></Field>
          <Field label="Specialty (as printed)"><input className="field" data-f="doctor" value={d.specialty} onChange={(e) => setD({ ...d, specialty: e.target.value })} placeholder="e.g. Orthopaedic Surgeon" /></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Registration number"><input className="field" data-f="doctor" value={d.regNo} onChange={(e) => setD({ ...d, regNo: e.target.value })} /></Field>
            <Field label="Registering council"><input className="field" data-f="doctor" value={d.regCouncil} onChange={(e) => setD({ ...d, regCouncil: e.target.value })} placeholder="e.g. State Medical Council" /></Field>
          </div>
          <Field label="Mobile number" hint="10 digits, prints as +91-XXXXXXXXXX"><input className="field" data-f="doctor" type="tel" inputMode="tel" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} placeholder="e.g. 9876543210" /></Field>
          <p className="text-xs font-medium text-amber-800">The registration number is needed to finalise prescriptions. You can add it later in Settings.</p>
          {err && <p className="text-sm font-bold text-danger">{err}</p>}
        </div>}
        {k === 'clinic' && <div className="space-y-3">
          <Head Icon={Building2} t="Your clinic" d="Printed at the top of the prescription. More clinics can be added later in Settings." />
          <Field label="Clinic / hospital name"><input className="field" data-f="clinic" autoFocus value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="e.g. City Ortho & Fracture Clinic" /></Field>
          <Field label="Address"><textarea className="field" data-f="clinic" rows={2} value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} /></Field>
          <Field label="Timings"><input className="field" data-f="clinic" value={c.timings} onChange={(e) => setC({ ...c, timings: e.target.value })} placeholder="e.g. Mon-Sat: 5:00 PM - 8:00 PM" /></Field>
          <Field label="Clinic phone (optional)"><input className="field" data-f="clinic" type="tel" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Clinic WhatsApp (optional)" hint="Prints as a QR so patients can message you"><input className="field" data-f="clinic" type="tel" inputMode="tel" value={c.whatsapp} onChange={(e) => setC({ ...c, whatsapp: e.target.value })} placeholder="e.g. 9876543210" /></Field>
            <Field label="Google Maps link (optional)" hint="If empty, the address is used"><input className="field" data-f="clinic" value={c.mapsUrl} onChange={(e) => setC({ ...c, mapsUrl: e.target.value.trim() })} placeholder="https://maps.app.goo.gl/…" /></Field>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-3">
            <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-xl bg-slate-50 p-1">{own?.logo ? <img src={own.logo} alt="Clinic logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs font-semibold text-slate-400">No logo</span>}</div>
            <div className="min-w-0 flex-1"><div className="text-sm font-extrabold text-navy">Clinic logo <span className="font-medium text-slate-500">(optional)</span></div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <input ref={logoFile} hidden type="file" accept="image/*" onChange={(e) => { uploadLogo(e.target.files?.[0]); e.target.value = ''; }} />
                <Btn variant="secondary" size="sm" onClick={() => logoFile.current?.click()}><Upload size={15} /> {own?.logo ? 'Replace' : 'Upload'}</Btn>
                {own?.logo && <Btn variant="ghost" size="sm" onClick={() => updateSettings((x) => { const k = x.clinics.find((z) => z.id === x.defaultClinicId) || x.clinics[0]; if (k) k.logo = ''; })}>Remove</Btn>}
              </div></div>
          </div>
        </div>}
        {k === 'look' && <div className="space-y-4">
          <Head Icon={Palette} t="Pick your prescription look" d="Choose a layout and a colour. Watch the pad change. You can switch any time in Settings." />
          <div className="sticky top-0 z-10 -mx-4 -mt-1 flex justify-center bg-slate-50 px-4 pb-2 pt-1 lg:hidden"><div className="w-[132px] rounded-md ring-1 ring-slate-200">{paper(undefined, true)}</div></div>
          <div><div className="mb-2 text-sm font-extrabold text-navy">Layout</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{RX_STYLES.map(([k, n, ds]) => (
              <button key={k} onClick={() => patch({ style: k })} aria-pressed={(L.style || 'classic') === k} className={cx('rounded-xl border-2 bg-white p-3 text-left transition active:scale-[.99]', (L.style || 'classic') === k ? 'border-brand ring-2 ring-brand/15' : 'border-slate-200 hover:border-brand')}>
                <span className="flex items-center gap-1.5 text-[15px] font-extrabold text-navy">{n}{(L.style || 'classic') === k && <Check size={15} className="text-brand" strokeWidth={3} />}</span>
                <span className="mt-0.5 block text-xs font-medium leading-snug text-slate-500">{ds}</span>
              </button>))}</div></div>
          <div><div className="mb-2 text-sm font-extrabold text-navy">Colour</div>
            <div className="flex flex-wrap gap-3">{RX_COLOURS.map(([hex, n]) => { const on = (L.accent || '') === hex; return (
              <button key={n} onClick={() => patch({ accent: hex })} aria-label={n} aria-pressed={on} title={n} className="group flex flex-col items-center gap-1">
                <span className={cx('flex h-10 w-10 items-center justify-center rounded-full text-white transition group-active:scale-95', on ? 'ring-[3px] ring-offset-2 ring-slate-800' : 'ring-1 ring-slate-300')} style={{ background: hex || '#2563EB' }}>{on && <Check size={18} strokeWidth={3} />}</span>
                <span className="text-[11px] font-semibold text-slate-500">{n}</span>
              </button>); })}</div></div>
          <SampleRx label="See it on a full prescription" defaultOwn autoKey="knee" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700" />
        </div>}
        {k === 'lang' && <div className="space-y-4">
          <Head Icon={Languages} t="Prescription language" d="Patients get instructions and advice in the language they read. This is the default; you can switch it on any prescription." />
          <div className="grid gap-3 sm:grid-cols-2">
            {([['en', 'English', 'Take 1 tablet twice a day after food', 'bg-brand'], ['hi', 'हिंदी', 'खाने के बाद दिन में दो बार एक गोली लें', 'bg-teal']] as const).map(([v, l, ex, bg]) => { const on = s.defaultLang === v || (v === 'hi' && s.defaultLang === 'both'); return (
              <button key={v} onClick={() => updateSettings((x) => { x.defaultLang = v; })} aria-pressed={on} className={cx('rounded-2xl border-2 bg-white p-4 text-left shadow-card transition active:scale-[.99]', on ? 'border-brand ring-2 ring-brand/15' : 'border-slate-200 hover:border-brand')}>
                <span className="flex items-center justify-between"><span className="text-lg font-extrabold text-navy">{l}</span>{on && <span className={cx('flex h-6 w-6 items-center justify-center rounded-full text-white', bg)}><Check size={14} strokeWidth={3} /></span>}</span>
                <span className="mt-2 block rounded-lg bg-slate-50 p-2.5 text-[13px] font-medium leading-snug text-slate-700">{ex}</span>
              </button>); })}
          </div>
          <div><div className="mb-2 text-sm font-extrabold text-navy">Default follow-up</div>
            <div className="flex flex-wrap gap-2">{[7, 10, 14, 21, 30].map((n) => <button key={n} onClick={() => updateSettings((x) => { x.defaultFollowUpDays = n; })} aria-pressed={s.defaultFollowUpDays === n} className={cx('rounded-full border-2 px-4 py-1.5 text-sm font-bold transition', s.defaultFollowUpDays === n ? 'border-brand bg-brand-50 text-brand' : 'border-slate-200 bg-white text-slate-600 hover:border-brand')}>{n} days</button>)}</div>
            <p className="mt-1.5 text-xs font-medium text-slate-500">Used to suggest the next visit date. Change it on any prescription.</p></div>
        </div>}
        {k === 'sign' && <div className="space-y-3">
          <Head Icon={FileSignature} t="Your signature" d="Printed above your name, only when you finalise a prescription. Your stamp is made automatically from your name and registration number." />
          <div className="flex h-36 items-center justify-center rounded-xl border border-slate-200 bg-white">{s.signature.dataUrl ? <img src={s.signature.dataUrl} alt="Signature" className="max-h-28 max-w-[90%] object-contain" /> : <span className="text-sm font-semibold text-slate-400">No signature yet</span>}</div>
          <div className="flex flex-wrap gap-2">
            <input ref={file} hidden type="file" accept="image/*" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
            <Btn variant="secondary" onClick={() => setPad(true)}><FileSignature size={16} /> Draw</Btn>
            <Btn variant="secondary" onClick={() => file.current?.click()}><Upload size={16} /> Upload image</Btn>
          </div>
          <p className="text-xs font-medium text-slate-500">No signature handy? Skip this, it can be added later in Settings.</p>
          {pad && <SignaturePad onClose={() => setPad(false)} onSave={async (u) => { await updateSettings((x) => { x.signature = { ...x.signature, dataUrl: u, source: 'draw' }; }); setPad(false); }} />}
        </div>}
        {k === 'acct' && <div className="space-y-3">
          <Head Icon={KeyRound} t="Your account" d="One login for backup, all your devices and online appointments. Optional, and you can do it later in Settings." />
          {s.ovEmail ? <div className="space-y-2 rounded-2xl border border-teal/30 bg-teal-50 p-4">
            <div className="flex items-center gap-2 text-[15px] font-extrabold text-teal-700"><Check size={18} strokeWidth={3} /> Signed in</div>
            <div className="text-sm font-semibold text-slate-700">{s.ovEmail}</div>
            <p className="text-xs font-medium text-slate-600">Your data syncs across devices where you use this account. Backup and booking are ready in the next steps.</p>
          </div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
            <AccountForm s={s} onDone={() => { loaded.current = false; toast('Signed in. Syncing your data…'); }} />
          </div>}
          {!s.ovEmail && <p className="text-xs font-medium text-slate-500">Already use MedScript on another device? Sign in with the same email and your saved profile and data come back.</p>}
        </div>}
        {k === 'backup' && <div className="space-y-3">
          <Head Icon={Cloud} t="Keep your data safe" d="Everything is stored on this device. A copy in your own Google Drive protects you if the phone or computer is lost. Optional, and you can set it up later in Settings." />
          <div className="overflow-hidden rounded-2xl bg-navy p-2"><div className="mx-auto max-w-[280px]"><SceneBackup /></div></div>
          {!s.ovEmail ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <KeyRound size={20} className="mt-0.5 shrink-0 text-amber-700" />
            <div className="min-w-0"><div className="text-sm font-extrabold text-amber-900">'Google Drive backup needs your account. Sign in first, then come back here.'</div>
              <button onClick={() => setStep(ORDER.indexOf('acct'))} className="mt-1.5 text-sm font-bold text-amber-900 underline">Go to the Account step</button></div>
          </div>
          ) : <>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={s.driveRemind === true} onChange={() => updateSettings((x) => { x.driveRemind = !x.driveRemind; })} />
            <span><span className="block text-[15px] font-extrabold text-navy">Remind me once a day</span><span className="block text-sm font-medium text-slate-500">When you open the app, you get a one-tap backup to Google Drive.</span></span>
          </label>
          {driveAutoAvailable() && <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card">
            <div className="text-[15px] font-extrabold text-navy">Automatic backup, no taps</div>
            <div className="mt-0.5 text-sm font-medium text-slate-500">Allow Google Drive once. After that MedScript backs up by itself once a day. It can only reach its own hidden app folder.</div>
            {s.driveAuto ? <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-sm font-bold text-teal-700"><Check size={15} strokeWidth={3} /> Automatic backup is on</div>
              : <Btn className="mt-2.5" size="sm" disabled={!!busy} onClick={async () => { setBusy('drive'); try { if (await driveAutoConnect()) toast('Automatic backup is on'); else toast('Google Drive was not allowed', { tone: 'err' }); } catch (e) { toast(driveMsg(e), { tone: 'err', ms: 7000 }); } setBusy(''); }}><Cloud size={15} /> {busy ? 'Working…' : 'Allow Google Drive'}</Btn>}
          </div>}
          </>}
        </div>}
        {k === 'book' && <div className="space-y-3">
          <Head Icon={QrCode} t="Let patients book online" d="Patients scan a QR or open a link, pick a slot, and the booking shows on your reception desk." />
          {!s.ovEmail ? <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5"><KeyRound size={20} className="mt-0.5 shrink-0 text-amber-700" /><div className="min-w-0"><div className="text-sm font-extrabold text-amber-900">Booking needs your account. Sign in first to get your link.</div><button onClick={() => setStep(ORDER.indexOf('acct'))} className="mt-1.5 text-sm font-bold text-amber-900 underline">Go to the Account step</button></div></div>
          : own && <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
            {qr ? <img src={qr} alt={'Booking QR for ' + (own.name || 'your clinic')} className="h-36 w-36 rounded-lg border border-slate-200" /> : <div className="h-36 w-36 rounded-lg bg-slate-100" />}
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="text-[15px] font-extrabold text-navy">{own.name || 'Your clinic'}</div>
              <div className="break-all rounded-lg bg-slate-50 p-2 text-xs font-semibold text-slate-600">{link}</div>
              <div className="flex flex-wrap gap-2">
                <Btn size="sm" variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } }}><Copy size={15} /> {copied ? 'Copied' : 'Copy link'}</Btn>
                <Btn size="sm" onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent(bookMessage(own, s.doctor.fullName, link)), '_blank')}><MessageCircle size={15} /> Send on WhatsApp</Btn>
              </div>
            </div>
          </div>}
          {!!s.ovEmail && <p className="text-xs font-medium text-slate-500">You can print a poster with this QR later from Booking link &amp; QR in the menu.</p>}
        </div>}
        {k === 'install' && <div className="space-y-3">
          <Head Icon={Smartphone} t="Install MedScript" d="Add it to your home screen or desktop. It opens like an app, in its own window, and keeps working without internet." />
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
            <div className="flex items-center gap-3"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-navy"><Mark white className="h-7 w-auto" /></span><div className="text-[15px] font-extrabold text-navy">MedScript<span className="block text-xs font-medium text-slate-500">Digital Prescription Maker</span></div></div>
            {inst.standalone ? <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-sm font-bold text-teal-700"><Check size={15} strokeWidth={3} /> Already installed. You are using the app.</div>
              : inst.canInstall ? <Btn className="mt-3" onClick={inst.install}><Monitor size={16} /> Install on this device</Btn>
              : <p className="mt-3 text-sm font-medium text-slate-600">{inst.ios ? 'On iPhone or iPad: tap the Share button, then “Add to Home Screen”.' : 'Open your browser menu and choose “Install app” or “Add to Home screen”.'}</p>}
          </div>
          <p className="text-xs font-medium text-slate-500">Installed apps also keep your data safer: the browser is less likely to clear it.</p>
        </div>}
        {k === 'done' && <div className="relative space-y-4 text-center">
          <Confetti />
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal text-white shadow-lg ob-pop"><Check size={34} strokeWidth={3} /></div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">You are ready{s.doctor.fullName ? ', ' + (/^dr\.?\s/i.test(s.doctor.fullName) ? s.doctor.fullName : 'Dr. ' + s.doctor.fullName) : ''}</h1>
          <p className="text-sm font-medium text-slate-600">Your prescription pad is set up. Here is what it looks like with <b>your</b> details.</p>
          <div className="mx-auto w-full max-w-[300px] lg:hidden">{paper(undefined, true)}</div>
          <div className="flex justify-center"><SampleRx label="Preview my prescription" defaultOwn autoKey="knee" className="inline-flex items-center gap-2 rounded-xl bg-teal px-5 py-3 text-base font-bold text-white" /></div>
          <div className="grid gap-2 text-left sm:grid-cols-2">
            <button onClick={async () => { await finish(); nav('/booking'); }} className="rounded-xl border border-slate-200 bg-white p-3 shadow-card transition hover:border-brand active:scale-[.99]"><span className="block text-sm font-extrabold text-navy">Booking link & QR</span><span className="block text-xs font-medium text-slate-500">Let patients book online</span></button>
            <button onClick={async () => { await finish(); nav('/settings'); }} className="rounded-xl border border-slate-200 bg-white p-3 shadow-card transition hover:border-brand active:scale-[.99]"><span className="block text-sm font-extrabold text-navy">More in Settings</span><span className="block text-xs font-medium text-slate-500">Fees, WhatsApp, more clinics</span></button>
          </div>
          {needReg && <p className="text-xs font-semibold text-amber-800">Add your registration number in Settings to finalise real prescriptions.</p>}
        </div>}
          </div>
        </div>
        <div className="border-t border-slate-200 bg-white"><div className="mx-auto flex w-full max-w-xl items-center justify-between gap-2 px-4 py-3">
          {step > 0 && !isLast ? <Btn variant="secondary" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</Btn> : <span />}
          {showSkip && <Btn onClick={next}>{nextLabel} <ArrowRight size={16} /></Btn>}
          {isLast && <div className="flex gap-2"><Btn variant="secondary" onClick={() => finish()}>Dashboard</Btn><Btn onClick={async () => { await finish(); nav("/new"); }}>New prescription</Btn></div>}
        </div></div>
      </div>
    </div>
  );
}
