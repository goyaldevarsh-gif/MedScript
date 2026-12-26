import AnalyticsTabs from '../components/AnalyticsTabs';
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileDown, FileSpreadsheet, MessageCircle } from 'lucide-react';
import { db, useSettings } from '../lib/db';
import { Btn, Card, Empty } from '../components/ui';
import { catLabel, inr, rangeReport, todayISO } from '../lib/billing';
import { billsCsv } from '../lib/billCsv';
import { visitTs } from '../lib/followup';
import { dueFor, useOutcomes } from '../lib/fuOutcome';
import { hasWaNumber, openWhatsApp, reminderMessage } from '../lib/share';
import { addDays, cx, download, toISODate } from '../lib/util';
import type { Prescription } from '../lib/types';

const iso = (d: Date) => toISODate(d);
const monthStart = (d = new Date()) => iso(new Date(d.getFullYear(), d.getMonth(), 1));
const PRESETS: [string, () => [string, string]][] = [
  ['Today', () => [todayISO(), todayISO()]], ['7 days', () => [iso(addDays(new Date(), -6)), todayISO()]],
  ['This month', () => [monthStart(), todayISO()]], ['Last month', () => { const n = new Date(); const s = new Date(n.getFullYear(), n.getMonth() - 1, 1); return [iso(s), iso(new Date(n.getFullYear(), n.getMonth(), 0))]; }],
];

