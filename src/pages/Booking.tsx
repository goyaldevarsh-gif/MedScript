import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import { Copy, Download, MessageCircle, Printer } from 'lucide-react';
import { db, useSettings } from '../lib/db';
import { Btn, Card } from '../components/ui';
import type { Clinic } from '../lib/types';

export const DEFAULT_BOOK_BASE = 'https://book.medscript.co.in/';
/** the old GitHub address is no longer used: a saved copy of it is treated as the default */
export const fixBase = (v?: string) => (!v || /github\.io\/clinic-q/i.test(v) ? DEFAULT_BOOK_BASE : v);
/** ClinicQ's own id for a clinic (the part after #/c/); guessed from the clinic name until set */
export const guessCqId = (c: Clinic) => /brij/i.test(c.name) ? 'brij' : /mittal/i.test(c.name) ? 'mittal' : c.id;
export const bookLink = (base: string, cqId: string) => `${base.replace(/#.*$/, '').replace(/\/?$/, '/')}#/c/${cqId}`;
export const bookMessage = (c: Clinic, doctor: string, link: string) => `Book your appointment${doctor ? ' with ' + doctor : ''} at ${c.name}${c.timings ? ' (' + c.timings + ')' : ''}:\n${link}`;

const esc = (s: string) => s.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x] as string));
function printPoster(c: Clinic, doctor: string, qr: string, link: string) {
  const w = window.open('', '_blank'); if (!w) return;
  w.document.write(`<!doctype html><title>Booking QR</title><style>body{font-family:Arial,sans-serif;text-align:center;margin:40px;color:#000}h1{font-size:34px;margin:0}h2{font-size:22px;margin:6px 0 22px;font-weight:600}img{width:380px;height:380px}p{font-size:18px;margin:10px 0}.s{font-size:13px;color:#333;word-break:break-all}</style>
  <h1>${esc(c.name)}</h1><h2>${esc(doctor)}</h2><img src="${qr}"><p><b>Scan to book your appointment</b></p><p>${esc(c.timings || '')}</p><p class="s">${esc(link)}</p><script>onload=()=>setTimeout(()=>print(),300)<\/script>`);
  w.document.close();
}

/** One place to get the patient booking link and QR of each clinic: copy it, send it on WhatsApp, or print the QR for the reception desk. */
export default function Booking() {
  useEffect(() => { try { localStorage.setItem('ms-booking-seen', '1'); } catch { /* ignore */ } }, []);
  const s = useSettings();
  const base = useLiveQuery(async () => fixBase((await db.settings.get('bookbase'))?.value as string), []) || DEFAULT_BOOK_BASE;
  const ids = (useLiveQuery(async () => ((await db.settings.get('bookids'))?.value || {}) as Record<string, string>, []) || {}) as Record<string, string>;
  const clinics = s?.clinics || [];
  return (
    <div className="mx-auto max-w-2xl space-y-3 p-4 pb-10">
      <h1 className="text-2xl font-extrabold">Booking link & QR</h1>
      <p className="text-sm text-slate-500">Patients scan the QR or open the link and book a slot in ClinicQ. The booking then shows on your reception desk. Put the printed QR in the clinic, or send the link on WhatsApp.</p>
      {clinics.map((c) => <ClinicCard key={c.id} c={c} doctor={s?.doctor.fullName || ''} base={base} cqId={ids[c.id] || guessCqId(c)} onId={(v) => db.settings.put({ key: 'bookids', value: { ...ids, [c.id]: v } })} />)}
      <Card className="space-y-1 p-3">
        <label className="lbl" htmlFor="bb">ClinicQ app address</label>
        <input id="bb" className="field" defaultValue={base} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== base && db.settings.put({ key: 'bookbase', value: e.target.value.trim() })} />
        <p className="text-[11px] text-slate-400">Change this only if ClinicQ moves to a new address.</p>
      </Card>
    </div>
  );
}

function ClinicCard({ c, doctor, base, cqId, onId }: { c: Clinic; doctor: string; base: string; cqId: string; onId: (v: string) => void }) {
  const link = bookLink(base, cqId); const [qr, setQr] = useState(''); const [copied, setCopied] = useState(false);
  useEffect(() => { let on = true; QRCode.toDataURL(link, { margin: 1, width: 640 }).then((u) => on && setQr(u)).catch(() => {}); return () => { on = false; }; }, [link]);
  return (
    <Card className="space-y-3 p-3">
      <div className="text-lg font-extrabold">{c.name}</div>
      <div className="flex flex-wrap items-start gap-4">
        {qr ? <img src={qr} alt={`Booking QR for ${c.name}`} className="h-40 w-40 rounded-lg border border-slate-200" /> : <div className="h-40 w-40 rounded-lg bg-slate-100" />}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="break-all rounded-lg bg-slate-50 p-2 text-xs font-semibold text-slate-600">{link}</div>
          <div className="flex flex-wrap gap-2">
            <Btn size="sm" variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } }}><Copy size={15} /> {copied ? 'Copied' : 'Copy link'}</Btn>
            <Btn size="sm" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(bookMessage(c, doctor, link))}`, '_blank')}><MessageCircle size={15} /> Send on WhatsApp</Btn>
            <Btn size="sm" variant="secondary" disabled={!qr} onClick={() => printPoster(c, doctor, qr, link)}><Printer size={15} /> Print poster</Btn>
            <a className="btn-secondary inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold" href={qr} download={`${c.name.replace(/\W+/g, '-')}-booking-qr.png`}><Download size={15} /> QR image</a>
          </div>
        </div>
      </div>
      <details className="text-xs text-slate-500"><summary className="cursor-pointer font-bold">ClinicQ clinic code</summary>
        <input className="field mt-1 !w-40" defaultValue={cqId} aria-label="ClinicQ clinic code" onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== cqId && onId(e.target.value.trim())} />
        <p className="mt-1">The clinic's code inside ClinicQ (it is part of the link). Brij and Mittal are filled in already.</p></details>
    </Card>
  );
}
