import { repsText } from '../lib/reports';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, ClipboardCopy, History } from 'lucide-react';
import { db } from '../lib/db';
import type { Prescription, RxItem } from '../lib/types';
import { Btn, Modal, useToast } from './ui';
import { agoText, shortDate, visitTs } from '../lib/followup';
import { doseLabel, durationLabel, freqLabel } from '../lib/dosage';
import { woundLine } from '../lib/wound';
import { rxAssessText, surgeryLine } from '../lib/assess';
import { fmtAge, ageNow } from '../lib/age';
import { ProgressTrend } from './ProgressLine';
import { adviceAll } from '../data/adviceSecs';

const medLine = (i: RxItem) => [`${i.brand || i.generic}${i.strength ? ' ' + i.strength : ''}`, [doseLabel(i), i.useTaper ? 'tapering' : freqLabel(i), !i.useTaper && durationLabel(i)].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
const fmtDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

interface Visit { r: Prescription; t: number; rows: [string, string][] }
function visitOf(r: Prescription): Visit {
  const c = r.clinical; const t = visitTs(r); const side = c.side && c.side !== 'N/A' ? ` (${c.side})` : '';
  const rows: [string, string][] = [
    ['Diagnosis', c.diagnosis.trim() ? c.diagnosis.trim() + side : ''], ['Complaint', c.complaint.trim()], ['Examination', c.examination.trim()], ['Investigations', c.investigations.trim()], ['Reports', repsText(r)],
    ['Assessment', rxAssessText(r, t)], ['Wound', woundLine(r) || ''], ['Medicines', r.items.map(medLine).join('\n')], ['Advice', adviceAll(c).join('; ')],
    ['Tests for next visit', (c.nextTests || '').trim()], ['Follow-up', r.followUpDays > 0 ? `after ${r.followUpDays} day${r.followUpDays === 1 ? '' : 's'} (${fmtDate(t + r.followUpDays * 86400000)})` : ''], ['Private note', c.notes.trim()],
  ];
  return { r, t, rows: rows.filter(([, v]) => v) };
}

/** Everything about one returning patient in one place: details, trend, and every earlier visit. Doctor's eyes only; nothing here is printed. */
export default function PatientHistory({ patientId, curId, onClose }: { patientId: string; curId?: string; onClose: () => void }) {
  const toast = useToast(); const [all, setAll] = useState(false);
  const p = useLiveQuery(() => db.patients.get(patientId), [patientId]);
  const list = useLiveQuery(() => db.prescriptions.where('patientId').equals(patientId).filter((r) => r.status === 'final' && r.id !== curId).toArray(), [patientId, curId]) || [];
  const visits = [...list].sort((a, b) => visitTs(b) - visitTs(a)).map(visitOf);
  const shown = all ? visits : visits.slice(0, 3);
  const surg = [...list].sort((a, b) => visitTs(b) - visitTs(a)).find((r) => r.assess?.surgery && (r.assess.surgery.what.trim() || r.assess.surgery.date));
  const sl = surg ? surgeryLine(surg.assess, Date.now()) : '';
  const a = p ? ageNow(p) : null;
  const head = p ? [p.name, a && fmtAge(a.age, a.ageUnit), p.sex, p.weight && `${p.weight} kg`, p.pid].filter(Boolean).join(' · ') : '';
  const text = () => [head, p?.allergies?.trim() && `Allergies: ${p.allergies.trim()}`, sl && `Surgery: ${sl}`, '', ...visits.flatMap((v) => [`${fmtDate(v.t)} (${agoText(v.t)})`, ...v.rows.filter(([k]) => k !== 'Private note').map(([k, val]) => `${k}: ${val}`), ''])].filter((x) => typeof x === 'string').join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const copy = async () => { try { await navigator.clipboard.writeText(text()); toast('Summary copied'); } catch { toast('Copy did not work on this browser'); } };
  return (
    <Modal wide title={<span className="flex items-center gap-2"><History size={18} /> Patient summary</span>} onClose={onClose} footer={<div className="flex items-center gap-2"><Btn variant="secondary" onClick={copy}><ClipboardCopy size={16} /> Copy</Btn><Btn className="ml-auto" variant="ghost" onClick={onClose}>Close</Btn></div>}>
      <div className="space-y-3 text-sm">
        {p && <div className="rounded-xl bg-slate-50 p-3"><div className="text-base font-extrabold">{head}</div>
          {p.allergies?.trim() && <div className="mt-1 flex items-center gap-1.5 font-bold text-rose-700"><AlertTriangle size={15} /> Allergies: {p.allergies.trim()}</div>}
          {sl && <div className="mt-1 font-bold text-teal-800">Surgery: {sl}</div>}
          <div className="mt-1 text-xs font-semibold text-slate-500">{visits.length} earlier visit{visits.length === 1 ? '' : 's'}{visits[0] ? ` · last ${shortDate(visits[0].t)} (${agoText(visits[0].t)})` : ''}</div></div>}
        <ProgressTrend rxs={list} />
        {!visits.length && <div className="text-slate-500">No earlier finished prescriptions for this patient.</div>}
        {shown.map((v) => (
          <div key={v.r.id} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 font-extrabold text-teal-800">{fmtDate(v.t)} <span className="font-semibold text-slate-500">({agoText(v.t)})</span></div>
            <dl className="space-y-1">{v.rows.map(([k, val]) => <div key={k} className="flex gap-2"><dt className="w-28 shrink-0 text-xs font-extrabold text-slate-500">{k}</dt><dd className="min-w-0 flex-1 whitespace-pre-line break-words font-semibold text-slate-800">{val}</dd></div>)}</dl>
          </div>))}
        {visits.length > 3 && <button type="button" className="w-full rounded-xl border border-dashed border-slate-300 py-2 text-sm font-bold text-slate-500" onClick={() => setAll(!all)}>{all ? 'Show only the last 3 visits' : `Show all ${visits.length} visits`}</button>}
      </div>
    </Modal>
  );
}