export default function Reports() {
  const s = useSettings();
  const [from, setFrom] = useState(monthStart()); const [to, setTo] = useState(todayISO());
  const invs = useLiveQuery(() => db.invoices.toArray(), []) || [];
  const pats = useLiveQuery(() => db.patients.toArray(), []) || [];
  const rxs = useLiveQuery(() => db.prescriptions.where('status').equals('final').toArray(), []) || [];
  const refMap = useMemo(() => new Map(pats.map((p) => [p.id, p.referredBy || ''])), [pats]);
  const r = useMemo(() => rangeReport(invs, from, to, (id) => refMap.get(id) || ''), [invs, from, to, refMap]);
  const outs = useOutcomes();
  const missed = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0); const latest = new Map<string, Prescription>();
    for (const x of rxs) { const k = x.patientId || x.patient.phone; if (!k) continue; const c = latest.get(k); if (!c || visitTs(x) > visitTs(c)) latest.set(k, x); }
    return [...latest.values()].map((x) => ({ x, ...dueFor(x, outs?.[x.id]) })).filter((y): y is { x: Prescription; fu: Date; hidden: boolean } => !!y.fu && !y.hidden && hasWaNumber(y.x.patient.phone))
      .map((y) => ({ ...y, late: Math.round((today - y.fu.getTime()) / 86400000) })).filter((y) => y.late >= 3 && y.late <= 90).sort((a, b) => a.late - b.late);
  }, [rxs, outs]);
  const rows = (o: Record<string, number>, label?: (k: string) => string) => Object.entries(o).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([k, v]) => [label ? label(k) : k, v] as [string, number]);
  const cats = rows(r.byCat as Record<string, number>, (k) => catLabel(k as any)); const modes = rows(r.byMode); const refs = rows(r.byRef);

  async function pdf() {
    const { jsPDF } = await import('jspdf'); const d = new jsPDF({ unit: 'mm', format: 'a4' }); let y = 18;
    const clinic = s?.clinics.find((c) => c.id === s.defaultClinicId) || s?.clinics[0];
    d.setFont('helvetica', 'bold'); d.setFontSize(14); d.text(clinic?.name || 'Clinic', 14, y); y += 7; d.setFontSize(10); d.setFont('helvetica', 'normal'); d.text(`Report ${from} to ${to}`, 14, y); y += 9;
    const rs = (n: number) => 'Rs. ' + Math.round(n).toLocaleString('en-IN');
    const line = (a: string, b: string, bold = false) => { d.setFont('helvetica', bold ? 'bold' : 'normal'); d.text(a, 14, y); d.text(b, 120, y, { align: 'right' }); y += 6; };
    line('Bills', String(r.count)); line('Billed', rs(r.billed), true); line('Collected', rs(r.collected), true); line('Pending (these bills)', rs(r.due)); y += 3;
    const sec = (t: string, list: [string, number][]) => { if (!list.length) return; d.setFont('helvetica', 'bold'); d.text(t, 14, y); y += 6; list.forEach(([a, b]) => line(a, rs(b))); y += 3; };
    sec('Billed by type', cats); sec('Collected by mode', modes); sec('Billed by referred-by', refs);
    download(d.output('blob'), `report-${from}-to-${to}.pdf`);
  }
  function excel() { download(new Blob([billsCsv(invs, from, to, (id) => refMap.get(id) || '')], { type: 'text/csv;charset=utf-8' }), `bills-${from}-to-${to}.csv`); }
  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4 pb-10">
      <AnalyticsTabs />
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Reports</h1><div className="flex gap-2"><Btn variant="secondary" size="sm" onClick={excel}><FileSpreadsheet size={15} /> Excel</Btn><Btn variant="secondary" size="sm" onClick={pdf}><FileDown size={15} /> PDF</Btn></div></div>
      <div className="flex flex-wrap items-center gap-1.5">
        {PRESETS.map(([l, f]) => <button key={l} onClick={() => { const [a, b] = f(); setFrom(a); setTo(b); }} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600">{l}</button>)}
        <input type="date" className="field !w-36 !py-1" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /> to <input type="date" className="field !w-36 !py-1" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Big l="Billed" v={inr(r.billed)} sub={`${r.count} bill${r.count === 1 ? '' : 's'}`} /><Big l="Collected" v={inr(r.collected)} /><Big l="Pending" v={inr(r.due)} tone="text-rose-600" />
      </div>
      <Block title="Billed by type" list={cats} /><Block title="Collected by mode" list={modes} /><Block title="Billed by who referred" list={refs} note="Fill 'Referred by' in the patient form to see sources here." />
      <Card className="space-y-2 p-3">
        <div className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Did not come back for follow-up ({missed.length})</div>
        {missed.slice(0, 15).map(({ x, late }) => (
          <div key={x.id} className="flex items-center gap-2 border-b border-slate-100 py-1.5 last:border-0"><div className="min-w-0 flex-1"><div className="truncate text-sm font-extrabold">{x.patient.name}</div><div className="text-xs text-rose-600">{x.clinical.diagnosis ? x.clinical.diagnosis + ' · ' : ''}{late} days late</div></div>
            <button className="flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white" onClick={() => openWhatsApp(x.patient.phone, reminderMessage(x, x.doctorSnapshot?.doctor.fullName || s?.doctor.fullName || ''))}><MessageCircle size={13} /> Remind</button></div>))}
        {!missed.length && <Empty title="Everyone is on track" text="Patients whose follow-up date passed 3+ days ago will show here." />}
      </Card>
    </div>
  );
}
const Big = ({ l, v, sub, tone }: { l: string; v: string; sub?: string; tone?: string }) => <Card className="p-3"><div className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">{l}</div><div className={cx('text-lg font-extrabold', tone)}>{v}</div>{sub && <div className="text-[11px] text-slate-500">{sub}</div>}</Card>;
function Block({ title, list, note }: { title: string; list: [string, number][]; note?: string }) {
  const max = Math.max(1, ...list.map((x) => x[1]));
  return <Card className="space-y-1.5 p-3"><div className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{title}</div>
    {list.map(([k, v]) => <div key={k}><div className="flex justify-between text-sm"><span className="font-bold">{k}</span><span className="font-extrabold">{inr(v)}</span></div><div className="h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand" style={{ width: `${(v / max) * 100}%` }} /></div></div>)}
    {!list.length && <div className="text-sm text-slate-500">Nothing in this period.</div>}{note && !list.length ? null : note && list.length === 1 && list[0][0] === 'Not noted' ? <div className="text-[11px] text-slate-400">{note}</div> : null}</Card>;
}
