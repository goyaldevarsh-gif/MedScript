import { useState } from 'react';
import { Btn, Chip } from './ui';
import { bmi, crcl, crclNote } from '../data/classify';
import { ageYears } from '../lib/age';
import { KID, LA, abl, kidDose, laMax, periop, since, type KidDrug, type LaDrug } from '../lib/calcs';
import ScoreCalc, { SCORES, SCORE_GROUPS, type ScoreKey } from './ScoreCalc';
import type { Patient } from '../lib/types';

const CALCS = [
  { k: 'bmi', l: 'BMI' }, { k: 'crcl', l: 'Kidney function (CrCl)' }, { k: 'la', l: 'Local anaesthetic, maximum dose' }, { k: 'abl', l: 'Allowable blood loss' },
  { k: 'peri', l: 'Surgery: TXA and cefazolin' }, { k: 'kid', l: 'Child dose by weight' }, { k: 'since', l: 'Days since injury / surgery' },
] as const;
type K = (typeof CALCS)[number]['k'];

function In({ label, v, set, type }: { label: string; v: string; set: (s: string) => void; type?: string }) {
  return <label className="block"><span className="lbl">{label}</span><input type={type} inputMode={type ? undefined : 'decimal'} className="field" value={v} onChange={(e) => set(e.target.value)} /></label>;
}
function Out({ children, note, onNote }: { children: React.ReactNode; note: string; onNote: (t: string) => void }) {
  return <div className="mt-2 space-y-1.5 rounded-xl bg-slate-50 p-2.5 text-sm"><div>{children}</div><Btn size="sm" variant="secondary" onClick={() => onNote(note)}>Add to notes</Btn></div>;
}

