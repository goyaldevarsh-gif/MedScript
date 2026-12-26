import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BellRing, Check, MessageCircle, PhoneOff, CalendarClock, UserX, Undo2 } from 'lucide-react';
import { db } from '../lib/db';
import Collapse from './Collapse';
import { followUpOn, hasWaNumber, openWhatsApp, reminderMessage } from '../lib/share';
import { visitTs } from '../lib/followup';
import type { Prescription } from '../lib/types';
import { dueFor, isoDay, noAnswer, setOutcome, useOutcomes, MAX_TRIES } from '../lib/fuOutcome';

const DAY = 86400000;
const sentKey = (id: string) => `ms-fu-sent-${id}`;
const wasSent = (id: string) => { try { return !!localStorage.getItem(sentKey(id)); } catch { return false; } };

/** Patients whose follow-up date is near (3 days ahead) or missed (up to 14 days ago): one tap sends a WhatsApp reminder. */
export default function FollowUpDue() {
  const rxs = useLiveQuery(() => db.prescriptions.orderBy('updatedAt').reverse().limit(500).toArray(), []);
  const [, force] = useState(0);
  const outs = useOutcomes(); const [open, setOpen] = useState(''); const [day, setDay] = useState(''); const [showClosed, setShowClosed] = useState(false);
  if (!rxs || !outs) return null;
  const today = new Date().setHours(0, 0, 0, 0);
  const latest = new Map<string, Prescription>();
  for (const r of rxs) {
    if (r.status !== 'final') continue;
    const k = r.patientId || r.patient.phone || r.patient.name.trim().toLowerCase(); if (!k) continue;
    const cur = latest.get(k); if (!cur || visitTs(r) > visitTs(cur)) latest.set(k, r);
  }
  const closed = [...latest.values()].filter((r) => outs[r.id]?.s === 'closed' && followUpOn(r) && hasWaNumber(r.patient.phone));
  const due = [...latest.values()].map((r) => ({ r, ...dueFor(r, outs[r.id]) })).filter((x) => !x.hidden).filter((x): x is { r: Prescription; fu: Date; hidden: boolean } => !!x.fu && hasWaNumber(x.r.patient.phone))
    .map((x) => ({ ...x, diff: Math.round((x.fu.getTime() - today) / DAY) })).filter((x) => x.diff >= -14 && x.diff <= 3).sort((a, b) => a.diff - b.diff);
  if (!due.length && !closed.length) return null;
  const when = (d: number) => d === 0 ? 'due today' : d === 1 ? 'due tomorrow' : d > 0 ? `due in ${d} days` : `missed ${-d} day${d < -1 ? 's' : ''} ago`;
  const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d.getTime()); };
  const mark = async (id: string, o: Parameters<typeof setOutcome>[1]) => { await setOutcome(id, o); setOpen(''); setDay(''); };
  return (
    <Collapse id="followups" defaultOpen icon={<BellRing size={16} />} title="Follow-ups to remind" count={due.filter((x) => !wasSent(x.r.id)).length || due.length} tone={due.some((x) => x.diff < 0 && !wasSent(x.r.id)) ? 'red' : undefined} preview={due.slice(0, 3).map((x) => x.r.patient.name.split(' ')[0]).join(', ')}>
      <div className="space-y-2">{due.slice(0, 8).map(({ r, diff }) => {
        const sent = wasSent(r.id); const o = outs[r.id]; const isOpen = open === r.id;
        return (
          <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><div className="truncate text-[15px] font-extrabold">{r.patient.name}</div>
                <div className={`text-xs font-semibold ${diff < 0 ? 'text-danger' : 'text-slate-500'}`}>{r.clinical.diagnosis ? `${r.clinical.diagnosis} · ` : ''}{when(diff)}{o?.s === 'resched' ? ' (rescheduled)' : ''}{o?.s === 'noans' ? ` · no answer ×${o.tries}` : ''}</div></div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${sent ? 'bg-slate-100 text-slate-600' : 'bg-teal-600 text-white'}`}
                  onClick={() => { openWhatsApp(r.patient.phone, reminderMessage(r, r.doctorSnapshot?.doctor.fullName || '')); try { localStorage.setItem(sentKey(r.id), String(Date.now())); } catch { /* ignore */ } force((n) => n + 1); }}>
                  {sent ? <><Check size={13} /> Sent · again</> : <><MessageCircle size={13} /> Remind</>}
                </button>
                <button aria-label="Note what the patient said" aria-expanded={isOpen} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700" onClick={() => { setOpen(isOpen ? '' : r.id); setDay(plus(3)); }}>Update</button>
              </div>
            </div>
            {isOpen && (
              <div className="mt-2.5 space-y-2 border-t border-slate-100 pt-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1 text-xs font-bold text-slate-600"><CalendarClock size={13} /> Will come on</span>
                  {[['3 days', 3], ['1 week', 7], ['2 weeks', 14], ['1 month', 30]].map(([l, n]) => <button key={l} className={`rounded-full border px-2.5 py-1 text-xs font-bold ${day === plus(n as number) ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 text-slate-700'}`} onClick={() => setDay(plus(n as number))}>{l}</button>)}
                  <input type="date" className="rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold" min={plus(0)} value={day} onChange={(e) => setDay(e.target.value)} />
                  <button disabled={!day} className="rounded-lg bg-brand px-3 py-1 text-xs font-bold text-white disabled:opacity-40" onClick={() => mark(r.id, { s: 'resched', date: day, at: Date.now() })}>Save date</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700" onClick={() => mark(r.id, noAnswer(o))}><PhoneOff size={13} /> No answer {(o?.tries || 0) + 1 >= MAX_TRIES ? '(closes it)' : '(ask again in 2 days)'}</button>
                  <button className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700" onClick={() => mark(r.id, { s: 'closed', why: 'Not coming', at: Date.now() })}><UserX size={13} /> Not coming / done</button>
                </div>
              </div>)}
          </div>);
      })}</div>
      {closed.length > 0 && (
        <div className="mt-3">
          <button className="text-xs font-bold text-slate-500 underline" onClick={() => setShowClosed(!showClosed)}>{showClosed ? 'Hide' : 'Show'} closed ({closed.length})</button>
          {showClosed && <div className="mt-2 space-y-1.5">{closed.slice(0, 20).map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"><span className="min-w-0 truncate font-bold">{r.patient.name} <span className="font-medium text-slate-500">· {outs[r.id]?.why || 'Closed'}</span></span>
              <button className="flex shrink-0 items-center gap-1 font-bold text-brand" onClick={() => setOutcome(r.id, null)}><Undo2 size={12} /> Reopen</button></div>))}</div>}
        </div>)}
    </Collapse>
  );
}
