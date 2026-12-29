import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, ArrowRight, BellRing, Check, FilePlus2, MessageCircle, MousePointer2, Pause, Play, QrCode, Receipt, UserPlus, Volume2, VolumeX, X } from 'lucide-react';
import { Mark } from '../Logo';
import RxPaper from './RxPaper';
import { cx } from '../../lib/util';

/* A short, self-playing walk through a normal clinic day: add a patient, write the prescription, make the bill, set the follow-up, online booking.
   Everything on the screens is sample data. Nothing here reads or writes the doctor's records. */

const STAGES = [
  { k: 'patient', Icon: UserPlus, t: 'Add a patient', subs: ['Tap New appointment', 'Type name, age and mobile', 'The patient is saved and arrives'], tip: 'Patients who book by QR are already in this list. No typing needed.' },
  { k: 'rx', Icon: FilePlus2, t: 'Write the prescription', subs: ['Diagnosis and site', 'Medicines and advice, from your templates', 'Review, finalize, share the PDF'], tip: 'Repeat last Rx copies the previous visit for a follow-up.' },
  { k: 'bill', Icon: Receipt, t: 'Make the bill', subs: ['Create bill appears once the prescription is final', 'Fees and stock items fill in by themselves', 'Take payment: Cash, UPI or Card'], tip: 'Set your fees once in Masters. Part payments are fine.' },
  { k: 'follow', Icon: BellRing, t: 'Follow-up', subs: ['Pick the next visit date', 'Patients who are due show on the Dashboard', 'Remind opens WhatsApp. You press send'], tip: 'Nothing goes out by itself, and messages never carry a diagnosis.' },
  { k: 'book', Icon: QrCode, t: 'Online booking', subs: ['Print or share your QR', 'The patient picks a slot on their phone', 'The booking shows up on your desk'], tip: 'Patients install nothing and need no account.' },
] as const;
const SUB_MS = 3400;
/* Voice-over lines, one per sub-step (same order as STAGES). Recorded in public/tour/s<stage><step>.mp3 (female voice); the device's own female voice is the fallback. Keep text and recordings in step. */
const SAY = [
  ['Welcome to MedScript. Let us follow one patient through a normal clinic day. First, add the patient. Press New appointment.', 'Type the name, age and mobile number. That is all you need.', 'The patient is saved and shows up as a card. The card always shows the next step as one button.'],
  ['Now the prescription. Add the diagnosis, then tap the site, the side and the type of case.', 'Add medicines and advice. You can pull them from your own templates, so this takes seconds.', 'Review, finalize, and send the prescription PDF on WhatsApp, or print it.'],
  ['Once the prescription is final, a Create bill button appears on the card.', 'Your fees and stock items fill in by themselves. Set your fees once in Masters.', 'Take the payment by cash, UPI or card. Part payments are fine, and stock goes down automatically.'],
  ['For the follow-up, just pick the next visit date, and any tests to bring.', 'Patients who are due show up on your Dashboard.', 'Press Remind. WhatsApp opens with the message already written. You only press send.'],
  ['Last, online booking. Print your QR poster, or send the link.', 'The patient picks a slot on their own phone. Nothing to install, no account.', 'The booking appears on your desk. That is the whole day. You are ready to start.'],
];
const VKEY = 'ms-tour-voice';
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
function pickVoice(): SpeechSynthesisVoice | undefined {
  const vs = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const bad = /\b(male|david|mark|ravi|hemant|daniel|alex|george|james|guy|fred|rishi|aaron|arthur|thomas|oliver)\b/i;
  const good = /(heera|neerja|veena|aditi|google uk english female|google us english|samantha|zira|aria|jenny|female|karen|moira|tessa|serena|libby|sonia|natasha|catherine|susan)/i;
  const ok = vs.filter((v) => !bad.test(v.name));
  const rank = (v: SpeechSynthesisVoice) => (good.test(v.name) ? 0 : 5) + (/en-IN/i.test(v.lang) ? 0 : /en-GB|en-AU/i.test(v.lang) ? 1 : 2);
  return [...ok].sort((a, b) => rank(a) - rank(b))[0];
}

