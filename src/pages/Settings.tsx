import { driveBackupNow, driveDownload, driveList, driveMsg, type DriveFile } from '../lib/drive';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Zap, QrCode as QrCodeIcon, BadgeCheck, Building2, Cloud, Download, Eye, FileSignature, Layout as LayoutIcon, Pill, Plus, Smartphone, Star, Trash2, Upload, User, Stamp, Languages, Check, AlertTriangle, ShieldAlert, Printer, ChevronDown } from 'lucide-react';
import type { AppSettings, Clinic, Doctor, Lang, Prescription } from '../lib/types';
import { db, exportAll, importAll, toggleFavourite, updateSettings, useMedicineIndex, useSettings, wipeAll } from '../lib/db';
import OvLinkCard from '../components/OvLinkCard';
import DeskCard from '../components/DeskCard';
import SafetyRules from '../components/SafetyRules';
import { Badge, Btn, Card, Chip, Field, Modal, Spinner, useToast, ModalFooter, PageLoading } from '../components/ui';
import SignaturePad from '../components/SignaturePad';
import { DrugLibrary, MedRow } from '../components/MedicineLibrary';
import SampleRx, { liveSample } from '../components/SampleRx';
import { driveAutoAvailable, driveAutoConnect, driveAutoDisconnect } from '../lib/driveAuto';
import PdfPreview from '../components/PdfPreview';
import { buildPdf } from '../lib/pdf';
import { chooseSpecialty } from '../components/SpecialtyPicker';
import { SPECIALTIES } from '../lib/defaults';
import { cleanStamp, rotateDataUrl, cleanSignature, fileToDataUrl, trimLogo, renderSeal, sealPossible, sealAspect } from '../lib/imaging';
import { blankRx, itemFromMedicine, newClinic } from '../lib/defaults';
import { CATALOGUE } from '../data/catalogue';
import { cx, download, fmtDateTime, toISODate } from '../lib/util';
import { useInstall, useUpdate } from '../lib/pwa';
import QRCode from 'qrcode';
import { SIDE_SERVICES, SIDE_INTEREST } from '../data/sideTerms';
import { DEFAULT_SHORTCUTS, cleanKey, type Shortcut, type ShortcutScope } from '../data/shortcuts';
import { uid } from '../lib/util';
import { bookLink, fixBase, guessCqId } from './Booking';
import { useLiveQuery } from 'dexie-react-hooks';

const TABS = [
  { k: 'doctor', l: 'Doctor profile', i: User }, { k: 'clinic', l: 'Clinic profile', i: Building2 }, { k: 'sign', l: 'Signature & seal', i: FileSignature },
  { k: 'qr', l: 'QR codes', i: QrCodeIcon }, { k: 'short', l: 'Text shortcuts', i: Zap }, { k: 'layout', l: 'Prescription layout', i: LayoutIcon }, { k: 'lang', l: 'Default language', i: Languages }, { k: 'favs', l: 'Favourite medicines', i: Pill },
  { k: 'safety', l: 'Drug safety checks', i: ShieldAlert }, { k: 'backup', l: 'Backup & restore', i: Cloud }, { k: 'app', l: 'Application', i: Smartphone },
] as const;
/** four pages; each page holds a few sections. `of` lists the old section keys, so old links still land in the right place */
type Sec = { id: string; l: string; i: typeof User; of: string[] };
const GROUPS: { k: string; l: string; i: typeof User; secs: Sec[] }[] = [
  { k: 'profile', l: 'Profile', i: User, secs: [
    { id: 'doctor', l: 'Doctor profile', i: User, of: ['doctor'] }, { id: 'clinic', l: 'Clinic profile', i: Building2, of: ['clinic'] },
    { id: 'sign', l: 'Signature and sample', i: FileSignature, of: ['sign'] }, { id: 'seal', l: 'Seal and stamp', i: Stamp, of: ['seal'] }] },
  { k: 'prescription', l: 'Prescription', i: LayoutIcon, secs: [
    { id: 'layout', l: 'Prescription layout', i: LayoutIcon, of: ['layout'] }, { id: 'lang', l: 'Default language', i: Languages, of: ['lang'] }, { id: 'qr', l: 'QR codes', i: QrCodeIcon, of: ['qr'] },
    { id: 'short', l: 'Text shortcuts', i: Zap, of: ['short'] }, { id: 'favs', l: 'Favourite medicines', i: Pill, of: ['favs'] }] },
  { k: 'safety-data', l: 'Safety and data', i: ShieldAlert, secs: [
    { id: 'safety', l: 'Drug safety checks', i: ShieldAlert, of: ['safety'] }, { id: 'backup', l: 'Backup and restore', i: Cloud, of: ['backup'] }] },
  { k: 'app', l: 'App', i: Smartphone, secs: [
    { id: 'stock', l: 'Stock', i: Pill, of: ['stock'] }, { id: 'ov', l: 'Your account and sync', i: Cloud, of: ['ov'] },
    { id: 'desk', l: 'Reception desk', i: User, of: ['desk'] }, { id: 'app', l: 'Install and updates', i: Smartphone, of: ['app'] }] },
];

