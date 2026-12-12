import { useEffect, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { cqClinicFull, cqClinicUpdate, cqMsg, type CqClinicFull } from '../lib/clinicq';
import { toMin } from '../lib/cqAppts';
import { Btn, Field, Modal } from './ui';
import { cx } from '../lib/util';

const ORDER = [1, 2, 3, 4, 5, 6, 0]; const NAME = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function check(c: CqClinicFull): string {
  if (!c.name.trim()) return 'Enter the clinic name.';
  for (const d of c.doctors) {
    const s = d.schedule;
    if (!d.name.trim()) return 'Enter the doctor name.';
    if (s.slotMinutes < 5 || s.slotMinutes > 120) return 'Slot length must be 5 to 120 minutes.';
    if (s.perSlot < 1 || s.perSlot > 50) return 'Patients per slot must be 1 to 50.';
    for (const [day, list] of Object.entries(s.days)) {
      const sorted = [...list].sort((a, b) => toMin(a.start) - toMin(b.start));
      for (let i = 0; i < sorted.length; i++) {
        if (!sorted[i].start || !sorted[i].end) return `${NAME[+day]}: fill both times.`;
        if (toMin(sorted[i].end) <= toMin(sorted[i].start)) return `${NAME[+day]}: end time must be after start time.`;
        if (i > 0 && toMin(sorted[i].start) < toMin(sorted[i - 1].end)) return `${NAME[+day]}: timings overlap.`;
      }
    }
  }
  return '';
}

/** Clinic name, area, doctor and weekly timings: everything a doctor sets once, without leaving MedScript. */
export default function ClinicSettings({ clinicId, onClose, onSaved }: { clinicId: string; onClose: () => void; onSaved: () => void }) {
  const [c, setC] = useState<CqClinicFull | null>(null); const [di, setDi] = useState(0); const [day, setDay] = useState(1); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { cqClinicFull(clinicId).then((x) => setC(x ? structuredClone(x) : null)).catch((e) => setErr(cqMsg(e))); }, [clinicId]);
  if (!c) return <Modal title="Clinic settings" onClose={onClose}><div className="p-4 text-sm text-slate-500">{err || 'Loading…'}</div></Modal>;
  const doc = c.doctors[di]; if (!doc) return <Modal title="Clinic settings" onClose={onClose}><div className="p-4 text-sm text-slate-500">No doctor found in this clinic.</div></Modal>;
  const sch = doc.schedule; const list = sch.days[day] ?? [];
  const setDoc = (p: Partial<typeof doc>) => setC({ ...c, doctors: c.doctors.map((d, i) => (i === di ? { ...d, ...p } : d)) });
  const setSch = (p: Partial<typeof sch>) => setDoc({ schedule: { ...sch, ...p } });
  const setList = (l: { start: string; end: string }[]) => setSch({ days: { ...sch.days, [day]: l } });
  const copyAll = () => { const days = { ...sch.days }; for (const d of [1, 2, 3, 4, 5, 6]) days[d] = structuredClone(list); setSch({ days }); };
  const save = async () => {
    const e = check(c); if (e) return setErr(e);
    setBusy(true); setErr('');
    try { await cqClinicUpdate(clinicId, c); onSaved(); onClose(); } catch (x) { setErr(cqMsg(x)); }
    setBusy(false);
  };
  return (
    <Modal title="Clinic settings" onClose={onClose} wide footer={<div className="flex items-center gap-2">{err && <span className="flex-1 text-sm font-bold text-red-700">{err}</span>}<Btn className="ml-auto" disabled={busy} onClick={save}>Save</Btn></div>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Clinic name" className="sm:col-span-3"><input className="field" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></Field>
          <Field label="Area"><input className="field" value={c.area} onChange={(e) => setC({ ...c, area: e.target.value })} /></Field>
          <Field label="City"><input className="field" value={c.city} onChange={(e) => setC({ ...c, city: e.target.value })} /></Field>
        </div>
        {c.doctors.length > 1 && <Field label="Doctor"><select className="field" value={di} onChange={(e) => setDi(+e.target.value)}>{c.doctors.map((d, i) => <option key={d.id} value={i}>{d.name}</option>)}</select></Field>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Doctor name"><input className="field" value={doc.name} onChange={(e) => setDoc({ name: e.target.value })} /></Field>
          <Field label="Qualification"><input className="field" value={doc.qualification || ''} onChange={(e) => setDoc({ qualification: e.target.value })} /></Field>
          <Field label="Speciality"><input className="field" value={doc.speciality || ''} onChange={(e) => setDoc({ speciality: e.target.value })} /></Field>
        </div>
        <div>
          <div className="mb-1.5 text-sm font-bold">Weekly timings</div>
          <div className="grid grid-cols-7 gap-1.5">{ORDER.map((d) => (
            <button key={d} onClick={() => setDay(d)} className={cx('rounded-xl border py-2 text-xs font-bold', day === d ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white')}>{NAME[d]}<div className={cx('mx-auto mt-1 h-1.5 w-1.5 rounded-full', (sch.days[d] ?? []).length ? (day === d ? 'bg-white' : 'bg-emerald-500') : 'bg-slate-300')} /></button>
          ))}</div>
          <div className="mt-3 space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between text-sm font-bold">{NAME[day]} · {list.length ? `${list.length} timing${list.length > 1 ? 's' : ''}` : 'Closed'}{list.length > 0 && <button className="inline-flex items-center gap-1 text-xs font-bold text-brand" onClick={copyAll}><Copy size={13} /> Copy to Mon–Sat</button>}</div>
            {list.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="time" aria-label="Start" className="field !py-2" value={s.start} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} /><span className="text-slate-500">to</span>
                <input type="time" aria-label="End" className="field !py-2" value={s.end} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} />
                <button aria-label="Remove timing" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={() => setList(list.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
              </div>
            ))}
            <Btn size="sm" variant="secondary" onClick={() => setList([...list, { start: list.length ? list[list.length - 1].end : '10:00', end: list.length ? '20:00' : '13:00' }])}><Plus size={14} /> Add timing</Btn>
            {list.length === 0 && <div className="text-xs text-slate-500">No timings means the clinic is closed that day.</div>}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Slot length (minutes)"><select className="field" value={sch.slotMinutes} onChange={(e) => setSch({ slotMinutes: +e.target.value })}>{[5, 10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m}</option>)}</select></Field>
          <Field label="Patients per slot"><input className="field" type="number" min={1} max={50} value={sch.perSlot} onChange={(e) => setSch({ perSlot: Math.max(1, Math.min(50, +e.target.value || 1)) })} /></Field>
          <label className="flex items-center gap-2 pt-6 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={sch.dressing} onChange={(e) => setSch({ dressing: e.target.checked })} /> Dressing slots</label>
        </div>
        <p className="text-xs text-slate-500">Saving does not cancel anything. Patients who already booked keep their tokens.</p>
      </div>
    </Modal>
  );
}