function useTyped(text: string, run = true, speed = 60) {
  const [n, setN] = useState(0);
  useEffect(() => { setN(0); if (!run) return; const t = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(t), x) : x + 1)), speed); return () => clearInterval(t); }, [text, run, speed]);
  return text.slice(0, n);
}
function useCount(to: number, run = true) {
  const [v, setV] = useState(0);
  useEffect(() => { setV(0); if (!run) return; const t0 = Date.now(); const t = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / 1100); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p >= 1) clearInterval(t); }, 40); return () => clearInterval(t); }, [to, run]);
  return v;
}
const inr = (n: number) => '₹ ' + n.toLocaleString('en-IN');

function Win({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white text-navy shadow-2xl shadow-black/40 ring-1 ring-white/10">
      <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-rose-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
        <span className="ml-2 text-[11px] font-extrabold text-slate-500">{title}</span>
        <span className="ml-auto rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800">Sample data</span>
      </div>
      <div className="relative min-h-[340px] p-4">{children}</div>
    </div>
  );
}
const Cursor = () => <MousePointer2 size={22} className="ob-cursor pointer-events-none absolute -bottom-3 right-2 z-10 fill-navy text-white drop-shadow" />;
const Chip = ({ on, children }: { on?: boolean; children: React.ReactNode }) => <span className={cx('inline-flex items-center rounded-full border-2 px-3 py-1 text-xs font-bold transition', on ? 'border-brand bg-brand-50 text-brand' : 'border-slate-200 bg-white text-slate-500')}>{children}</span>;
const Btn = ({ children, ring, tone = 'brand' }: { children: React.ReactNode; ring?: boolean; tone?: 'brand' | 'teal' | 'green' }) => <span className={cx('relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-bold text-white', tone === 'brand' ? 'bg-brand' : tone === 'teal' ? 'bg-teal' : 'bg-green-600', ring && 'ob-pulse')}>{children}</span>;
const Row = ({ children, d = 0 }: { children: React.ReactNode; d?: number }) => <div className="ob-rise flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2" style={{ animationDelay: d + 's' }}>{children}</div>;

function PatientScreen({ sub, when }: { sub: number; when: string }) {
  const name = useTyped('TEST Patient', sub === 1, 70), mob = useTyped('9876543210', sub === 1 && name.length === 12, 60);
  if (sub === 0) return <Win title="Appointments"><div className="space-y-2.5">
    <div className="flex items-center justify-between"><div className="text-lg font-extrabold">Appointments</div><div className="relative"><Btn ring><UserPlus size={14} /> New appointment</Btn><Cursor /></div></div>
    <Row d={0.1}><div><div className="text-sm font-extrabold">TEST Patient Two · 41y</div><div className="text-[11px] font-semibold text-slate-500">11:00 AM · Token 2 · Booked online</div></div><span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-800">Booked</span></Row>
    <Row d={0.25}><div><div className="text-sm font-extrabold">TEST Patient Three · 42y</div><div className="text-[11px] font-semibold text-slate-500">11:30 AM · Token 3 · Walk-in</div></div><span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-800">Waiting</span></Row>
  </div></Win>;
  if (sub === 1) return <Win title="New patient"><div className="space-y-3">
    <div className="text-lg font-extrabold">New patient</div>
    <div><div className="lbl">Full name</div><div className="field flex h-11 items-center">{name}<span className="ob-blink ml-0.5 h-5 w-0.5 bg-brand" /></div></div>
    <div className="grid grid-cols-3 gap-2"><div><div className="lbl">Age</div><div className="field flex h-11 items-center">{name.length === 12 ? '45' : ''}</div></div><div className="col-span-2"><div className="lbl">Sex</div><div className="flex h-11 items-center gap-2"><Chip on={name.length === 12}>Male</Chip><Chip>Female</Chip></div></div></div>
    <div><div className="lbl">Mobile</div><div className="field flex h-11 items-center">{mob ? '+91 ' + mob : ''}</div></div>
    <label className="flex items-center gap-2 text-xs font-bold text-slate-600"><span className="flex h-4 w-4 items-center justify-center rounded bg-brand text-white"><Check size={11} strokeWidth={4} /></span> Open a welcome WhatsApp</label>
  </div></Win>;
  return <Win title="Appointments"><div className="space-y-3">
    <div className="ob-pop mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal text-white"><Check size={26} strokeWidth={3} /></div>
    <div className="text-center text-sm font-extrabold text-teal-700">Patient saved</div>
    <div className="ob-rise rounded-2xl border-2 border-brand bg-brand-50/40 p-3" style={{ animationDelay: '.2s' }}>
      <div className="flex items-start justify-between"><div><div className="text-sm font-extrabold">TEST Patient · 45y · Male</div><div className="text-[11px] font-semibold text-slate-500">P-00001 · {when} · Token 4</div></div><span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-extrabold text-teal-700">Arrived</span></div>
      <div className="relative mt-3 inline-block"><Btn ring tone="teal"><FilePlus2 size={14} /> Start prescription</Btn></div>
    </div>
    <p className="text-center text-[11px] font-semibold text-slate-500">The card always shows the next step as one button.</p>
  </div></Win>;
}