const RX_STYLES: ['classic' | 'modern' | 'minimal' | 'sidebar' | 'compact', string, string][] = [
  ['classic', 'Classic', 'The standard layout.'],
  ['modern', 'Modern', 'A solid colour band across the top and the doctor name in your colour.'],
  ['minimal', 'Minimal', 'No tinted boxes, thin grey lines. Prints well in black and white.'],
  ['sidebar', 'Sidebar', 'A narrow panel on the left with your services and the QR codes (set them in Clinic profile).'],
  ['compact', 'Compact', 'A smaller header and slightly smaller text, so more medicines fit on one page.'],
];
const RX_COLOURS: [string, string][] = [['', 'Sky blue'], ['#0f766e', 'Teal'], ['#1e3a8a', 'Navy'], ['#9f1239', 'Maroon'], ['#15803d', 'Forest green'], ['#6d28d9', 'Purple'], ['#334155', 'Charcoal'], ['#c2410c', 'Orange']];
export default function SettingsPage() {
  const s = useSettings();
  const [sp, setSp] = useSearchParams();
  const raw = sp.get('tab') || 'doctor';
  // old links use a section key (?tab=layout); new ones use a page key (?tab=prescription)
  const group = GROUPS.find((g) => g.k === raw) ?? GROUPS.find((g) => g.secs.some((x) => x.of.includes(raw))) ?? GROUPS[0];
  const want = group.secs.find((x) => x.of.includes(raw))?.id ?? group.secs[0].id;
  const [openG, setOpenG] = useState(group.k);
  if (!s) return <PageLoading />;
  const body: Record<string, React.ReactNode> = {
    doctor: <DoctorCard s={s} />,
    clinic: <ClinicsCard s={s} />,
    sign: <><SignatureCard s={s} /><SamplePreview /></>,
    seal: <SealCard s={s} />,
    layout: <LayoutCard s={s} />,
    lang: <LangCard s={s} />,
    qr: <QrCard s={s} />,
    short: <ShortcutsCard s={s} />,
    favs: <FavCard />,
    safety: <SafetyRules s={s} />,
    backup: <BackupCard s={s} />,
    stock: <Link to="/stock" className="block rounded-2xl border border-slate-200 bg-white p-4 text-sm font-extrabold">Stock: splints, braces, bandages <span className="font-semibold text-slate-500">(count what you have)</span></Link>,
    ov: <OvLinkCard s={s} />,
    desk: <DeskCard s={s} />,
    app: <AppCard />,
  };
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <h1 className="mb-4 text-2xl font-extrabold">Settings</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Settings pages" className="grid grid-cols-2 gap-1.5 md:grid-cols-1 md:self-start">
          {GROUPS.map((g) => {
            const on = group.k === g.k; const isOpen = openG === g.k;
            return (
              <div key={g.k} className={cx('md:contents', isOpen && 'col-span-2')}>
                <button type="button" aria-expanded={isOpen} onClick={() => { if (on) setOpenG(isOpen ? '' : g.k); else { setOpenG(g.k); setSp({ tab: g.k }, { replace: true }); } }} className={cx('flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-bold transition', on ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-slate-100 md:bg-transparent')}>
                  <g.i size={17} /> <span className="mr-auto">{g.l}</span><ChevronDown size={16} className={cx('transition', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div className="mt-1 space-y-0.5 border-l-2 border-slate-200 pl-2 md:ml-4">
                    {g.secs.map((x) => (
                      <button key={x.id} type="button" onClick={() => setSp({ tab: x.id }, { replace: true })} className={cx('flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-bold transition', on && want === x.id ? 'bg-brand/10 text-brand' : 'text-slate-600 hover:bg-slate-100')}>
                        <x.i size={14} /> {x.l}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <div className="min-w-0 space-y-3" key={group.k}>
          {group.secs.length === 1 ? body[group.secs[0].id] : group.secs.map((x) => (
            <Fold key={x.id + (x.id === want ? '*' : '')} id={`set-${x.id}`} title={x.l} icon={<x.i size={17} />} defaultOpen={x.id === want}>{body[x.id]}</Fold>
          ))}
        </div>
      </div>
    </div>
  );
}

/** a section that opens and closes; its content is only built while open */
function Fold({ id, title, icon, defaultOpen, children }: { id?: string; title: string; icon: React.ReactNode; defaultOpen: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section id={id} className="scroll-mt-4 rounded-2xl border border-slate-200 bg-white">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-extrabold text-navy">
        {icon}<span className="mr-auto">{title}</span><ChevronDown size={17} className={cx('text-slate-400 transition', open && 'rotate-180')} />
      </button>
      {open && <div className="space-y-5 border-t border-slate-200 p-1 sm:p-2 [&_.card]:!border-0 [&_.card]:!bg-transparent [&_.card]:!shadow-none max-sm:[&_.card]:!px-2 max-sm:[&_.card]:!py-2 [&_.card>h2:first-child]:hidden">{children}</div>}
    </section>
  );
}

/* ---------------- Text shortcuts ---------------- */
const SCOPES: { k: ShortcutScope; l: string }[] = [{ k: 'advice', l: 'Advice' }, { k: 'exam', l: 'Examination' }, { k: 'notes', l: 'Notes' }, { k: 'all', l: 'Any box' }];
function ShortcutsCard({ s }: { s: AppSettings }) {
  const toast = useToast();
  const list: Shortcut[] = s.shortcuts ?? DEFAULT_SHORTCUTS;
  const put = (next: Shortcut[]) => updateSettings((x) => { x.shortcuts = next; });
  const edit = (id: string, patch: Partial<Shortcut>) => put(list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const dup = (k: string, id: string) => list.some((x) => x.id !== id && x.key === k);
  return (
    <Card className="space-y-4 p-5">
      <div><h2 className="text-lg font-extrabold">Text shortcuts</h2><p className="text-sm text-slate-600">In the prescription, type <b>;</b> and the shortcut name, then press Space or Enter (for example <b>;nwb</b>). The saved text goes in. Edit these, delete them, or add your own.</p></div>
      <div className="space-y-3">
        {list.map((x) => (
          <div key={x.id} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-slate-500">;</span>
              <input aria-label="Shortcut name" className="field !w-32" defaultValue={x.key} onBlur={(e) => { const k = cleanKey(e.target.value); if (!k) { e.target.value = x.key; return; } if (dup(k, x.id)) { toast('That name is already used', { tone: 'err' }); e.target.value = x.key; return; } if (k !== x.key) edit(x.id, { key: k }); e.target.value = k; }} />
              <select aria-label="Works in" className="field !w-auto" value={x.scope} onChange={(e) => edit(x.id, { scope: e.target.value as ShortcutScope })}>{SCOPES.map((o) => <option key={o.k} value={o.k}>{o.l}</option>)}</select>
              <button type="button" aria-label={`Delete ;${x.key}`} className="ml-auto p-2 text-slate-400 hover:text-red-600" onClick={() => put(list.filter((y) => y.id !== x.id))}><Trash2 size={16} /></button>
            </div>
            <textarea aria-label="Text" className="field mt-2 min-h-[64px]" defaultValue={x.text} onBlur={(e) => e.target.value !== x.text && edit(x.id, { text: e.target.value })} placeholder="The text that goes in" />
          </div>))}
        {!list.length && <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">No shortcuts yet.</div>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => put([...list, { id: 'sc-' + uid(), key: 'new' + (list.length + 1), text: '', scope: 'advice' }])}><Plus size={16} /> Add shortcut</Btn>
        <Btn variant="secondary" onClick={() => { if (confirm('Go back to the built-in shortcuts? Your own changes here will be removed.')) updateSettings((x) => { delete x.shortcuts; }); }}>Reset to built-in</Btn>
      </div>
    </Card>
  );
}

/* ---------------- QR codes on the prescription ---------------- */
type QrKey = 'guide' | 'map' | 'wa' | 'book' | 'custom';
function QrCard({ s }: { s: AppSettings }) {
  const d = s.doctor; const qs = d.qrShow || {};
  const clinic = s.clinics.find((c) => c.id === s.defaultClinicId) || s.clinics[0];
  const base = useLiveQuery(() => db.settings.get('bookbase').then((r) => (r?.value as string) || ''), []);
  const ids = useLiveQuery(() => db.settings.get('bookids').then((r) => (r?.value || {}) as Record<string, string>), []) || {};
  const autoBook = clinic && base !== undefined ? bookLink(fixBase(base), ids[clinic.id] || guessCqId(clinic)) : '';
  const on = (k: QrKey): boolean => k === 'guide' ? qs.guide !== false : k === 'wa' ? (qs.wa ?? s.clinics.some((c) => (c.whatsapp || '').replace(/\D/g, '').length >= 10)) : !!qs[k];
  const keys: QrKey[] = ['guide', 'map', 'wa', 'book', 'custom'];
  const count = keys.filter(on).length;
  const save = (fn: (x: Doctor) => void) => updateSettings((x) => { fn(x.doctor); });
  const toggle = (k: QrKey, v: boolean) => save((x) => { x.qrShow = { ...x.qrShow, [k]: v }; if (k === 'book' && v && !x.qrBookUrl) x.qrBookUrl = autoBook; });
  const row = (k: QrKey, title: string, desc: string, body: React.ReactNode) => {
    const checked = on(k); const blocked = !checked && count >= 3;
    return (
      <div key={k} className={cx('rounded-xl border p-3', checked ? 'border-brand/40 bg-brand/5' : 'border-slate-200 bg-white')}>
        <label className={cx('flex items-start gap-2 text-sm font-bold', blocked && 'opacity-50')}><input type="checkbox" className="mt-1" checked={checked} disabled={blocked} onChange={(e) => toggle(k, e.target.checked)} /><span>{title}<span className="block text-xs font-medium text-slate-500">{desc}</span></span></label>
        {checked && body && <div className="mt-2 pl-6">{body}</div>}
      </div>);
  };
  const preview = keys.filter(on);
  return (
    <Card className="space-y-4 p-5">
      <div><h2 className="text-lg font-extrabold">QR codes on the prescription</h2><p className="text-sm text-slate-600">Choose what you want printed next to the signature. Up to 3 fit. Everything here saves by itself.</p></div>
      <div className="text-xs font-extrabold text-slate-500">{count} of 3 selected{count >= 3 ? ' · untick one to choose another' : ''}</div>
      <div className="space-y-2">
        {row('guide', 'Patient guide', 'Opens the page about the patient\'s condition.', <div className="space-y-2">
          <Field label="Your guide site link" hint="Paste the main link once. The QR opens the page for the diagnosis; if none matches, the site home."><input className="field" defaultValue={d.eduBase || ''} onBlur={(e) => save((x) => { x.eduBase = e.target.value.trim(); })} placeholder="https://yourname.github.io/your-guide-site" /></Field>
          <Field label="No guide site? Use any other link" hint="Ignored when the guide site link above is filled."><input className="field" defaultValue={d.qrUrl || ''} onBlur={(e) => save((x) => { x.qrUrl = e.target.value.trim(); })} placeholder="https://…" /></Field></div>)}
        {row('map', 'Clinic location', 'Opens the clinic on Google Maps.', <ClinicQrFields s={s} kind="map" />)}
        {row('wa', 'WhatsApp for appointment / emergency', 'Opens a WhatsApp chat with the clinic.', <ClinicQrFields s={s} kind="wa" />)}
        {row('book', 'Online appointment booking', 'Patients book the next visit from your booking link (ClinicQ).', <Field label="Booking link" hint={autoBook ? 'Filled from your appointments setup. Change it only if you use another link.' : 'Set up Appointments first, or paste your booking link here.'}><input className="field" defaultValue={d.qrBookUrl || autoBook} key={autoBook} onBlur={(e) => save((x) => { x.qrBookUrl = e.target.value.trim(); })} placeholder="https://book.medscript.co.in/…" /></Field>)}
        {row('custom', 'Your own link', 'Google review, website, YouTube channel, anything.', <div className="grid gap-2 sm:grid-cols-2"><Field label="Link"><input className="field" defaultValue={d.qrCustom?.url || ''} onBlur={(e) => save((x) => { x.qrCustom = { url: e.target.value.trim(), caption: x.qrCustom?.caption || '' }; })} placeholder="https://…" /></Field><Field label="Text under the QR" hint="Keep it short, e.g. Scan to review us on Google"><input className="field" maxLength={60} defaultValue={d.qrCustom?.caption || ''} onBlur={(e) => save((x) => { x.qrCustom = { url: x.qrCustom?.url || '', caption: e.target.value.trim() }; })} placeholder="Scan to review us on Google" /></Field></div>)}
      </div>
      {preview.length > 0 && <div><div className="mb-1 text-xs font-extrabold text-slate-500">How they will sit on the prescription</div><div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">{preview.map((k) => <QrPreview key={k} k={k} s={s} auto={autoBook} />)}</div></div>}
    </Card>
  );
}
function QrPreview({ k, s, auto }: { k: QrKey; s: AppSettings; auto: string }) {
  const d = s.doctor; const c = s.clinics.find((x) => x.id === s.defaultClinicId) || s.clinics[0];
  const wa = (c?.whatsapp || '').replace(/\D/g, ''); const text = k === 'guide' ? (d.eduBase || d.qrUrl || c?.qrUrl || '') : k === 'map' ? (c?.address ? (c.mapsUrl || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.address)) : '') : k === 'wa' ? (wa.length >= 10 ? 'https://wa.me/' + (wa.length === 10 ? '91' + wa : wa) : '') : k === 'book' ? (d.qrBookUrl || auto) : (d.qrCustom?.url || '');
  const cap = { guide: 'Patient guide', map: 'Clinic location', wa: 'WhatsApp', book: 'Book appointment', custom: d.qrCustom?.caption || 'Your link' }[k];
  const [u, setU] = useState('');
  useEffect(() => { let live = true; if (text) QRCode.toDataURL(text, { margin: 0, width: 120, color: { dark: '#3b4a5e', light: '#ffffff' } }).then((x) => live && setU(x)).catch(() => live && setU('')); else setU(''); return () => { live = false; }; }, [text]);
  return <div className="w-24 text-center">{u ? <img src={u} alt={cap} className="mx-auto h-20 w-20" /> : <div className="mx-auto flex h-20 w-20 items-center justify-center rounded bg-white p-1 text-[10px] font-bold text-amber-700">Link missing</div>}<div className="mt-1 text-[10px] font-bold leading-tight text-slate-600">{cap}</div></div>;
}

/* ---------------- Doctor ---------------- */
function DoctorCard({ s }: { s: AppSettings }) {
  const toast = useToast();
  const [d, setD] = useState<Doctor>(s.doctor);
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (x: Partial<Doctor>) => setD({ ...d, ...x });
  useEffect(() => { setD((cur) => (cur.specialty === s.doctor.specialty ? cur : { ...cur, specialty: s.doctor.specialty })); }, [s.doctor.specialty]);
  const dirty = JSON.stringify(d) !== JSON.stringify(s.doctor);
  async function save() {
    const e: Record<string, string> = {};
    if (!d.fullName.trim()) e.fullName = 'Full name is required';
    if (d.email && !/^\S+@\S+\.\S+$/.test(d.email)) e.email = 'Enter a valid email';
    if (d.phone && d.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter a valid phone number';
    setErr(e);
    if (Object.keys(e).length) { toast('Not saved: ' + Object.values(e)[0]); document.querySelector('[data-err]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    await updateSettings((x) => { x.doctor = { ...d, fullName: d.fullName.trim(), regNo: d.regNo.trim() }; });
    toast(dirty ? 'Doctor profile saved' : 'Already saved');
  }
  const E = ({ k }: { k: string }) => (err[k] ? <span data-err className="mt-1 block text-xs font-semibold text-danger">{err[k]}</span> : null);
  return (
    <Card className="space-y-4 p-5">
      <div><h2 className="text-lg font-extrabold">Doctor profile</h2><p className="text-sm text-slate-600">Printed on every prescription. Enter exactly as registered. MedScript never fills registration details for you.</p></div>
      <div>
        <span className="lbl">I practise</span>
        <div className="flex flex-wrap gap-2">{SPECIALTIES.map((x) => <Chip key={x.key} active={(s.specialtyKey || 'ortho') === x.key} onClick={async () => { await chooseSpecialty(x.key); toast('Specialty set: ' + x.label); }}>{x.label}</Chip>)}</div>
        <p className="mt-1 text-xs font-medium text-slate-500">Ortho: body-site, side, ortho templates and advice. Others: simple Rx form.</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Full name *"><input className="field" value={d.fullName} onChange={(e) => set({ fullName: e.target.value })} placeholder="e.g. Anita Sharma" /><E k="fullName" /></Field>
        <Field label="Qualifications"><input className="field" value={d.qualifications} onChange={(e) => set({ qualifications: e.target.value })} placeholder="e.g. MBBS, MS (Orthopaedics)" /></Field>
        <Field label="Specialty"><input className="field" value={d.specialty} onChange={(e) => set({ specialty: e.target.value })} placeholder="e.g. Orthopaedic Surgeon" /></Field>
        <Field label="Medical registration number *" hint="Mandatory on every prescription under NMC regulations"><input className="field" value={d.regNo} onChange={(e) => set({ regNo: e.target.value })} /></Field>
        <Field label="Registering council" hint="e.g. State Medical Council name"><input className="field" value={d.regCouncil} onChange={(e) => set({ regCouncil: e.target.value })} /></Field>
        <PhonesField label="Your mobile number(s)" primary={d.phone} more={d.morePhones} onChange={(p, m) => set({ phone: p, morePhones: m })} /><E k="phone" />
        <Field label="Email (optional)"><input type="email" className="field" value={d.email} onChange={(e) => set({ email: e.target.value })} /><E k="email" /></Field>
        <label className="sm:col-span-2 flex items-start gap-2 text-sm font-bold"><input type="checkbox" className="mt-1" checked={d.showBrand !== false} onChange={(e) => set({ showBrand: e.target.checked })} /><span>Print "Made with MedScript" in the prescription footer<span className="block text-xs font-medium text-slate-500">A small grey line at the bottom. Untick to remove it.</span></span></label>
        <div className="sm:col-span-2 -mb-1 mt-1 border-t border-slate-200 pt-3 text-sm text-slate-600">QR codes on the prescription now have their own tab: <a className="font-extrabold text-brand" href="#/settings?tab=qr">Settings → QR codes</a>.</div>
      </div>
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold text-slate-500">{!d.regNo.trim() && <span className="flex items-center gap-1 text-amber-700"><AlertTriangle size={13} /> Registration number is needed before you can authorise prescriptions.</span>}</div>
        <Btn onClick={save}>Save profile</Btn>
      </div>
    </Card>
  );
}

/* ---------------- shared: several mobile numbers ---------------- */
function PhonesField({ label, primary, more, onChange }: { label: string; primary: string; more?: string[]; onChange: (primary: string, more: string[]) => void }) {
  const list = [primary, ...(more || [])];
  const set = (i: number, v: string) => { const n = [...list]; n[i] = v; onChange(n[0], n.slice(1)); };
  return (
    <div className="sm:col-span-2">
      <span className="lbl">{label}</span>
      <div className="space-y-2">
        {list.map((v, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="rounded-lg bg-slate-100 px-2.5 py-2 text-sm font-bold text-slate-500">+91</span>
            <input type="tel" inputMode="tel" className="field" value={v} onChange={(e) => set(i, e.target.value)} placeholder="10-digit mobile number" />
            {i > 0 && <button className="text-sm font-bold text-danger" onClick={() => { const n = list.filter((_, k) => k !== i); onChange(n[0], n.slice(1)); }} aria-label="Remove number">Remove</button>}
          </div>
        ))}
        <button className="text-sm font-bold text-brand underline" onClick={() => onChange(list[0], [...list.slice(1), ''])}>+ Add another number</button>
      </div>
      <p className="mt-1 text-xs text-slate-500">Prints as +91-XXXXXXXXXX. Landline numbers print as you type them (with STD code).</p>
    </div>
  );
}

/* location / WhatsApp details for the QR cards, edited here so you don't have to open Clinic profile (same data, saved when you leave the box) */
function ClinicQrFields({ s, kind }: { s: AppSettings; kind: 'map' | 'wa' }) {
  return <div className="space-y-3">{s.clinics.map((c) => <ClinicQrOne key={c.id} c={c} kind={kind} multi={s.clinics.length > 1} />)}</div>;
}
function ClinicQrOne({ c, kind, multi }: { c: Clinic; kind: 'map' | 'wa'; multi: boolean }) {
  const [addr, setAddr] = useState(c.address), [maps, setMaps] = useState(c.mapsUrl || ''), [wa, setWa] = useState(c.whatsapp || '');
  const [saved, setSaved] = useState(false);
  const save = (patch: Partial<Clinic>) => updateSettings((x) => { const k = x.clinics.find((z) => z.id === c.id); if (k) Object.assign(k, patch); });
  /* saves by itself ~0.6s after you stop typing, so there is nothing else to press */
  useEffect(() => {
    const patch: Partial<Clinic> = kind === 'map' ? { address: addr, mapsUrl: maps } : { whatsapp: wa.trim() };
    const same = kind === 'map' ? addr === c.address && maps === (c.mapsUrl || '') : wa.trim() === (c.whatsapp || '');
    if (same) return;
    const h = setTimeout(() => { save(patch).then(() => { setSaved(true); setTimeout(() => setSaved(false), 1800); }); }, 600);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addr, maps, wa]);
  return (
    <div className="space-y-2">
      {multi && <div className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{c.name || 'Clinic'}</div>}
      {kind === 'map' ? <>
        <Field label="Clinic address" hint="Same address that prints on your Rx. The QR is made from it."><textarea className="field" rows={2} value={addr} onChange={(e) => setAddr(e.target.value)} onBlur={() => addr !== c.address && save({ address: addr })} /></Field>
        <Field label="Google Maps link (optional)" hint="Paste the Share link from Google Maps for an exact pin. If empty, the address is used."><input className="field" value={maps} onChange={(e) => setMaps(e.target.value.trim())} onBlur={() => maps !== (c.mapsUrl || '') && save({ mapsUrl: maps })} placeholder="https://maps.app.goo.gl/…" /></Field>
      </> : (
        <Field label="Clinic WhatsApp number" hint="10-digit number patients can message for appointment or emergency."><input className="field" type="tel" value={wa} onChange={(e) => setWa(e.target.value)} onBlur={() => wa !== (c.whatsapp || '') && save({ whatsapp: wa.trim() })} placeholder="e.g. 9876543210" /></Field>
      )}
      {saved && <div className="text-xs font-bold text-teal-700">Saved ✓</div>}
    </div>
  );
}

/* ---------------- Clinics ---------------- */
function ClinicsCard({ s }: { s: AppSettings }) {
  const toast = useToast();
  return (
    <>
      <div className="flex items-center justify-between"><div><h2 className="text-lg font-extrabold">Clinic profiles</h2><p className="text-sm text-slate-600">Add every clinic or hospital you practise at, and pick one on each prescription.</p></div>
        <Btn variant="secondary" onClick={async () => { await updateSettings((x) => { x.clinics.push(newClinic('')); }); toast('Clinic added'); }}><Plus size={16} /> Add clinic</Btn></div>
      {s.clinics.map((c) => <ClinicEditor key={c.id} c={c} isDefault={c.id === s.defaultClinicId} canDelete={s.clinics.length > 1} />)}
    </>
  );
}
/** tap a chip: its line is added to the box, tap again and it is removed */
const sideHas = (t: string, l: string) => t.split(/\n+/).map((x) => x.trim().toLowerCase()).includes(l.toLowerCase());
const sideToggle = (t: string, l: string) => { const ls = t.split(/\n+/).map((x) => x.trim()).filter(Boolean); return (sideHas(t, l) ? ls.filter((x) => x.toLowerCase() !== l.toLowerCase()) : [...ls, l]).join('\n'); };

function ClinicEditor({ c, isDefault, canDelete }: { c: Clinic; isDefault: boolean; canDelete: boolean }) {
  const toast = useToast();
  const [d, setD] = useState(c);
  const file = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(d) !== JSON.stringify(c);
  const set = (x: Partial<Clinic>) => setD({ ...d, ...x });
  async function logo(f?: File) {
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast('Please choose an image file', { tone: 'err' });
    set({ logo: await trimLogo(await fileToDataUrl(f)) });
  }
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center gap-2"><span className="font-extrabold">{c.name || 'New clinic'}</span>{isDefault && <Badge tone="blue">Default</Badge>}</div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Clinic / hospital name"><input className="field" value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <PhonesField label="Clinic phone / mobile number(s)" primary={d.phone} more={d.morePhones} onChange={(p, m) => set({ phone: p, morePhones: m })} />
        <Field label="Address" className="sm:col-span-2"><textarea className="field" rows={2} value={d.address} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="Email"><input className="field" type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Timings (optional)"><input className="field" value={d.timings} onChange={(e) => set({ timings: e.target.value })} placeholder="e.g. Mon-Sat 4-7 PM" /></Field>
        <Field label="Google Maps link (optional)" hint="Paste the Share link from Google Maps for an exact pin. If empty, the location QR is made from the address." className="sm:col-span-2"><input className="field" value={d.mapsUrl || ''} onChange={(e) => set({ mapsUrl: e.target.value.trim() })} placeholder="https://maps.app.goo.gl/…" /></Field>
        <Field label="WhatsApp for patient queries (optional)"><input className="field" type="tel" value={d.whatsapp || ''} onChange={(e) => set({ whatsapp: e.target.value })} placeholder="Printed as: For any problem, WhatsApp …" /></Field>
        <Field label="Appointment note (optional)" className="sm:col-span-2"><textarea className="field" rows={2} value={d.appointmentNote || ''} onChange={(e) => set({ appointmentNote: e.target.value })} placeholder="e.g. Call 7 days before the follow-up date to confirm your appointment. Booking time 11 AM - 4 PM." /></Field>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
          <div className="text-sm font-bold">Services on the prescription</div>
          <div className="mt-1 text-xs text-slate-500">Printed in the left panel when you choose the Sidebar style in the Prescription tab (Prescription layout). The tapped services print in Hindi on a Hindi prescription and in English on an English one; lines you type yourself print as typed. Not printed on your own pre-printed letterhead.</div>
          {(() => { const sd = d.side || { on: false, services: '', interest: '', note: '' }; return (
          
            <div className="mt-3 space-y-4">
              <div><div className="mb-1.5 text-sm font-bold">Services <span className="font-medium text-slate-500">(tap to add, or type one per line; about 6 to 10 reads best)</span></div>
                <div className="mb-2 flex flex-wrap gap-1.5">{SIDE_SERVICES.map((l) => <Chip key={l} active={sideHas(sd.services, l)} onClick={() => set({ side: { ...sd, services: sideToggle(sd.services, l) } })}>{l}</Chip>)}</div>
                <textarea className="field" rows={5} value={sd.services} onChange={(e) => set({ side: { ...sd, services: e.target.value } })} placeholder="Or type your own, one per line" />
              </div>
              <div><div className="mb-1.5 text-sm font-bold">Special interest <span className="font-medium text-slate-500">(tap to add, optional)</span></div>
                <div className="mb-2 flex flex-wrap gap-1.5">{SIDE_INTEREST.map((l) => <Chip key={l} active={sideHas(sd.interest, l)} onClick={() => set({ side: { ...sd, interest: sideToggle(sd.interest, l) } })}>{l}</Chip>)}</div>
                <textarea className="field" rows={3} value={sd.interest} onChange={(e) => set({ side: { ...sd, interest: e.target.value } })} placeholder="Or type your own, one per line" />
              </div>
              <Field label="Small note at the bottom (optional)" className="sm:col-span-2"><input className="field" value={sd.note} onChange={(e) => set({ side: { ...sd, note: e.target.value } })} placeholder="e.g. Valid for 3 days only" /></Field>
            </div>
          ); })()}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-24 w-40 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-1">{d.logo ? <img src={d.logo} alt="Clinic logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs font-semibold text-slate-400">No logo</span>}</div>
        <input ref={file} hidden type="file" accept="image/*" onChange={(e) => { logo(e.target.files?.[0]); e.target.value = ''; }} />
        <Btn variant="secondary" size="sm" onClick={() => file.current?.click()}><Upload size={15} /> {d.logo ? 'Replace logo' : 'Upload logo'}</Btn>
        {d.logo && <Btn variant="ghost" size="sm" onClick={async () => { set({ logo: await trimLogo(d.logo) }); toast('Empty space around the logo removed'); }}>Crop empty space</Btn>}
        {d.logo && <Btn variant="ghost" size="sm" onClick={() => set({ logo: '' })}>Remove logo</Btn>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Logo size on prescription</span>
        {([['S', 'Small'], ['M', 'Medium'], ['L', 'Large']] as const).map(([v, l]) => <Chip key={v} active={(d.logoSize || 'M') === v} onClick={() => set({ logoSize: v })}>{l}</Chip>)}
      </div>
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
        <label className="flex items-start gap-2 text-sm font-bold"><input type="checkbox" className="mt-1" checked={!!d.letterhead?.on} onChange={(e) => set({ letterhead: { top: 45, bottom: 25, ...d.letterhead, on: e.target.checked } })} />
          <span>Print on my own letterhead<span className="block text-xs font-medium text-slate-600">For clinics with a pre-printed pad. The clinic header, logo and footer are left blank so nothing prints over your letterhead. Doctor name, qualification and registration number still print above the signature.</span></span></label>
        {d.letterhead?.on && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:max-w-md">
              <Field label="Blank space at top (mm)"><select className="field" value={d.letterhead.top} onChange={(e) => set({ letterhead: { ...d.letterhead!, top: Number(e.target.value) } })}>{Array.from({ length: 19 }, (_, i) => 10 + i * 5).map((n) => <option key={n} value={n}>{n} mm</option>)}</select></Field>
              <Field label="Blank space at bottom (mm)"><select className="field" value={d.letterhead.bottom} onChange={(e) => set({ letterhead: { ...d.letterhead!, bottom: Number(e.target.value) } })}>{Array.from({ length: 13 }, (_, i) => i * 5).map((n) => <option key={n} value={n}>{n} mm</option>)}</select></Field>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Btn variant="secondary" size="sm" onClick={async () => { const { letterheadTestPdf } = await import('../lib/pdf'); const b = await letterheadTestPdf(d.letterhead!.top, d.letterhead!.bottom, d.name); const { printBlob } = await import('../lib/share'); printBlob(b); }}><Printer size={15} /> Print test page</Btn>
              <span className="text-xs font-medium text-slate-600">Measure your printed header with a ruler, or print the test page on your pad and adjust until the red lines sit just outside your printed header and footer. Typical: 40-55 mm top, 15-25 mm bottom.</span>
            </div>
          </>
        )}
      </div>
      <div className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex gap-2">
          {!isDefault && <Btn variant="secondary" size="sm" onClick={async () => { await updateSettings((x) => { x.defaultClinicId = c.id; }); toast('Set as default'); }}>Make default</Btn>}
          {canDelete && <Btn variant="danger" size="sm" onClick={async () => { await updateSettings((x) => { x.clinics = x.clinics.filter((k) => k.id !== c.id); if (x.defaultClinicId === c.id) x.defaultClinicId = x.clinics[0].id; }); toast('Clinic removed (past prescriptions keep their copy)'); }}><Trash2 size={14} /> Remove</Btn>}
        </div>
        <Btn disabled={!dirty} onClick={async () => { await updateSettings((x) => { x.clinics = x.clinics.map((k) => (k.id === c.id ? d : k)); }); toast('Clinic saved'); }}>Save clinic</Btn>
      </div>
    </Card>
  );
}

/* ---------------- Signature ---------------- */
const checker = 'bg-[repeating-conic-gradient(#eef2f7_0%_25%,#fff_0%_50%)] [background-size:16px_16px]';
function SignatureCard({ s }: { s: AppSettings }) {
  const toast = useToast();
  const sig = s.signature;
  const [pad, setPad] = useState(false);
  const [removeWhite, setRemoveWhite] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const patch = (x: Partial<AppSettings['signature']>) => updateSettings((c) => { c.signature = { ...c.signature, ...x }; });
  async function upload(f?: File) {
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast('Please choose an image (PNG preferred)', { tone: 'err' });
    try { await patch({ dataUrl: await cleanSignature(await fileToDataUrl(f), removeWhite), source: 'upload' }); toast('Signature saved'); }
    catch { toast('Could not read that image', { tone: 'err' }); }
  }
  return (
    <Card className="space-y-4 p-5">
      <div><h2 className="flex items-center gap-2 text-lg font-extrabold"><FileSignature size={19} /> Digital signature</h2>
        <p className="text-sm text-slate-600">Upload your own signature image or draw it. It is only applied when <b>you</b> authorise a prescription, never to drafts.</p></div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <div className={cx('flex h-36 items-center justify-center rounded-xl border border-slate-200', checker)}>{sig.dataUrl ? <img src={sig.dataUrl} alt="Signature preview" className="max-h-28 max-w-[90%] object-contain" /> : <span className="text-sm font-semibold text-slate-400">No signature added</span>}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/*" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
            <Btn variant="secondary" size="sm" onClick={() => file.current?.click()}><Upload size={15} /> {sig.dataUrl ? 'Replace: upload' : 'Upload image'}</Btn>
            <Btn variant="secondary" size="sm" onClick={() => setPad(true)}><FileSignature size={15} /> {sig.dataUrl ? 'Replace: draw' : 'Draw signature'}</Btn>
            {sig.dataUrl && <Btn variant="danger" size="sm" onClick={async () => { await patch({ dataUrl: '', source: '' }); toast('Signature removed'); }}><Trash2 size={14} /> Remove</Btn>}
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={removeWhite} onChange={(e) => setRemoveWhite(e.target.checked)} /> Remove white background when uploading (for photos / scans)</label>
        </div>
        <div className="space-y-3">
          <Slider label="Signature size" unit="mm" min={20} max={70} v={sig.widthMm} on={(v) => patch({ widthMm: v })} />
          <Slider label="Nudge left / right" unit="mm" min={-30} max={30} v={sig.offsetX} on={(v) => patch({ offsetX: v })} />
          <Slider label="Nudge up / down" unit="mm" min={-10} max={10} v={sig.offsetY} on={(v) => patch({ offsetY: v })} />
          <p className="text-xs text-slate-500">It sits automatically above your printed name at the bottom of the prescription. Use “Preview sample” below to check placement.</p>
        </div>
      </div>
      <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs font-medium leading-relaxed text-amber-900"><ShieldAlert size={16} className="mt-0.5 shrink-0" />
        <span>An inserted signature image is <b>not</b> a legally validated digital signature. Valid electronic signatures under the IT Act need a Digital Signature Certificate (DSC) or Aadhaar eSign, which MedScript does not implement yet. For maximum validity, print and sign by hand.</span></div>
      {pad && <SignaturePad onClose={() => setPad(false)} onSave={async (u) => { await patch({ dataUrl: u, source: 'draw' }); setPad(false); toast('Signature saved'); }} />}
    </Card>
  );
}
function Slider({ label, unit, min, max, v, on }: { label: string; unit: string; min: number; max: number; v: number; on: (v: number) => void }) {
  return (<div><div className="mb-1 flex justify-between text-xs font-bold uppercase tracking-wide text-slate-600"><span>{label}</span><span className="text-navy">{v} {unit}</span></div>
    <input type="range" min={min} max={max} value={v} onChange={(e) => on(Number(e.target.value))} className="w-full accent-brand" aria-label={label} /></div>);
}

/* ---------------- Seal ---------------- */
function SealCard({ s }: { s: AppSettings }) {
  const toast = useToast();
  const sl = s.seal;
  const clinic = s.clinics.find((c) => c.id === s.defaultClinicId) || s.clinics[0];
  const patch = (x: Partial<AppSettings['seal']>) => updateSettings((c) => { c.seal = { ...c.seal, ...x }; });
  const ok = sealPossible(s.doctor);
  const [url, setUrl] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { setUrl(sl.mode === 'generated' && ok ? renderSeal(sl, s.doctor, clinic) : sl.mode === 'uploaded' ? sl.uploaded : ''); }, [s]); // eslint-disable-line
  const toggles: [keyof AppSettings['seal'], string][] = [...(sl.style === 'classic' ? [['showSymbol', 'Symbol']] as [keyof AppSettings['seal'], string][] : []), ['showName', "Doctor's name"], ['showQuals', 'Qualifications'], ['showSpecialty', 'Specialty'], ['showReg', 'Registration number'], ['showClinic', 'Clinic name']];
  return (
    <Card className="space-y-4 p-5">
      <div><h2 className="flex items-center gap-2 text-lg font-extrabold"><Stamp size={19} /> Clinic stamp / seal</h2><p className="text-sm text-slate-600">Generate a stamp from your verified profile, or upload your existing stamp.</p></div>
      <div className="flex flex-wrap gap-2">
        {([['none', 'No stamp'], ['generated', 'Generate from profile'], ['uploaded', 'Upload my stamp']] as const).map(([m, l]) => <Chip key={m} active={sl.mode === m} onClick={() => patch({ mode: m })}>{l}</Chip>)}
      </div>
      {sl.mode === 'generated' && !ok && <div className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Add your full name and registration number in Doctor profile first. The stamp uses only details you have entered.</div>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={cx('flex min-h-[200px] items-center justify-center rounded-xl border border-slate-200 p-3', checker)}>
          {url ? <img src={url} alt="Stamp preview" className="max-h-52 max-w-full object-contain" /> : <span className="text-sm font-semibold text-slate-400">No stamp</span>}
        </div>
        <div className="space-y-3">
          {sl.mode === 'generated' && (
            <>
              <div><span className="lbl">Format</span><div className="flex gap-2">{(['classic', 'circle', 'rect'] as const).map((f) => <Chip key={f} active={sl.style === f} onClick={() => patch({ style: f, ...(f === 'classic' && sl.widthMm < 45 ? { widthMm: 52 } : f === 'circle' ? { widthMm: 34 } : {}) })}>{f === 'classic' ? 'Classic' : f === 'circle' ? 'Circular' : 'Boxed'}</Chip>)}</div></div>
              <div><span className="lbl">Ink</span><div className="flex gap-2">{(['blue', 'black', 'red'] as const).map((f) => <Chip key={f} active={sl.ink === f} onClick={() => patch({ ink: f })}>{f[0].toUpperCase() + f.slice(1)}</Chip>)}</div></div>
              <div><span className="lbl">Include</span><div className="flex flex-wrap gap-x-4 gap-y-1.5">{toggles.map(([k, l]) => <label key={k} className="flex items-center gap-1.5 text-sm font-semibold"><input type="checkbox" checked={k === 'showSymbol' ? sl.showSymbol !== false : (sl[k] as boolean)} onChange={(e) => patch({ [k]: e.target.checked } as any)} /> {l}</label>)}</div></div>
            </>
          )}
          {sl.mode === 'uploaded' && (
            <div>
              <input ref={file} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { await patch({ uploaded: await cleanStamp(await fileToDataUrl(f)), widthMm: Math.max(sl.widthMm, 48) }); toast('Stamp cleaned and saved. Rotate if it is upside down.'); } e.target.value = ''; }} />
              <Btn variant="secondary" size="sm" onClick={() => file.current?.click()}><Upload size={15} /> {sl.uploaded ? 'Replace stamp image' : 'Upload stamp image'}</Btn>
              {sl.uploaded && <div className="mt-2 flex gap-2"><Btn variant="secondary" size="sm" onClick={async () => patch({ uploaded: await rotateDataUrl(sl.uploaded, 90) })}>Rotate 90°</Btn><Btn variant="secondary" size="sm" onClick={async () => patch({ uploaded: await rotateDataUrl(sl.uploaded, 180) })}>Flip upside down</Btn></div>}
              <p className="mt-1 text-xs text-slate-500">Photo of your stamp is fine: paper background is removed automatically. Best: stamp on plain white paper, good light, straight from above.</p>
            </div>
          )}
          {sl.mode !== 'none' && (
            <>
              <Slider label="Stamp size" unit="mm" min={22} max={70} v={sl.widthMm} on={(v) => patch({ widthMm: v })} />
              <Slider label="Nudge left / right" unit="mm" min={-20} max={20} v={sl.offsetX} on={(v) => patch({ offsetX: v })} />
              <Slider label="Nudge up / down" unit="mm" min={-10} max={10} v={sl.offsetY} on={(v) => patch({ offsetY: v })} />
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
function SamplePreview() {
  return <div className="flex justify-end"><SampleRx label="Preview sample prescription" className="inline-flex items-center gap-2 rounded-xl bg-teal px-4 py-2.5 text-sm font-bold text-white" /></div>;
}

/* ---------------- Layout ---------------- */
/** a small live copy of a sample prescription that follows the style, colour and text size chosen above it */
function LivePreview({ s }: { s: AppSettings }) {
  const [lang, setLang] = useState<Lang>('en'); const [blob, setBlob] = useState<Blob | null>(null);
  const key = JSON.stringify([s.layout, lang, s.clinics.map((c) => [c.id, c.side])]);
  useEffect(() => {
    let off = false;
    const t = setTimeout(async () => {
      try { const { rx, snap } = liveSample(s, lang); const r = await buildPdf(rx, snap, { draft: false, showLogo: true, showSignature: true, showStamp: true }); if (!off) setBlob(r.blob); } catch (e) { console.error(e); }
    }, 350);
    return () => { off = true; clearTimeout(t); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-100 p-3">
      <div className="mb-2 flex items-center gap-2"><span className="text-sm font-bold">Live preview</span>
        {([['en', 'English'], ['hi', 'हिंदी']] as [Lang, string][]).map(([v, l]) => <Chip key={v} active={lang === v} onClick={() => setLang(v)}>{l}</Chip>)}</div>
      <div className="mx-auto max-w-[520px]"><PdfPreview blob={blob} /></div>
      <p className="mt-1 text-center text-xs text-slate-500">Dummy doctor and patient. Your own style, colour, text size and services.</p>
    </div>
  );
}
function LayoutCard({ s }: { s: AppSettings }) {
  const L = s.layout;
  const patch = (x: Partial<AppSettings['layout']>) => updateSettings((c) => { c.layout = { ...c.layout, ...x }; });
  const [note, setNote] = useState(L.footerNote);
  const Sw = ({ k, label, hint }: { k: keyof AppSettings['layout']; label: string; hint?: string }) => (
    <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-brand" checked={L[k] as boolean} onChange={(e) => patch({ [k]: e.target.checked } as any)} /><span><span className="block text-sm font-bold">{label}</span>{hint && <span className="text-xs text-slate-500">{hint}</span>}</span></label>
  );
  const d = s.doctor;
  const checks: [boolean, string][] = [
    [!!d.fullName.trim(), 'Doctor name printed'], [!!d.qualifications.trim(), 'Qualifications printed'], [!!d.regNo.trim(), 'Registration number printed (NMC requires this)'],
    [!!d.regCouncil.trim(), 'Registering council printed'], [L.nameDisplay === 'generic' && L.genericCaps, 'Medicines by generic name in capital letters (NMC)'], [true, 'Patient name, age/sex and date printed'], [!!s.signature.dataUrl, 'Doctor signature available'],
  ];
  return (
    <>
      <Card className="space-y-4 p-5">
        <div><h2 className="text-lg font-extrabold">Prescription layout</h2><p className="text-sm text-slate-600">A4, selectable text, built for print.</p></div>
        <div><span className="lbl">Medicine names</span>
          <div className="flex flex-wrap gap-2"><Chip active={L.nameDisplay === 'generic'} onClick={() => patch({ nameDisplay: 'generic' })}>Generic first (NMC recommended)</Chip><Chip active={L.nameDisplay === 'brand'} onClick={() => patch({ nameDisplay: 'brand' })}>Brand in CAPS, salt small below</Chip></div></div>
        <div><span className="lbl">New prescription screen</span>
          <div className="flex flex-wrap gap-2"><Chip active={L.rxFlow !== true} onClick={() => patch({ rxFlow: false })}>Classic (columns)</Chip><Chip active={L.rxFlow === true} onClick={() => patch({ rxFlow: true })}>One flow (new)</Chip></div>
          <p className="mt-1 text-xs text-slate-500">Classic keeps the side-by-side columns. One flow shows everything top to bottom, with a Preview button.</p></div>
        <div><span className="lbl">Prescription style</span>
          <div className="flex flex-wrap gap-2">{RX_STYLES.map(([k, n]) => <Chip key={k} active={(L.style || 'classic') === k} onClick={() => patch({ style: k })}>{n}</Chip>)}</div>
          <p className="mt-1 text-xs text-slate-500">{RX_STYLES.find(([k]) => k === (L.style || 'classic'))?.[2]}</p></div>
        <div><span className="lbl">Prescription colour</span>
          <div className="flex flex-wrap gap-2">{RX_COLOURS.map(([hex, n]) => { const on = (L.accent || '') === hex; return (
            <button key={n} type="button" onClick={() => patch({ accent: hex })} aria-pressed={on} className={'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ' + (on ? 'border-2 border-slate-900 bg-white ring-2 ring-slate-300' : 'border-slate-300 bg-white')}>
              <span className="inline-block h-4 w-4 rounded-full border border-black/10" style={{ background: hex || '#3a86c8' }} />{n}{on ? ' \u2713' : ''}</button>); })}</div>
          <p className="mt-1 text-xs text-slate-500">Changes the headings, lines and boxes on the prescriptions you make. Sky blue is the standard.</p></div>
        <LivePreview s={s} />
        <div><span className="lbl">Text size</span><div className="flex gap-2"><Chip active={L.fontScale === 'normal'} onClick={() => patch({ fontScale: 'normal' })}>Normal</Chip><Chip active={L.fontScale === 'large'} onClick={() => patch({ fontScale: 'large' })}>Large</Chip></div></div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Sw k="genericCaps" label="Generic names in CAPITAL LETTERS" hint="NMC: legibly and preferably in capitals" />
          <Sw k="showComposition" label="Print composition under each medicine (always printed when the brand name comes first)" />
          <Sw k="showPhone" label="Print patient phone number" />
          <Sw k="sealLeft" label="Stamp on the left of signature" hint="Turn off to place the stamp at the far right" />
        </div>
        <Field label="Custom footer line (optional)"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => patch({ footerNote: note })} placeholder="e.g. Not valid for medico-legal purposes" /></Field>
      </Card>
      <Card className="p-5">
        <h3 className="mb-2 flex items-center gap-2 font-extrabold"><BadgeCheck size={18} className="text-teal" /> NMC-style checklist</h3>
        <ul className="space-y-1.5 text-sm font-semibold">{checks.map(([ok, t]) => <li key={t} className={cx('flex items-center gap-2', ok ? 'text-teal-700' : 'text-amber-700')}>{ok ? <Check size={16} /> : <AlertTriangle size={16} />} {t}</li>)}</ul>
        <p className="mt-3 text-xs text-slate-500">Based on the Indian Medical Council (Professional Conduct, Etiquette and Ethics) Regulations 2002: registration number on every prescription, generic names written legibly, preferably in capital letters. This is a helper, not legal advice.</p>
      </Card>
    </>
  );
}

function LangCard({ s }: { s: AppSettings }) {
  const toast = useToast();
  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-lg font-extrabold">Default language</h2>
      <p className="text-sm text-slate-600">Patient instruction line and advice print in one language only: English or Hindi (Devanagari). You can switch it, or turn the instruction line off, on each prescription.</p>
      <div className="flex gap-2">{([['en', 'English'], ['hi', 'हिंदी']] as [Lang, string][]).map(([v, l]) => <Chip key={v} active={s.defaultLang === v || (v === 'hi' && s.defaultLang === 'both')} onClick={() => updateSettings((x) => { x.defaultLang = v; })}>{l}</Chip>)}</div>
      <Field label="Default follow-up (days)"><input type="number" min="0" className="field w-32" defaultValue={s.defaultFollowUpDays} onBlur={(e) => { updateSettings((x) => { x.defaultFollowUpDays = Math.max(0, Number(e.target.value) || 0); }); toast('Saved'); }} /></Field>
    </Card>
  );
}

function FavCard() {
  const idx = useMedicineIndex();
  const [lib, setLib] = useState(false);
  const favs = idx ? idx.all.filter((m) => idx.meta.get(m.id)?.favourite) : [];
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center justify-between"><div><h2 className="text-lg font-extrabold">Favourite medicines</h2><p className="text-sm text-slate-600">Shown as one-tap chips in the prescription builder.</p></div><Btn onClick={() => setLib(true)}><Plus size={16} /> Browse library</Btn></div>
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">{favs.map((m) => <MedRow key={m.id} m={m} fav onFav={() => toggleFavourite(m.id)} />)}</div>
      {!favs.length && <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500"><Star className="mx-auto mb-1" size={18} /> No favourites yet. Open the library and tap the star next to a medicine.</div>}
      {lib && <DrugLibrary onClose={() => setLib(false)} />}
    </Card>
  );
}

function BackupCard({ s }: { s: AppSettings }) {
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<any>(null);
  const [wipe, setWipe] = useState(false);
  const [typed, setTyped] = useState('');
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null)); }, []);
  const [drv, setDrv] = useState(''); const [dfiles, setDfiles] = useState<DriveFile[] | null>(null);
  const counts = useLiveQuery(async () => ({ p: await db.patients.count(), r: await db.prescriptions.count(), a: await db.audit.count() }), []);
  async function doExport() {
    const data = await exportAll();
    download(new Blob([JSON.stringify(data)], { type: 'application/json' }), `MedScript_backup_${toISODate(new Date())}.json`);
    toast('Backup downloaded. Keep it somewhere safe.');
  }
  async function run(mode: 'merge' | 'replace') {
    try {
      if (mode === 'replace') { const cur = await exportAll(); download(new Blob([JSON.stringify(cur)], { type: 'application/json' }), `MedScript_before_restore_${toISODate(new Date())}.json`); }
      await importAll(pending, mode); toast(mode === 'replace' ? 'Data restored. Your earlier data was saved as a "before_restore" file.' : 'Data restored', { ms: 6000 }); setPending(null);
    } catch (e: any) { toast(e.message, { tone: 'err' }); }
  }
  return (
    <Card className="space-y-4 p-5">
      <div><h2 className="text-lg font-extrabold">Backup & restore</h2><p className="text-sm text-slate-600">All data lives on this device. For an automatic cloud copy, sign in at Settings, then App, then Your account and sync. A backup file contains everything, including finalized prescriptions and the audit log.</p></div>
      <div className="grid grid-cols-3 gap-3 text-center">{[['Patients', counts?.p], ['Prescriptions', counts?.r], ['Audit entries', counts?.a]].map(([l, n]) => <div key={l as string} className="rounded-xl bg-slate-50 p-3"><div className="text-2xl font-extrabold">{n ?? '–'}</div><div className="text-xs font-bold uppercase text-slate-500">{l}</div></div>)}</div>
      <div className="text-sm font-semibold text-slate-600">Last backup: {s.lastBackupAt ? fmtDateTime(s.lastBackupAt) : 'never'}</div>
      {persisted !== null && <div className={`text-xs font-semibold ${persisted ? 'text-teal-700' : 'text-amber-800'}`}>{persisted ? 'Storage protection is on: the browser will not clear this data to free space.' : 'The browser may clear this data if the phone runs low on space. Install the app to the home screen and keep regular backups.'}</div>}
      <div className="flex flex-wrap gap-2">
        <Btn onClick={doExport}><Download size={16} /> Download backup</Btn>
        <input ref={file} hidden type="file" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setPending(JSON.parse(await f.text())); } catch { toast('That file is not a valid backup', { tone: 'err' }); } e.target.value = ''; }} />
        <Btn variant="secondary" onClick={() => file.current?.click()}><Upload size={16} /> Restore from file</Btn>
      </div>
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="text-sm font-extrabold text-navy">Google Drive backup</div>
        <p className="text-xs font-semibold text-slate-600">A copy goes to your own Google Drive, in a hidden app folder only MedScript can open. The latest 7 copies are kept. Needs the Google account you signed in with.</p>
        <div className="text-xs font-semibold text-slate-600">Last Drive backup: {s.driveBackupAt ? fmtDateTime(s.driveBackupAt) : 'never'}</div>
        <div className="flex flex-wrap gap-2">
          <Btn disabled={!!drv} onClick={async () => { setDrv('Backing up…'); try { await driveBackupNow(); toast('Backed up to Google Drive'); } catch (e) { toast(driveMsg(e), { tone: 'err', ms: 7000 }); } setDrv(''); }}><Cloud size={16} /> {drv === 'Backing up…' ? drv : 'Back up to Drive now'}</Btn>
          <Btn variant="secondary" disabled={!!drv} onClick={async () => { setDrv('Loading…'); try { setDfiles(await driveList()); } catch (e) { toast(driveMsg(e), { tone: 'err', ms: 7000 }); } setDrv(''); }}><Upload size={16} /> Restore from Drive</Btn>
        </div>
        {driveAutoAvailable() && (
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-sm font-extrabold text-navy">Automatic backup (no taps)</div>
            <p className="mt-0.5 text-xs font-semibold text-slate-600">Allow Google Drive once. After that, MedScript backs up by itself once a day when you open the app. It can only reach its own hidden app folder, never your other files. You can switch it off any time.</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {s.driveAuto
                ? (<><span className="text-xs font-extrabold text-emerald-700">On</span><Btn size="sm" variant="secondary" disabled={!!drv} onClick={async () => { setDrv('Working…'); await driveAutoDisconnect(); toast('Automatic backup is off'); setDrv(''); }}>Turn off</Btn></>)
                : <Btn size="sm" disabled={!!drv} onClick={async () => { setDrv('Working…'); try { if (await driveAutoConnect()) { toast('Automatic backup is on'); try { await driveBackupNow(false); } catch { /* the first copy goes on the next open */ } } else toast('Google Drive was not allowed', { tone: 'err' }); } catch (e) { toast(driveMsg(e), { tone: 'err', ms: 7000 }); } setDrv(''); }}><Cloud size={14} /> Turn on automatic backup</Btn>}
            </div>
          </div>
        )}
        <label className="flex items-center gap-2 text-xs font-bold text-slate-700"><input type="checkbox" checked={s.driveRemind === true} onChange={() => updateSettings((x) => { x.driveRemind = !x.driveRemind; })} /> Remind me once a day when I open the app, with a one-tap Drive backup</label>
        {dfiles && <div className="space-y-1">{!dfiles.length && <div className="text-xs font-semibold text-slate-500">No backups on Drive yet.</div>}{dfiles.map((f) => <button key={f.id} type="button" className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm font-bold hover:border-brand" onClick={async () => { try { setPending(await driveDownload(f.id)); setDfiles(null); } catch (e) { toast(driveMsg(e), { tone: 'err', ms: 7000 }); } }}><span>{fmtDateTime(new Date(f.createdTime).getTime())}</span><span className="text-xs font-semibold text-slate-500">{f.size ? Math.round(Number(f.size) / 1024) + ' KB' : ''}</span></button>)}</div>}
      </div>
      <div className="border-t border-slate-100 pt-3"><Btn variant="danger" size="sm" onClick={() => setWipe(true)}><Trash2 size={14} /> Erase all data on this device</Btn></div>
      {pending && (
        <Modal title="Restore backup" onClose={() => setPending(null)}>
          <p className="mb-3 text-sm">Backup from <b>{pending.exportedAt ? new Date(pending.exportedAt).toLocaleString('en-IN') : 'unknown date'}</b> with {pending.data?.prescriptions?.length ?? 0} prescriptions and {pending.data?.patients?.length ?? 0} patients.</p>
          <div className="space-y-2"><Btn className="w-full" onClick={() => run('merge')}>Merge into current data (safe)</Btn><Btn className="w-full" variant="danger" onClick={() => run('replace')}>Replace everything on this device</Btn></div>
          <p className="mt-2 text-xs text-slate-500">Merge keeps your existing finalized prescriptions and anything edited more recently on this device. Replace first downloads a copy of the current data, then swaps it for the backup.</p>
        </Modal>
      )}
      {wipe && (
        <Modal title="Erase all data?" onClose={() => setWipe(false)} footer={<ModalFooter><Btn variant="secondary" onClick={() => setWipe(false)}>Cancel</Btn><Btn variant="danger" disabled={typed !== 'DELETE'} onClick={async () => { await wipeAll(); toast('All data erased'); setTimeout(() => location.reload(), 600); }}>Erase everything</Btn></ModalFooter>}>
          <p className="mb-2 text-sm text-slate-700">This permanently deletes patients, prescriptions, templates, signature, stamp and settings from this device. Download a backup first.</p>
          <input className="field" placeholder="Type DELETE to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </Modal>
      )}
    </Card>
  );
}

function AppCard() {
  const inst = useInstall();
  const upd = useUpdate();
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const [persist, setPersist] = useState<boolean | null>(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersist).catch(() => setPersist(null)); }, []);
  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-lg font-extrabold">Application</h2>
      <div className="rounded-xl bg-slate-50 p-4">
        <div className="font-bold">Install MedScript</div>
        {inst.standalone ? <p className="text-sm text-teal-700">Installed: running as an app.</p> : inst.canInstall ? <Btn className="mt-2" onClick={inst.install}><Smartphone size={16} /> Install app</Btn>
          : <p className="mt-1 text-sm text-slate-600">{inst.ios ? 'On iPhone/iPad: tap Share, then “Add to Home Screen”.' : 'Use your browser menu → “Install app” / “Add to Home screen”.'}</p>}
      </div>
      <div className="rounded-xl bg-slate-50 p-4">
        <div className="font-bold">App updates</div>
        {upd.available ? <><p className="mt-1 text-sm font-semibold text-teal-700">A new version is ready.</p><Btn className="mt-2" onClick={upd.apply}>Update now</Btn></> : <>
          <p className="mt-1 text-sm text-slate-600">New versions appear as an “Update now” banner. You can also check by hand.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Btn variant="secondary" disabled={checking} onClick={async () => {
              setChecking(true);
              const r = await upd.check();
              setChecking(false);
              if (r === 'available') toast('New version found. Tap “Update now”.');
              else if (r === 'latest') toast('You already have the latest version.');
              else if (r === 'offline') toast('You are offline. Connect to the internet and try again.', { tone: 'err' });
              else toast('Could not check right now. Try “Still old? Force refresh”.', { tone: 'err', ms: 6000 });
            }}>{checking ? 'Checking…' : 'Check for updates'}</Btn>
            <button className="text-xs font-semibold text-slate-500 underline" onClick={() => { if (confirm('Reload the newest app files now? Your prescriptions and patients are not deleted.')) upd.forceRefresh(); }}>Still old? Force refresh</button>
          </div></>}
        <p className="mt-2 text-[11px] text-slate-400">This version: {__BUILD__}</p>
      </div>
      <ul className="space-y-1.5 text-sm font-medium text-slate-700">
        <li>• Works offline after the first load. Your data is stored on this device (IndexedDB).</li>
        <li>• Persistent storage: {persist === null ? 'unknown' : persist ? 'granted' : 'not granted (take regular backups)'}</li>
        <li>• Version 1.0 · prepared for secure cloud sync later (every record has a unique ID and update time).</li>
      </ul>
    </Card>
  );
}
