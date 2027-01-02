import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Ban, FileDown, Plus, Printer, QrCode, Trash2 } from 'lucide-react';
import { db, getSettings, useSettings } from '../lib/db';
import { upiLink, upiQr, validUpi } from '../lib/upi';
import { Badge, Btn, Card, Modal, useToast } from '../components/ui';
import { CATS, MODES, catLabel, inr, isFreeFollowUp, learnNames, learnPrices, linesFromRx, lineTotal, nextInvNo, rateFor, statusOf, stockUse, todayISO, totals, type Prices } from '../lib/billing';
import { buildBillPdf } from '../lib/billPdf';
import { visitTs } from '../lib/followup';
import { printBlob } from '../lib/share';
import { download, toISODate, uid } from '../lib/util';
import { useStock, type StockItem } from './Stock';
import type { InvCat, InvLine, InvPayment, Invoice } from '../lib/types';

const blank = (cat: InvCat): InvLine => ({ id: uid(), cat, name: '', qty: 1, rate: 0 });

export default function Bill() {
  const { id = 'new' } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const s = useSettings();
  const stock = useStock();
  const prices = (useLiveQuery(async () => (await db.settings.get('prices'))?.value as Prices, []) || {}) as Prices;
  const [inv, setInv] = useState<Invoice | null>(null);
  const [saved, setSaved] = useState(false);
  const [pickStock, setPickStock] = useState(false);
  const [freeNote, setFreeNote] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      if (id !== 'new') { const x = await db.invoices.get(id); if (live && x) { setInv(x); setSaved(true); } return; }
      const pid = qs.get('patient') || ''; const rxId = qs.get('rx') || '';
      const p = pid ? await db.patients.get(pid) : undefined;
      const rx = rxId ? await db.prescriptions.get(rxId) : undefined;
      const patient = p || rx?.patient; if (!patient) return;
      const pr = ((await db.settings.get('prices'))?.value || {}) as Prices;
      const patientId = p?.id || rx?.patientId || '';
      const prevRx = await db.prescriptions.where('patientId').equals(patientId).filter((r) => r.status === 'final' && r.id !== rxId && (!rx || visitTs(r) < visitTs(rx))).toArray();
      const earlier = prevRx.length > 0;
      const freeDays = (await getSettings()).freeFollowUpDays || 0;
      const free = earlier && isFreeFollowUp(Math.max(...prevRx.map((r) => visitTs(r))), rx ? visitTs(rx) : Date.now(), freeDays);
      if (live) setFreeNote(free ? `Follow-up within ${freeDays} day${freeDays === 1 ? '' : 's'} of the last visit: the OPD fee is set to ₹0 (your free follow-up rule). Change the rate if you want to charge this time.` : '');
      const now = Date.now();
      const date = qs.get('date') || (rx ? toISODate(new Date(visitTs(rx))) : todayISO());
      const sur = rx?.assess?.surgery?.what?.trim();
      const lines = linesFromRx(rx, earlier, pr, rx?.clinicId, free);
      if (sur && rx?.assess?.surgery?.date === date) lines.push({ id: uid(), cat: 'surgery', name: sur, qty: 1, rate: rateFor(pr, 'surgery', sur, rx?.clinicId) });
      if (live) setInv({ id: uid(), invNo: '', patientId, patient: { name: patient.name, phone: patient.phone || '', pid: p?.pid || '', age: `${patient.age}${patient.ageUnit === 'M' ? 'm' : 'y'}`, sex: patient.sex || '' }, rxId: rx?.id, clinicId: rx?.clinicId, date, lines, discount: 0, payments: rx?.deskPaid && !(await db.invoices.filter((x) => x.rxId === rx.id && !x.cancelled).count()) ? [{ id: uid(), date, amount: rx.deskPaid.amount, mode: rx.deskPaid.mode }] : [], createdAt: now, updatedAt: now });
    })();
    return () => { live = false; };
  }, [id]); // eslint-disable-line

  const t = useMemo(() => (inv ? totals(inv) : null), [inv]);
  if (!inv || !t) return <div className="p-6 text-sm text-slate-500">{id === 'new' ? 'Pick a patient from Billing → New bill.' : 'Loading…'}</div>;
  const upd = (p: Partial<Invoice>) => { setInv({ ...inv, ...p }); setSaved(false); };
  const setLine = (lid: string, p: Partial<InvLine>) => upd({ lines: inv.lines.map((l) => (l.id === lid ? { ...l, ...p } : l)) });
  const addPay = (amount: number, mode: InvPayment['mode'], date = inv.date) => { if (!amount) return; upd({ payments: [...inv.payments, { id: uid(), date, amount, mode }] }); };
  const backdated = inv.date < todayISO();

  async function save(next: Invoice = inv!) {
    const now = Date.now();
    const out = await db.transaction('rw', [db.invoices, db.settings], async () => {
      const prev = await db.invoices.get(next.id);
      const invNo = prev?.invNo || next.invNo || nextInvNo((await db.invoices.toArray()).map((i) => i.invNo), next.date);
      const final: Invoice = { ...next, invNo, discount: Number(next.discount) || 0, lines: next.lines.filter((l) => l.name.trim() || l.rate), updatedAt: now };
      const before = stockUse(prev), after = stockUse(final);
      const st = ((await db.settings.get('stock'))?.value || []) as StockItem[];
      const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
      if (ids.size) await db.settings.put({ key: 'stock', value: st.map((x) => (ids.has(x.id) ? { ...x, qty: Math.max(0, x.qty - ((after[x.id] || 0) - (before[x.id] || 0))) } : x)) });
      const pr = ((await db.settings.get('prices'))?.value || {}) as Prices;
      await db.settings.put({ key: 'prices', value: learnPrices(pr, final.lines, final.clinicId) });
      await db.settings.put({ key: 'pricenames', value: learnNames(((await db.settings.get('pricenames'))?.value || {}) as Record<string, string>, final.lines) });
      await db.invoices.put(final); return final;
    });
    setInv(out); setSaved(true); toast(`Saved ${out.invNo}`); return out;
  }
  async function share() {
    const cur = saved ? inv! : await save(); if (!s) return;
    const blob = await buildBillPdf(cur!, s); const name = `${cur!.invNo}.pdf`;
    const f = new File([blob], name, { type: 'application/pdf' });
    if ((navigator as any).canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return; } catch { /* cancelled */ } }
    download(blob, name);
  }
  async function print() {
    const cur = saved ? inv! : await save(); if (!s || !cur) return;
    printBlob(await buildBillPdf(cur, s));
  }
  const st = statusOf(inv);

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4 pb-32">
      <div className="flex items-center gap-2"><Link to="/bills" aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full"><ArrowLeft size={20} /></Link>
        <div className="min-w-0 flex-1"><h1 className="truncate text-lg font-extrabold">{inv.patient.name}</h1><div className="text-xs text-slate-500">{inv.invNo || 'New bill'} · {inv.patient.phone}</div></div>
        {inv.invNo && <Badge tone={({ paid: 'green', partial: 'amber', pending: 'red', cancelled: 'slate', 'refund due': 'blue' } as const)[st]}>{st}</Badge>}</div>

      <label className="flex flex-wrap items-center gap-2 text-sm font-bold">Bill date <input type="date" className="field !w-44" value={inv.date} onChange={(e) => e.target.value && upd({ date: e.target.value })} />
        {backdated && <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs text-amber-800">back date</span>}</label>

      {freeNote && inv.lines[0]?.cat === 'opd' && inv.lines[0].rate === 0 && <div className="rounded-xl bg-teal-50 p-2.5 text-xs font-bold text-teal-800">{freeNote}</div>}
      <Card className="divide-y divide-slate-100 p-0">
        {inv.lines.map((l) => (
          <div key={l.id} className="space-y-1.5 p-3">
            <div className="flex items-center gap-2">
              <select aria-label="Type" className="field !w-auto !px-2 !py-1.5 text-xs" value={l.cat} onChange={(e) => setLine(l.id, { cat: e.target.value as InvCat })}>{CATS.map((c) => <option key={c.k} value={c.k}>{c.l}</option>)}</select>
              <input className="field" placeholder={`${catLabel(l.cat)} name`} value={l.name} onChange={(e) => { const name = e.target.value; const r = rateFor(prices, l.cat, name, inv.clinicId); setLine(l.id, { name, ...(l.rate === 0 && r ? { rate: r } : {}) }); }} />
              <button aria-label="Remove line" className="p-2 text-slate-400" onClick={() => upd({ lines: inv.lines.filter((x) => x.id !== l.id) })}><Trash2 size={16} /></button>
            </div>
            {l.cat === 'opd' && <div className="flex gap-1.5">{[['OPD consultation (new)', 'New consult'], ['OPD follow-up', 'Follow-up']].map(([nm, lb]) => <button key={nm} type="button" onClick={() => setLine(l.id, { name: nm, rate: rateFor(prices, 'opd', nm, inv.clinicId) })} className={`rounded-full border px-3 py-1 text-xs font-bold ${l.name === nm ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600'}`}>{lb}</button>)}</div>}
            <div className="flex items-center gap-2 text-sm">
              <input type="number" min={0} aria-label="Quantity" className="field !w-16 text-center" value={l.qty} onChange={(e) => setLine(l.id, { qty: Math.max(0, +e.target.value) })} /> ×
              <input type="number" min={0} inputMode="decimal" aria-label="Rate" className="field !w-28" placeholder="₹ rate" value={l.rate || ''} onChange={(e) => setLine(l.id, { rate: Math.max(0, +e.target.value) })} />
              <span className="ml-auto font-extrabold">{inr(lineTotal(l))}</span>
            </div>
          </div>))}
        {!inv.lines.length && <div className="p-4 text-sm text-slate-500">Add what was done or given: tap a type below.</div>}
      </Card>
      <div className="flex flex-wrap gap-1.5">
        {CATS.filter((c) => c.k !== 'brace').map((c) => <button key={c.k} type="button" onClick={() => upd({ lines: [...inv.lines, blank(c.k)] })} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600">+ {c.l}</button>)}
        <button type="button" onClick={() => setPickStock(!pickStock)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600">+ Brace / stock item</button>
      </div>
      {pickStock && (
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-50 p-2">
          {stock.map((x) => <button key={x.id} type="button" disabled={x.qty <= 0} onClick={() => { upd({ lines: [...inv.lines, { id: uid(), cat: 'brace', name: x.name, qty: 1, rate: x.price || rateFor(prices, 'brace', x.name, inv.clinicId), stockId: x.id }] }); setPickStock(false); }} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold disabled:opacity-40">{x.name} <span className="text-slate-400">({x.qty}){x.price ? ` · ${inr(x.price)}` : ''}</span></button>)}
          <button type="button" onClick={() => { upd({ lines: [...inv.lines, blank('brace')] }); setPickStock(false); }} className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-500">Not in stock list</button>
          {!stock.length && <Link to="/stock" className="text-xs font-bold text-brand">Add items in Stock first (optional)</Link>}
        </div>
      )}

      <Card className="space-y-1.5 p-3 text-sm">
        <Row l="Subtotal" v={inr(t.sub)} />
        <div className="flex items-center justify-between"><span>Discount</span><input type="number" min={0} inputMode="decimal" className="field !w-28 text-right" value={inv.discount || ''} placeholder="0" onChange={(e) => upd({ discount: Math.max(0, +e.target.value) })} /></div>
        <Row l="Total" v={inr(t.total)} b />
        <Row l="Received" v={inr(t.paid)} />
        <Row l={t.due < 0 ? 'To refund' : 'Balance'} v={inr(Math.abs(t.due))} b tone={t.due > 0 ? 'text-rose-600' : 'text-emerald-700'} />
      </Card>

      <PayBox inv={inv} t={t} upiId={validUpi(s?.upiId || '') ? (s?.upiId || '').trim() : ''} payee={(s?.clinics.find((c) => c.id === (inv.clinicId || s.defaultClinicId)) || s?.clinics[0])?.name || s?.doctor.fullName || ''} onPay={addPay} onRemove={(pid) => upd({ payments: inv.payments.filter((p) => p.id !== pid) })} />

      <input className="field" placeholder="Note (optional)" value={inv.note || ''} onChange={(e) => upd({ note: e.target.value })} />
      {inv.invNo && <Btn variant="ghost" size="sm" onClick={async () => { if (!inv.cancelled && !confirm('Cancel this bill? Stock used goes back.')) return; await save({ ...inv, cancelled: !inv.cancelled }); }}><Ban size={15} /> {inv.cancelled ? 'Restore bill' : 'Cancel bill'}</Btn>}

      <div className="safe-b fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur md:left-64"><div className="mx-auto flex max-w-3xl gap-2">
        <Btn variant="secondary" className="flex-1" onClick={print}><Printer size={16} /> Print</Btn>
        <Btn variant="secondary" className="flex-1" onClick={share}><FileDown size={16} /> Bill PDF</Btn>
        <Btn className="flex-1" disabled={saved && !!inv.invNo} onClick={async () => { await save(); nav('/bills'); }}>{saved && inv.invNo ? 'Saved' : 'Save bill'}</Btn>
      </div></div>
    </div>
  );
}
const Row = ({ l, v, b, tone }: { l: string; v: string; b?: boolean; tone?: string }) => <div className={`flex items-center justify-between ${b ? 'text-base font-extrabold' : ''}`}><span>{l}</span><span className={tone}>{v}</span></div>;

function PayBox({ inv, t, upiId, payee, onPay, onRemove }: { inv: Invoice; t: { due: number }; upiId: string; payee: string; onPay: (a: number, m: InvPayment['mode'], d?: string) => void; onRemove: (id: string) => void }) {
  const [amt, setAmt] = useState(''); const [mode, setMode] = useState<InvPayment['mode']>('Cash'); const [date, setDate] = useState(inv.date);
  const [qr, setQr] = useState(false);
  return (
    <Card className="space-y-2 p-3">
      {t.due > 0 && <div><div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">Received in full ({inr(t.due)})</div>
        <div className="flex gap-2">{MODES.map((m) => <button key={m} type="button" onClick={() => onPay(t.due, m)} className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-extrabold text-white active:scale-[.98]">{m}</button>)}</div>
        {upiId && !inv.cancelled && <button type="button" onClick={() => setQr(true)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-600 py-2 text-sm font-extrabold text-emerald-700"><QrCode size={16} /> Show UPI QR for {inr(t.due)}</button>}</div>}
      {qr && <UpiQr id={upiId} name={payee} amount={t.due} invNo={inv.invNo} patient={inv.patient.name} onClose={() => setQr(false)} onPaid={() => { onPay(t.due, 'UPI'); setQr(false); }} />}
      {inv.payments.map((p) => <div key={p.id} className="flex items-center justify-between text-sm"><span>{p.amount < 0 ? 'Refund' : 'Paid'} · {p.mode} · {p.date}</span><span className="flex items-center gap-2 font-bold">{inr(Math.abs(p.amount))}<button aria-label="Remove payment" className="text-slate-400" onClick={() => onRemove(p.id)}><Trash2 size={14} /></button></span></div>)}
      <details className="text-sm"><summary className="cursor-pointer text-xs font-bold text-brand">Part payment / refund / other date</summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input type="number" min={0} inputMode="decimal" className="field !w-28" placeholder="₹ amount" value={amt} onChange={(e) => setAmt(e.target.value)} />
          <select className="field !w-auto" value={mode} onChange={(e) => setMode(e.target.value as InvPayment['mode'])}>{MODES.map((m) => <option key={m}>{m}</option>)}</select>
          <input type="date" className="field !w-40" value={date} onChange={(e) => setDate(e.target.value)} />
          <Btn size="sm" disabled={!+amt} onClick={() => { onPay(+amt, mode, date); setAmt(''); }}>Receive</Btn>
          <Btn size="sm" variant="secondary" disabled={!+amt} onClick={() => { onPay(-Math.abs(+amt), mode, date); setAmt(''); }}>Refund</Btn>
        </div></details>
    </Card>
  );
}

/** the patient scans this with any UPI app; the amount is already filled */
function UpiQr({ id, name, amount, invNo, patient, onClose, onPaid }: { id: string; name: string; amount: number; invNo: string; patient: string; onClose: () => void; onPaid: () => void }) {
  const [img, setImg] = useState('');
  useEffect(() => { let live = true; upiQr(upiLink({ id, name, amount, note: invNo || 'Bill' }), 420).then((u) => live && setImg(u)).catch(() => {}); return () => { live = false; }; }, [id, name, amount, invNo]);
  return (
    <Modal title="Pay by UPI" onClose={onClose} footer={<div className="flex gap-2"><Btn variant="secondary" onClick={onClose}>Close</Btn><Btn onClick={onPaid}>Payment received ({inr(amount)})</Btn></div>}>
      <div className="text-center">
        <div className="text-xs font-bold text-slate-500">{patient}</div>
        <div className="text-3xl font-extrabold">{inr(amount)}</div>
        <div className="mx-auto mt-2 flex h-64 w-64 items-center justify-center rounded-xl border border-slate-200 bg-white p-2">{img ? <img src={img} alt={`UPI QR code for ${inr(amount)}`} className="h-full w-full" /> : <span className="text-sm text-slate-400">Making QR…</span>}</div>
        <div className="mt-2 text-sm font-bold">{id}</div>
        <p className="mt-1 text-xs text-slate-500">The patient scans with any UPI app. MedScript cannot see the payment, so tap "Payment received" after you see it in your own UPI app or SMS.</p>
      </div>
    </Modal>
  );
}