function RxScreen({ sub }: { sub: number }) {
  const dx = useTyped('Knee osteoarthritis', sub === 0, 55);
  if (sub === 0) return <Win title="New prescription"><div className="space-y-3">
    <div className="text-lg font-extrabold">TEST Patient</div>
    <div><div className="lbl">Diagnosis</div><div className="field flex h-11 items-center">{dx}<span className="ob-blink ml-0.5 h-5 w-0.5 bg-brand" /></div></div>
    <div><div className="lbl">Site</div><div className="flex flex-wrap gap-2"><Chip on>Knee</Chip><Chip>Hip</Chip><Chip>Shoulder</Chip><Chip>Spine</Chip></div></div>
    <div><div className="lbl">Side</div><div className="flex gap-2"><Chip>Left</Chip><Chip on={dx.length > 8}>Right</Chip><Chip>Both</Chip></div></div>
    <div><div className="lbl">Case</div><div className="flex gap-2"><Chip on>Non-trauma</Chip><Chip>Trauma</Chip></div></div>
  </div></Win>;
  if (sub === 1) return <Win title="New prescription"><div className="space-y-2">
    <div className="flex items-center justify-between"><div className="text-sm font-extrabold">Medicines</div><span className="rounded-lg bg-brand-50 px-2 py-1 text-[11px] font-extrabold text-brand">From my template</span></div>
    {[['Tab. Paracetamol 650 mg', '1-0-1 · 5 days'], ['Cap. Calcium + Vitamin D3', '0-0-1 · 30 days'], ['Topical gel', 'Twice daily · 10 days']].map(([a, b], i) => <Row key={a} d={0.15 + i * 0.4}><div><div className="text-[13px] font-extrabold">{a}</div><div className="text-[11px] font-semibold text-slate-500">{b}</div></div><Check size={16} className="text-teal" strokeWidth={3} /></Row>)}
    <div className="pt-1 text-sm font-extrabold">Advice</div>
    <div className="flex flex-wrap gap-2">{['Ice 15 min', 'Knee ROM exercises', 'Avoid squatting'].map((x, i) => <span key={x} className="ob-pop rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700" style={{ animationDelay: 1.5 + i * 0.25 + 's' }}>{x}</span>)}</div>
  </div></Win>;
  return <Win title="Review and finalize"><div className="grid grid-cols-[1fr_auto] items-start gap-3">
    <div className="mx-auto w-full max-w-[200px] -rotate-1"><RxPaper name="Dr. Anita Sharma" quals="MBBS, MS (Orthopaedics)" reg="RMC 12345" phone="9876543210" clinic="Sample Ortho & Fracture Clinic" address="12 Sample Road" timings="Mon-Sat 5-8 PM" accent="#2563EB" style="classic" hasStamp flat /></div>
    <div className="space-y-2 pt-2"><span className="ob-pop inline-flex items-center gap-1 rounded-full bg-teal px-2.5 py-1 text-[11px] font-extrabold text-white"><Check size={12} strokeWidth={3} /> Final</span>
      <div className="relative"><Btn ring tone="green"><MessageCircle size={14} /> Send PDF</Btn></div><Btn>Print</Btn></div>
  </div></Win>;
}