/** One calculator at a time, picked from a list. Nothing goes on the prescription unless the doctor taps Add to notes. */
export default function CalcPanel({ patient, onNote }: { patient: Patient; onNote: (t: string) => void }) {
  const [k, setK] = useState<K | ScoreKey>('bmi');
  const isScore = SCORES.some((x) => x.k === k);
  const [w, setW] = useState(patient.weight || ''); const [h, setH] = useState(''); const [cr, setCr] = useState('');
  const [drug, setDrug] = useState<LaDrug>('lido'); const [adr, setAdr] = useState(false);
  const [hb, setHb] = useState(''); const [hbMin, setHbMin] = useState('8');
  const [kd, setKd] = useState<KidDrug>('para'); const [dt, setDt] = useState('');
  const kg = Number(w); const female = patient.sex === 'Female'; const age = ageYears(patient.age, patient.ageUnit);
  const b = bmi(kg, Number(h)); const cc = crcl(age, kg, Number(cr), female);
  const la = laMax(drug, adr, kg); const bl = abl(kg, female, Number(hb), Number(hbMin)); const pp = periop(kg); const kdose = kidDose(kd, kg); const sn = since(dt);
  return (
    <div className="space-y-3">
      <select className="field" value={k} onChange={(e) => setK(e.target.value as K | ScoreKey)} aria-label="Calculator">
        {SCORE_GROUPS.map((g) => <optgroup key={g.g} label={g.g}>{g.items.map((c) => <option key={c.k} value={c.k}>{c.l}</option>)}</optgroup>)}
        <optgroup label="Dose and other">{CALCS.map((c) => <option key={c.k} value={c.k}>{c.l}</option>)}</optgroup></select>
      {isScore && <ScoreCalc key={k} k={k as ScoreKey} age={age} kg={kg} female={female} onNote={onNote} />}
      {!isScore && k !== 'since' && <In label="Weight (kg)" v={w} set={setW} />}
      {k === 'bmi' && <><In label="Height (cm)" v={h} set={setH} />{b && <Out note={`BMI ${b.v} (${b.label})`} onNote={onNote}><b>{b.v}</b> kg/m² · {b.label}</Out>}</>}
      {k === 'crcl' && <><In label="Serum creatinine (mg/dL)" v={cr} set={setCr} /><div className="text-xs text-slate-500">Uses age {age || '?'} and sex from the patient. Cockcroft-Gault.</div>
        {cc !== null && <Out note={`CrCl ${cc} mL/min (creatinine ${cr})`} onNote={onNote}><b>{cc}</b> mL/min · {crclNote(cc)}</Out>}</>}
      {k === 'la' && <>
        <div className="flex flex-wrap gap-2">{(Object.keys(LA) as LaDrug[]).map((d) => <Chip key={d} active={drug === d} onClick={() => setDrug(d)}>{LA[d].name}</Chip>)}</div>
        {LA[drug].adr && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={adr} onChange={(e) => setAdr(e.target.checked)} /> With adrenaline</label>}
        {la && <Out note={`${LA[drug].name}${adr && LA[drug].adr ? ' with adrenaline' : ''}: maximum ${la.mg} mg for ${kg} kg`} onNote={onNote}>
          Maximum <b>{la.mg} mg</b> ({la.capped ? `absolute cap ${la.cap} mg` : `${la.perKg} mg/kg`}). That is {la.ml.map((m) => `${m.ml} mL of ${m.l}`).join(' or ')}.<div className="text-xs text-slate-500">Total across all sites. Give less in the elderly, liver or heart disease.</div></Out>}</>}
      {k === 'abl' && <><div className="grid grid-cols-2 gap-2"><In label="Hb now (g/dL)" v={hb} set={setHb} /><In label="Lowest acceptable Hb" v={hbMin} set={setHbMin} /></div>
        {bl && <Out note={`Allowable blood loss about ${bl.abl} mL (Hb ${hb} to ${hbMin}, blood volume ${bl.ebv} mL)`} onNote={onNote}>Allowable loss about <b>{bl.abl} mL</b><div className="text-xs text-slate-500">Blood volume {bl.ebv} mL ({female ? 65 : 70} mL/kg) × (Hb now − lowest) ÷ Hb now</div></Out>}</>}
      {k === 'peri' && pp && <div className="space-y-2 rounded-xl bg-slate-50 p-2.5 text-sm">
        <div>TXA 15 mg/kg = <b>{pp.txaMg} mg</b> <span className="text-xs text-slate-500">(many give a flat 1 g)</span></div>
        <div>Cefazolin prophylaxis = <b>{pp.cefMg / 1000} g</b> IV <span className="text-xs text-slate-500">({pp.cefMg === 3000 ? '3 g for 120 kg or more' : '2 g, 3 g if 120 kg or more'})</span></div>
        <Btn size="sm" variant="secondary" onClick={() => onNote(`Weight ${kg} kg: TXA 15 mg/kg = ${pp.txaMg} mg, cefazolin ${pp.cefMg / 1000} g`)}>Add to notes</Btn></div>}
      {k === 'kid' && <>
        <div className="flex flex-wrap gap-2">{(Object.keys(KID) as KidDrug[]).map((d) => <Chip key={d} active={kd === d} onClick={() => setKd(d)}>{KID[d].name}</Chip>)}</div>
        {kdose && <Out note={`${KID[kd].name} ${kdose.mg} mg per dose, ${KID[kd].every}, for ${kg} kg`} onNote={onNote}>
          <b>{kdose.mg} mg</b> per dose, {KID[kd].every} ({KID[kd].perKg} mg/kg). Daily maximum {kdose.dayMax} mg.<div>{kdose.ml.map((m) => `${m.ml} mL of ${m.l}`).join(' or ')}</div><div className="text-xs text-slate-500">Check the strength on the bottle.</div></Out>}</>}
      {k === 'since' && <><label className="block"><span className="lbl">Date of injury or surgery</span><input type="date" className="field" value={dt} onChange={(e) => setDt(e.target.value)} /></label>
        {sn && <Out note={`${sn.text} since injury/surgery (${dt})`} onNote={onNote}><b>{sn.text}</b></Out>}</>}
      {!isScore && <div className="text-[11px] text-slate-500">Typical adult or standard values. Check against your own protocol.</div>}
    </div>
  );
}
