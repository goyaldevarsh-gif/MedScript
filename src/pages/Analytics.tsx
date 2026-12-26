import AnalyticsTabs from '../components/AnalyticsTabs';
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronLeft, ChevronRight, FileDown, FileSpreadsheet } from 'lucide-react';
import { db, useSettings } from '../lib/db';
import { Btn, Card, Empty } from '../components/ui';
import { inr, rangeReport, todayISO } from '../lib/billing';
import { analyticsCsv, apptStats, autoGran, opdSeries, receivables, topDiagnoses, topMedicines, visitMix, type Gran } from '../lib/analytics';
import { cqMsg, cqWatchRange, cqWho } from '../lib/clinicq';
import type { CqAppt } from '../lib/clinicqLogic';
import { addDays, cx, download, toISODate } from '../lib/util';

const iso = (d: Date) => toISODate(d);
const monthRange = (y: number, m: number): [string, string] => [iso(new Date(y, m, 1)), iso(new Date(y, m + 1, 0))];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PRESETS: [string, () => [string, string]][] = [
  ['Today', () => [todayISO(), todayISO()]],
  ['7 days', () => [iso(addDays(new Date(), -6)), todayISO()]],
  ['30 days', () => [iso(addDays(new Date(), -29)), todayISO()]],
  ['3 months', () => [iso(addDays(new Date(), -89)), todayISO()]],
  ['This year', () => [iso(new Date(new Date().getFullYear(), 0, 1)), todayISO()]],
];