function BillScreen({ sub }: { sub: number }) {
  const total = useCount(1700, sub === 1);
  if (sub === 0) return <Win title="Appointments"><div className="space-y-3">
    <div className="rounded-2xl border border-slate-200 p-3"><div className="flex items-start justify-between"><div><div className="text-sm font-extrabold">TEST Patient · 45y</div><div className="text-[11px] font-semibold text-slate-500">Knee osteoarthritis · prescription final</div></div><span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-extrabold text-teal-700">Seen</span></div>
      <div className="relative mt-3 inline-block"><Btn ring><Receipt size={14} /> Create bill</Btn><Cursor /></div></div>
    <p className="text-[11px] font-semibold text-slate-500">The button shows up by itself once the prescription is final.</p>
  </div></Win>;
  if (sub === 1) return <Win title="New bill"><div className="space-y-2">
    <div className="text-lg font-extrabold">Bill · TEST Patient</div>
    <Row d={0.1}><span className="text-[13px] font-bold">OPD consultation</span><span className="text-[13px] font-extrabold">{inr(500)}</span></Row>
    <Row d={0.5}><span className="text-[13px] font-bold">Knee brace (from stock)</span><span className="text-[13px] font-extrabold">{inr(1200)}</span></Row>
    <div className="ob-rise flex items-center justify-between rounded-xl bg-navy px-3 py-2.5 text-white" style={{ animationDelay: '.9s' }}><span className="text-sm font-bold">Total</span><span className="text-lg font-extrabold">{inr(total)}</span></div>
    <p className="text-[11px] font-semibold text-slate-500">Rates come from Masters. A rate you type is remembered.</p>
  </div></Win>;
  return <Win title="Payment"><div className="space-y-3">
    <div className="text-lg font-extrabold">Take payment · {inr(1700)}</div>
    <div className="flex gap-2"><Chip>Cash</Chip><Chip on>UPI</Chip><Chip>Card</Chip><Chip>Other</Chip></div>
    <div className="ob-pop flex items-center gap-2 rounded-xl bg-teal-50 px-3 py-3 text-teal-700"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal text-white"><Check size={16} strokeWidth={3} /></span><div><div className="text-sm font-extrabold">Paid {inr(1700)} by UPI</div><div className="text-[11px] font-semibold">Nothing due</div></div></div>
    <div className="ob-rise rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600" style={{ animationDelay: '.6s' }}>Stock updated: Knee brace 5 → 4</div>
  </div></Win>;
}

function FollowScreen({ sub, due, clinic }: { sub: number; due: string; clinic: string }) {
  if (sub === 0) return <Win title="Prescription: next visit"><div className="space-y-3">
    <div className="text-lg font-extrabold">Next visit</div>
    <div className="flex flex-wrap gap-2"><Chip>3d</Chip><Chip>1w</Chip><Chip on>2w</Chip><Chip>1m</Chip><Chip>Pick date</Chip></div>
    <div className="ob-pop inline-flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm font-extrabold text-brand">{due}</div>
    <div><div className="lbl">Tests to bring</div><div className="flex flex-wrap gap-2"><Chip on>X-ray knee AP/Lat</Chip><Chip>CBC</Chip></div></div>
    <p className="text-[11px] font-semibold text-slate-500">Prints in a box under the next visit date.</p>
  </div></Win>;
  if (sub === 1) return <Win title="Dashboard"><div className="space-y-2.5">
    <div className="text-lg font-extrabold">Follow-ups due</div>
    <Row d={0.1}><div><div className="text-sm font-extrabold">TEST Patient · due today</div><div className="text-[11px] font-semibold text-slate-500">Knee osteoarthritis · last seen 2 weeks ago</div></div><div className="relative"><Btn ring tone="green"><MessageCircle size={13} /> Remind</Btn><Cursor /></div></Row>
    <Row d={0.3}><div><div className="text-sm font-extrabold">TEST Patient Two · in 2 days</div><div className="text-[11px] font-semibold text-slate-500">Shoulder pain</div></div><span className="text-[11px] font-bold text-slate-400">Not yet</span></Row>
  </div></Win>;
  return <Win title="WhatsApp"><div className="space-y-3">
    <div className="rounded-2xl bg-[#e7f5e9] p-3"><div className="ob-rise ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] p-3 text-[13px] font-medium leading-snug text-slate-800 shadow-sm">Hello TEST Patient, this is a reminder for your follow-up visit at {clinic} on {due}. Please book a slot with us. Thank you.<div className="mt-1 text-right text-[10px] font-semibold text-slate-400">Ready to send</div></div></div>
    <div className="relative inline-block"><Btn ring tone="green"><MessageCircle size={14} /> Send</Btn></div>
    <p className="text-[11px] font-semibold text-slate-500">WhatsApp opens with this text written. You press send.</p>
  </div></Win>;
}

function BookScreen({ sub, qr }: { sub: number; qr: string }) {
  if (sub === 0) return <Win title="Booking link & QR"><div className="flex flex-wrap items-center gap-4">
    <div className="ob-pop rounded-xl border border-slate-200 bg-white p-2 shadow-card">{qr ? <img src={qr} alt="Sample booking QR" className="h-32 w-32" /> : <div className="h-32 w-32 rounded bg-slate-100" />}</div>
    <div className="min-w-0 flex-1 space-y-2"><div className="text-sm font-extrabold">Sample Ortho & Fracture Clinic</div><div className="flex flex-wrap gap-2"><Btn>Print poster</Btn><Btn tone="green"><MessageCircle size={13} /> Send link</Btn></div><p className="text-[11px] font-semibold text-slate-500">Stick the poster at reception, or send the link.</p></div>
  </div></Win>;
  if (sub === 1) return <Win title="Patient's phone"><div className="mx-auto max-w-[250px] space-y-3 rounded-3xl border-4 border-slate-800 bg-white p-3">
    <div className="text-center text-sm font-extrabold">Book an appointment</div>
    <div className="grid grid-cols-3 gap-1.5">{['10:30', '11:00', '11:30', '12:00', '12:30', '1:00'].map((t, i) => <span key={t} className={cx('rounded-lg border-2 py-1.5 text-center text-xs font-bold', i === 2 ? 'border-brand bg-brand-50 text-brand' : 'border-slate-200 text-slate-500')}>{t}</span>)}</div>
    <div className="relative"><span className="ob-pulse block rounded-lg bg-brand py-2 text-center text-[13px] font-bold text-white">Book slot</span><Cursor /></div>
  </div></Win>;
  return <Win title="Appointments"><div className="space-y-2.5">
    <div className="ob-pop flex items-center gap-2 rounded-xl bg-teal px-3 py-2 text-sm font-extrabold text-white"><BellRing size={16} /> New online booking</div>
    <Row d={0.3}><div><div className="text-sm font-extrabold">TEST Patient Four · 38y</div><div className="text-[11px] font-semibold text-slate-500">11:30 AM · Token 5 · Online booking</div></div><span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-800">Booked</span></Row>
    <Row d={0.5}><div><div className="text-sm font-extrabold">TEST Patient Two · 41y</div><div className="text-[11px] font-semibold text-slate-500">11:00 AM · Token 2</div></div><span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-800">Waiting</span></Row>
    <p className="text-[11px] font-semibold text-slate-500">The patient is already in your list. No typing.</p>
  </div></Win>;
}