export default function Analytics() {
  const s = useSettings();
  const now = new Date();
  const [[from, to], setRange] = useState<[string, string]>(() => monthRange(now.getFullYear(), now.getMonth()));
  const [gran, setGran] = useState<Gran | 'auto'>('auto');
  const rxs = useLiveQuery(() => db.prescriptions.where('status').equals('final').toArray(), []);
  const invs = useLiveQuery(() => db.invoices.toArray(), []);
  const [appts, setAppts] = useState<CqAppt[] | null>(null); const [apptNote, setApptNote] = useState('');

  useEffect(() => {
    let dead = false; let off: (() => void) | undefined; setAppts(null); setApptNote('');
    cqWho().then((w) => {
      if (dead) return; if (!w) { setApptNote('Sign in to the booking account (Appointments page) to see booking numbers.'); return; }
      cqWatchRange(w.clinicId, from, to, (a) => !dead && setAppts(a), (e) => !dead && setApptNote(cqMsg(e))).then((u) => { if (dead) u(); else off = u; }).catch((e) => setApptNote(cqMsg(e)));
    }).catch(() => !dead && setApptNote('Booking numbers need an internet connection.'));
    return () => { dead = true; off?.(); };
  }, [from, to]);

  const g: Gran = gran === 'auto' ? autoGran(from, to) : gran;
  const A = useMemo(() => {
    if (!rxs || !invs) return null;
    const today = todayISO();
    return {
      series: opdSeries(rxs, from, to, g), mix: visitMix(rxs, from, to), meds: topMedicines(rxs, from, to, 10), dx: topDiagnoses(rxs, from, to, 8),
      money: rangeReport(invs, from, to), recv: receivables(invs, today), appts: appts ? apptStats(appts, from, to, today) : null,
    };
  }, [rxs, invs, appts, from, to, g]);

  const clinic = s?.clinics.find((c) => c.id === s.defaultClinicId) || s?.clinics[0];
  const stepMonth = (n: number) => { const d = new Date(from + 'T12:00:00'); setRange(monthRange(d.getFullYear(), d.getMonth() + n)); };
  const isMonth = (() => { const a = new Date(from + 'T12:00:00'); const [x, y] = monthRange(a.getFullYear(), a.getMonth()); return x === from && y === to; })();
  const title = isMonth ? `${MONTHS[new Date(from + 'T12:00:00').getMonth()]} ${from.slice(0, 4)}` : `${from} to ${to}`;
  const slug = isMonth ? from.slice(0, 7) : `${from}-to-${to}`;

  function excel() { if (!A) return; download(new Blob([analyticsCsv({ clinic: clinic?.name || 'Clinic', from, to, ...A })], { type: 'text/csv;charset=utf-8' }), `clinic-report-${slug}.csv`); }
  async function pdf() {
    if (!A) return; const { jsPDF } = await import('jspdf'); const d = new jsPDF({ unit: 'mm', format: 'a4' }); let y = 18;
    const rs = (n: number) => 'Rs. ' + Math.round(n).toLocaleString('en-IN');
    const room = (h = 6) => { if (y + h > 285) { d.addPage(); y = 18; } };
    const head = (t: string) => { room(12); y += 3; d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text(t, 14, y); y += 6; d.setFontSize(10); };
    const line = (a: string, b: string, bold = false) => { room(); d.setFont('helvetica', bold ? 'bold' : 'normal'); d.text(a.slice(0, 70), 14, y); d.text(b, 190, y, { align: 'right' }); y += 5.5; };
    d.setFont('helvetica', 'bold'); d.setFontSize(15); d.text(clinic?.name || 'Clinic', 14, y); y += 7; d.setFontSize(10); d.setFont('helvetica', 'normal'); d.text(`Clinic report: ${title}`, 14, y); y += 4;
    head('OPD'); line('Visits', String(A.mix.visits), true); line('Different patients', String(A.mix.patients)); line('New patients (first visit)', `${A.mix.newVisits} (${A.mix.newPct}%)`); line('Follow-up visits', String(A.mix.followUps));
    head('Visits per ' + g); A.series.forEach((p) => line(p.label, `${p.visits} visits, ${p.patients} patients`));
    head('Money'); line('Billed', rs(A.money.billed), true); line('Collected', rs(A.money.collected), true); line('Pending on these bills', rs(A.money.due)); line('Bills', String(A.money.count));
    line('Outstanding today, all bills', rs(A.recv.outstanding), true); line('0-30 days', rs(A.recv.buckets.d30)); line('31-60 days', rs(A.recv.buckets.d60)); line('Over 60 days', rs(A.recv.buckets.d60p));
    if (A.recv.debtors.length) { head('Owes the most'); A.recv.debtors.forEach((x) => line(x.name, rs(x.due))); }
    if (A.meds.list.length) { head('Most prescribed medicines'); A.meds.list.forEach((m) => line(m.name, `${m.rx} (${m.pct}%)`)); }
    if (A.dx.length) { head('Top diagnoses'); A.dx.forEach((x) => line(x.name, String(x.n))); }
    if (A.appts) { head('Appointments'); line('Booked', String(A.appts.total)); line('Cancelled', `${A.appts.cancelled} (${A.appts.cancelPct}%)`); line('Came', String(A.appts.came)); line('Not came (past bookings)', String(A.appts.notCame)); line('Turn-up of due bookings', `${A.appts.conversionPct}%`); }
    download(d.output('blob'), `clinic-report-${slug}.pdf`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4 pb-10">
      <AnalyticsTabs />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Analytics</h1>
        <div className="flex gap-2"><Btn variant="secondary" size="sm" onClick={excel} disabled={!A}><FileSpreadsheet size={15} /> Excel</Btn><Btn variant="secondary" size="sm" onClick={pdf} disabled={!A}><FileDown size={15} /> PDF</Btn></div>
      </div>
      <div className="flex items-center gap-1.5">
        <button aria-label="Previous month" onClick={() => stepMonth(-1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white"><ChevronLeft size={18} /></button>
        <div className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-sm font-extrabold">{title}</div>
        <button aria-label="Next month" onClick={() => stepMonth(1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white"><ChevronRight size={18} /></button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {PRESETS.map(([l, f]) => <button key={l} onClick={() => setRange(f())} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600">{l}</button>)}
        <input type="date" aria-label="From" className="field !w-36 !py-1" value={from} onChange={(e) => e.target.value && e.target.value <= to && setRange([e.target.value, to])} /> to
        <input type="date" aria-label="To" className="field !w-36 !py-1" value={to} onChange={(e) => e.target.value && e.target.value >= from && setRange([from, e.target.value])} />
      </div>
      {!A ? <div role="status" className="p-6 text-center text-sm font-semibold text-slate-500">Loading…</div> : (<>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Big l="Visits" v={String(A.mix.visits)} sub={`${A.mix.patients} patient${A.mix.patients === 1 ? '' : 's'}`} />
          <Big l="New patients" v={String(A.mix.newVisits)} sub={`${A.mix.newPct}% of visits`} />
          <Big l="Collected" v={inr(A.money.collected)} sub={`billed ${inr(A.money.billed)}`} />
          <Big l="Outstanding" v={inr(A.recv.outstanding)} sub={`${A.recv.bills} open bill${A.recv.bills === 1 ? '' : 's'}`} tone={A.recv.outstanding > 0 ? 'text-rose-600' : undefined} />
        </div>

        <Card className="space-y-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <Head>OPD visits</Head>
            <div className="flex gap-1" role="group" aria-label="Group by">
              {(['auto', 'day', 'week', 'month'] as const).map((k) => <button key={k} onClick={() => setGran(k)} aria-pressed={gran === k} className={cx('rounded-full px-2.5 py-1 text-[11px] font-bold', gran === k ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600')}>{k === 'auto' ? 'Auto' : k[0].toUpperCase() + k.slice(1)}</button>)}
            </div>
          </div>
          <Bars rows={A.series.map((p) => ({ label: p.label, v: p.visits, sub: `${p.patients} pt` }))} />
          <div className="text-[11px] text-slate-500">Showing {g === 'day' ? 'each day' : g === 'week' ? 'each week (Mon to Sun)' : 'each month'}. A visit is one authorised prescription.</div>
        </Card>

        <Card className="space-y-2 p-3">
          <Head>New vs follow-up</Head>
          {A.mix.visits ? (<>
            <div className="flex h-5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${A.mix.newVisits} new, ${A.mix.followUps} follow-up`}>
              <div className="bg-brand" style={{ width: `${A.mix.newPct}%` }} /><div className="bg-teal-500" style={{ width: `${100 - A.mix.newPct}%` }} />
            </div>
            <div className="flex justify-between text-sm font-bold"><span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-brand" />New {A.mix.newVisits}</span><span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-teal-500" />Follow-up {A.mix.followUps}</span></div>
            <div className="text-[11px] text-slate-500">New means the first prescription this app has for that patient. Patients you imported without a visit count as new on their first prescription.</div>
          </>) : <Empty title="No visits in this period" text="Authorised prescriptions appear here." />}
        </Card>

        <Card className="space-y-2 p-3">
          <Head>Money</Head>
          <div className="grid grid-cols-3 gap-2 text-center"><Mini l="Billed" v={inr(A.money.billed)} /><Mini l="Collected" v={inr(A.money.collected)} /><Mini l="Pending (these bills)" v={inr(A.money.due)} tone="text-rose-600" /></div>
          <div className="border-t border-slate-100 pt-2 text-sm font-extrabold">Outstanding today: {inr(A.recv.outstanding)} <span className="text-[11px] font-semibold text-slate-500">all open bills, any date</span></div>
          <div className="grid grid-cols-3 gap-2 text-center"><Mini l="0-30 days" v={inr(A.recv.buckets.d30)} /><Mini l="31-60 days" v={inr(A.recv.buckets.d60)} /><Mini l="Over 60 days" v={inr(A.recv.buckets.d60p)} tone={A.recv.buckets.d60p > 0 ? 'text-rose-600' : undefined} /></div>
          {A.recv.debtors.length > 0 && <div className="space-y-1 pt-1">
            <div className="text-[11px] font-extrabold text-slate-500">Owes the most</div>
            {A.recv.debtors.map((d) => <div key={d.name + d.phone + d.oldest} className="flex justify-between gap-2 text-sm"><span className="min-w-0 truncate font-bold">{d.name}{d.phone && <span className="ml-1.5 text-xs font-medium text-slate-500">{d.phone}</span>}</span><span className="shrink-0 font-extrabold">{inr(d.due)}</span></div>)}
          </div>}
        </Card>

        <Card className="space-y-1.5 p-3">
          <div className="flex items-baseline justify-between"><Head>Most prescribed medicines</Head><span className="text-[11px] text-slate-500">of {A.meds.prescriptions} prescription{A.meds.prescriptions === 1 ? '' : 's'}</span></div>
          <Rank rows={A.meds.list.map((m) => ({ k: m.name, v: m.rx, t: `${m.rx} · ${m.pct}%` }))} empty="No prescriptions in this period." />
        </Card>
        <Card className="space-y-1.5 p-3"><Head>Top diagnoses</Head><Rank rows={A.dx.map((d) => ({ k: d.name, v: d.n, t: String(d.n) }))} empty="No diagnoses in this period." /></Card>

        <Card className="space-y-2 p-3">
          <Head>Appointments</Head>
          {A.appts ? (<>
            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              <Mini l="Booked" v={String(A.appts.total)} /><Mini l="Came" v={String(A.appts.came)} /><Mini l="Cancelled" v={`${A.appts.cancelled} (${A.appts.cancelPct}%)`} tone={A.appts.cancelPct >= 20 ? 'text-rose-600' : undefined} /><Mini l="Not came" v={String(A.appts.notCame)} />
            </div>
            <div className="text-sm font-bold">Turn-up: {A.appts.pastDue ? `${A.appts.conversionPct}% of ${A.appts.pastDue} due bookings` : 'no past bookings in this period'}</div>
            <div className="text-[11px] text-slate-500">{A.appts.online} online, {A.appts.walkIn} walk-in. {A.appts.cancelledByClinic} cancelled by the clinic, {A.appts.rescheduled} moved to another slot. Came means arrived at the desk or seen.</div>
          </>) : <div className="text-sm text-slate-500">{apptNote || 'Loading booking numbers…'}</div>}
        </Card>
      </>)}
    </div>
  );
}
const Head = ({ children }: { children: React.ReactNode }) => <div className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{children}</div>;
const Big = ({ l, v, sub, tone }: { l: string; v: string; sub?: string; tone?: string }) => <Card className="p-3"><div className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">{l}</div><div className={cx('text-xl font-extrabold leading-tight', tone)}>{v}</div>{sub && <div className="text-[11px] text-slate-500">{sub}</div>}</Card>;
const Mini = ({ l, v, tone }: { l: string; v: string; tone?: string }) => <div className="rounded-lg bg-slate-50 p-2"><div className="text-[10px] font-extrabold text-slate-500">{l}</div><div className={cx('text-sm font-extrabold', tone)}>{v}</div></div>;
function Bars({ rows }: { rows: { label: string; v: number; sub: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.v)); const every = Math.max(1, Math.ceil(rows.length / 8));
  if (!rows.some((r) => r.v)) return <div className="py-6 text-center text-sm text-slate-500">No visits in this period.</div>;
  return (
    <div className="flex h-36 items-end gap-[3px]" role="img" aria-label={`Visits: ${rows.map((r) => `${r.label} ${r.v}`).join(', ')}`}>
      {rows.map((r, i) => (
        <div key={r.label + i} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${r.label}: ${r.v} visit${r.v === 1 ? '' : 's'}, ${r.sub}`}>
          <div className="text-center text-[10px] font-bold text-slate-600">{r.v || ''}</div>
          <div className={cx('w-full rounded-t', r.v ? 'bg-brand' : 'bg-slate-200')} style={{ height: r.v ? `${Math.max(4, (r.v / max) * 100)}%` : '2px' }} />
          <div className="mt-1 flex h-3 justify-center text-[9px] font-semibold text-slate-500"><span className="whitespace-nowrap">{i % every === 0 ? r.label : ''}</span></div>
        </div>))}
    </div>
  );
}
function Rank({ rows, empty }: { rows: { k: string; v: number; t: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.v));
  if (!rows.length) return <div className="text-sm text-slate-500">{empty}</div>;
  return <>{rows.map((r) => <div key={r.k}><div className="flex justify-between gap-2 text-sm"><span className="min-w-0 truncate font-bold">{r.k}</span><span className="shrink-0 font-extrabold">{r.t}</span></div><div className="h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand" style={{ width: `${(r.v / max) * 100}%` }} /></div></div>)}</>;
}