export default function FlowTour({ onClose, cta, onSkip }: { onClose: () => void; cta: string; onSkip?: () => void }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [st, setSt] = useState(0), [sub, setSub] = useState(0), [play, setPlay] = useState(!reduce);
  const [qr, setQr] = useState('');
  const [voice, setVoice] = useState(() => { try { return localStorage.getItem(VKEY) !== '0'; } catch { return true; } });

  useEffect(() => { QRCode.toDataURL('https://book.medscript.co.in/', { margin: 1, width: 320 }).then(setQr).catch(() => {}); }, []);
  const total = STAGES.length * 3, at = st * 3 + sub, atEnd = at === total - 1;
  const go = (n: number) => { const x = Math.max(0, Math.min(total - 1, n)); setSt(Math.floor(x / 3)); setSub(x % 3); };
  const talking = voice && play;
  useEffect(() => { // play the recorded line for this sub-step (device voice as a fallback); move on when it ends
    if (!talking) return;
    let alive = true, next: ReturnType<typeof setTimeout> | undefined, guard: ReturnType<typeof setTimeout> | undefined;
    const finish = () => { if (!alive) return; alive = false; if (guard) clearTimeout(guard); if (!atEnd) next = setTimeout(() => go(at + 1), 700); };
    const ss = canSpeak() ? window.speechSynthesis : null;
    const fallback = () => {
      if (!alive) return;
      if (!ss) { guard = setTimeout(finish, SUB_MS); return; }
      const run = () => {
        if (!alive) return;
        if (!ss.getVoices().length) { guard = setTimeout(finish, SUB_MS); return; } // no voices on this device: timer
        const u = new SpeechSynthesisUtterance(SAY[st][sub]);
        const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN';
        u.rate = 0.95; u.pitch = 1.05; u.onend = finish; u.onerror = finish;
        ss.speak(u); guard = setTimeout(finish, 20000);
      };
      if (ss.getVoices().length) run(); else guard = setTimeout(run, 600);
    };
    const au = new Audio(new URL(`tour/s${st}${sub}.mp3`, document.baseURI).href);
    au.onended = finish; au.onerror = fallback;
    au.play().catch(fallback);
    return () => { alive = false; au.pause(); au.onended = null; au.onerror = null; if (next) clearTimeout(next); if (guard) clearTimeout(guard); ss?.cancel(); };
  }, [talking, at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (canSpeak()) window.speechSynthesis.cancel(); }, []);
  useEffect(() => { if (!play || atEnd || talking) return; const t = setTimeout(() => go(at + 1), SUB_MS); return () => clearTimeout(t); }, [play, at, atEnd, talking]); // eslint-disable-line react-hooks/exhaustive-deps
  const due = useMemo(() => { const d = new Date(); d.setDate(d.getDate() + 14); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }, []);
  const when = useMemo(() => new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }), []);
  const S = STAGES[st];
  const screen = [<PatientScreen key={'p' + sub} sub={sub} when={when} />, <RxScreen key={'r' + sub} sub={sub} />, <BillScreen key={'b' + sub} sub={sub} />, <FollowScreen key={'f' + sub} sub={sub} due={due} clinic="Sample Ortho & Fracture Clinic" />, <BookScreen key={'k' + sub} sub={sub} qr={qr} />][st];
  return (
    <div className="fixed inset-0 z-[46] flex flex-col overflow-hidden bg-gradient-to-br from-navy via-navy to-navy-700 text-white" role="dialog" aria-label="How MedScript works">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(rgba(255,255,255,.09)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-teal/30 blur-3xl" />
      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-4 lg:px-8 lg:pt-6">
        <div className="flex items-center gap-2.5"><Mark white className="h-7 w-auto" /><span className="text-lg font-extrabold tracking-tight">How MedScript works</span></div>
        <button onClick={onSkip || onClose} className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold text-white/70 hover:text-white">{onSkip ? 'Skip the tour' : <><X size={16} /> Close</>}</button>
      </div>
      <div className="scroll-thin relative mx-auto grid min-h-0 w-full max-w-6xl flex-1 gap-4 overflow-y-auto px-4 py-4 lg:grid-cols-[300px_1fr] lg:gap-8 lg:px-8 lg:py-6">
        <nav aria-label="Tour stages" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {STAGES.map((x, i) => (
            <button key={x.k} onClick={() => { setSt(i); setSub(0); }} aria-current={i === st ? 'step' : undefined} className={cx('flex shrink-0 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition lg:py-3.5', i === st ? 'border-white/40 bg-white/15 shadow-lg' : 'border-white/10 bg-white/5 hover:bg-white/10')}>
              <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', i < st ? 'bg-teal text-white' : i === st ? 'bg-white text-navy' : 'bg-white/10 text-white/70')}>{i < st ? <Check size={18} strokeWidth={3} /> : <x.Icon size={18} />}</span>
              <span className="min-w-0"><span className="block whitespace-nowrap text-sm font-extrabold lg:whitespace-normal">{x.t}</span><span className="hidden text-xs font-medium text-white/60 lg:block">{x.subs[0]}</span></span>
            </button>))}
        </nav>
        <div className="min-w-0 space-y-4">
          <div className="mx-auto w-full max-w-[560px]" key={st + '-' + sub}>{screen}</div>
          <div className="mx-auto w-full max-w-[560px]">
            <div className="ob-rise" key={'c' + st}>
              <div className="text-xs font-bold uppercase tracking-wide text-white/60">Step {st + 1} of {STAGES.length}</div>
              <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight">{S.t}</h2>
            </div>
            <ol className="mt-2.5 space-y-1.5">{S.subs.map((x, i) => (
              <li key={x}><button onClick={() => setSub(i)} className={cx('flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition', i === sub ? 'bg-white/15 text-white' : 'text-white/60 hover:bg-white/5')}>
                <span className={cx('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold', i < sub ? 'bg-teal text-white' : i === sub ? 'bg-white text-navy' : 'bg-white/15 text-white/70')}>{i < sub ? <Check size={12} strokeWidth={3} /> : i + 1}</span>{x}</button></li>))}</ol>
            <p className="mt-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium leading-relaxed text-white/75">{S.tip}</p>
          </div>
        </div>
      </div>
      <div className="relative border-t border-white/10 bg-navy/60 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 lg:px-8">
          <button onClick={() => go(at - 1)} disabled={at === 0} aria-label="Back" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 text-white hover:bg-white/10 disabled:opacity-30"><ArrowLeft size={18} /></button>
          <button onClick={() => setPlay(!play)} aria-label={play ? 'Pause' : 'Play'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 text-white hover:bg-white/10">{play && !atEnd ? <Pause size={17} /> : <Play size={17} />}</button>
          <button onClick={() => { const v = !voice; setVoice(v); try { localStorage.setItem(VKEY, v ? '1' : '0'); } catch { /* ignore */ } }} aria-pressed={voice} aria-label={voice ? 'Turn voice-over off' : 'Turn voice-over on'} title={voice ? 'Voice-over on' : 'Voice-over off'} className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-white hover:bg-white/10', voice ? 'border-white/60 bg-white/15' : 'border-white/25')}>{voice ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
          <div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-white/15 sm:block"><div className="h-full rounded-full bg-gradient-to-r from-brand to-teal transition-all duration-500" style={{ width: ((at + 1) / total) * 100 + '%' }} /></div>
          <span className="flex-1 sm:hidden" />
          {atEnd ? <button onClick={onClose} className="flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-[15px] font-extrabold text-navy shadow-lg transition active:scale-[.98]">{cta} <ArrowRight size={17} /></button>
            : <button onClick={() => go(at + 1)} className="flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-[15px] font-extrabold text-navy shadow-lg transition active:scale-[.98]">Next <ArrowRight size={17} /></button>}
        </div>
      </div>
    </div>
  );
}
