import { useState } from 'react';
import { Btn } from './ui';
import { BEIGHTON, MEASURES, beighton, bodySize, cdai, das28Crp, das28Esr, ebl, harris, insall, measureBand, midParental, odi, ottawaAnkle, ottawaKnee, oxfordBand, quickDash, tourniquet, womac } from '../lib/scores';

export type ScoreKey = 'das' | 'cdai' | 'beighton' | 'ottawa' | 'insall' | 'oxford' | 'odi' | 'dash' | 'womac' | 'hhs' | 'xr' | 'body' | 'ebl' | 'tq' | 'ht';
export const SCORE_GROUPS: { g: string; items: { k: ScoreKey; l: string }[] }[] = [
  { g: 'OPD scores', items: [
  { k: 'das', l: 'DAS28 (rheumatoid arthritis)' }, { k: 'cdai', l: 'CDAI (arthritis, no blood test)' }, { k: 'beighton', l: 'Beighton (joint hypermobility)' },
  { k: 'ottawa', l: 'Ottawa rules: ankle, foot, knee X-ray?' }, { k: 'insall', l: 'Insall-Salvati (patella height)' }] },
  { g: 'Outcome scores', items: [{ k: 'oxford', l: 'Oxford knee / hip score band' }, { k: 'odi', l: 'Oswestry Disability Index (back)' }, { k: 'womac', l: 'WOMAC (knee / hip OA)' }, { k: 'hhs', l: 'Harris Hip Score' }, { k: 'dash', l: 'QuickDASH (arm and hand)' }] },
  { g: 'X-ray measurements', items: [{ k: 'xr', l: 'Alignment, knee, hip and spine angles' }] },
  { g: 'Body and surgery', items: [{ k: 'body', l: 'BSA, ideal and lean weight, BMR' }, { k: 'ebl', l: 'Blood lost (from Hb fall)' }, { k: 'tq', l: 'Tourniquet time' }, { k: 'ht', l: 'Child final height (mid-parental)' }] },
];
export const SCORES = SCORE_GROUPS.flatMap((g) => g.items);

function In({ label, v, set }: { label: string; v: string; set: (s: string) => void }) {
  return <label className="block"><span className="lbl">{label}</span><input inputMode="decimal" className="field" value={v} onChange={(e) => set(e.target.value)} /></label>;
}
function Tick({ label, on, set }: { label: string; on: boolean; set: (b: boolean) => void }) {
  return <label className="flex items-start gap-2 rounded-lg px-1 py-1 text-sm font-semibold"><input type="checkbox" className="mt-0.5" checked={on} onChange={(e) => set(e.target.checked)} /> {label}</label>;
}
function Out({ children, note, onNote }: { children: React.ReactNode; note: string; onNote: (t: string) => void }) {
  return <div className="mt-2 space-y-1.5 rounded-xl bg-slate-50 p-2.5 text-sm"><div>{children}</div><Btn size="sm" variant="secondary" onClick={() => onNote(note)}>Add to notes</Btn></div>;
}

/** OPD scores. Everything is typed in or ticked by the doctor; nothing reaches the prescription unless Add to notes is tapped. */
export default function ScoreCalc({ k, age, kg, female, onNote }: { k: ScoreKey; age: number; kg: number; female: boolean; onNote: (t: string) => void }) {
  const [tj, setTj] = useState(''); const [sj, setSj] = useState(''); const [lab, setLab] = useState(''); const [gh, setGh] = useState(''); const [useCrp, setUseCrp] = useState(false);
  const [pg, setPg] = useState(''); const [dg, setDg] = useState('');
  const [bt, setBt] = useState<Record<string, boolean>>({});
  const [ot, setOt] = useState<Record<string, boolean>>({});
  const [tl, setTl] = useState(''); const [pl, setPl] = useState(''); const [ox, setOx] = useState('');
  const [mk, setMk] = useState('hka'); const [mv, setMv] = useState('');
  const [hh, setHh] = useState(''); const [h2, setH2] = useState(''); const [h3, setH3] = useState(''); const [h4, setH4] = useState('');
  const [it, setIt] = useState<string[]>([]); const [tqm, setTqm] = useState(''); const [fa, setFa] = useState(''); const [mo, setMo] = useState(''); const [boy, setBoy] = useState(true);
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s));
  const tg = (m: Record<string, boolean>, s: (o: Record<string, boolean>) => void, key: string) => (b: boolean) => s({ ...m, [key]: b });

  if (k === 'das') {
    const r = useCrp ? das28Crp(n(tj), n(sj), n(lab), n(gh)) : das28Esr(n(tj), n(sj), n(lab), n(gh));
    return (<div className="space-y-2">
      <div className="grid grid-cols-2 gap-2"><In label="Tender joints (0 to 28)" v={tj} set={setTj} /><In label="Swollen joints (0 to 28)" v={sj} set={setSj} /></div>
      <div className="grid grid-cols-2 gap-2"><In label={useCrp ? 'CRP (mg/L)' : 'ESR (mm/h)'} v={lab} set={setLab} /><In label="Patient global health (0 to 100)" v={gh} set={setGh} /></div>
      <Tick label="Use CRP instead of ESR" on={useCrp} set={setUseCrp} />
      {r && <Out note={`DAS28-${useCrp ? 'CRP' : 'ESR'} ${r.v} (${r.band}); TJC ${tj}, SJC ${sj}, ${useCrp ? 'CRP' : 'ESR'} ${lab}`} onNote={onNote}><b>{r.v}</b> · {r.band}<div className="text-xs text-slate-500">Remission under 2.6, low up to 3.2, moderate up to 5.1, high above. Count the 28 joints: shoulders, elbows, wrists, MCPs, PIPs, thumb IP, knees.</div></Out>}
    </div>);
  }
  if (k === 'cdai') {
    const r = cdai(n(tj), n(sj), n(pg), n(dg));
    return (<div className="space-y-2">
      <div className="grid grid-cols-2 gap-2"><In label="Tender joints (0 to 28)" v={tj} set={setTj} /><In label="Swollen joints (0 to 28)" v={sj} set={setSj} /></div>
      <div className="grid grid-cols-2 gap-2"><In label="Patient global (0 to 10)" v={pg} set={setPg} /><In label="Doctor global (0 to 10)" v={dg} set={setDg} /></div>
      {r && <Out note={`CDAI ${r.v} (${r.band}); TJC ${tj}, SJC ${sj}`} onNote={onNote}><b>{r.v}</b> · {r.band}<div className="text-xs text-slate-500">Remission up to 2.8, low up to 10, moderate up to 22, high above.</div></Out>}
    </div>);
  }
  if (k === 'beighton') {
    const sc = BEIGHTON.filter((b) => bt[b.k]).length; const r = beighton(sc, age);
    return (<div className="space-y-1">
      {BEIGHTON.map((b) => <Tick key={b.k} label={b.l} on={!!bt[b.k]} set={tg(bt, setBt, b.k)} />)}
      {r && <Out note={`Beighton score ${r.score}/9 (${r.positive ? 'hypermobile' : 'not hypermobile'})`} onNote={onNote}><b>{r.score} / 9</b> · {r.positive ? 'Hypermobile' : 'Below the cut-off'}<div className="text-xs text-slate-500">Cut-off for this age: {r.cut} or more (6 child, 5 adult, 4 over 50).</div></Out>}
    </div>);
  }
  if (k === 'ottawa') {
    const a = ottawaAnkle({ ankle: !!ot.ankle, mid: !!ot.mid, lat: !!ot.lat, med: !!ot.med, mt5: !!ot.mt5, nav: !!ot.nav, cant: !!ot.cant });
    const kn = ottawaKnee({ age55: age >= 55 || !!ot.age55, patella: !!ot.patella, fibula: !!ot.fibula, flex: !!ot.flex, cant: !!ot.kcant });
    return (<div className="space-y-2">
      <div className="text-xs font-extrabold uppercase text-slate-500">Ankle / foot</div>
      <Tick label="Pain near the ankle bones" on={!!ot.ankle} set={tg(ot, setOt, 'ankle')} /><Tick label="Pain in the midfoot" on={!!ot.mid} set={tg(ot, setOt, 'mid')} />
      <Tick label="Tender: back edge or tip of outer ankle bone (lower 6 cm)" on={!!ot.lat} set={tg(ot, setOt, 'lat')} /><Tick label="Tender: back edge or tip of inner ankle bone (lower 6 cm)" on={!!ot.med} set={tg(ot, setOt, 'med')} />
      <Tick label="Tender: base of 5th metatarsal" on={!!ot.mt5} set={tg(ot, setOt, 'mt5')} /><Tick label="Tender: navicular" on={!!ot.nav} set={tg(ot, setOt, 'nav')} />
      <Tick label="Cannot take 4 steps" on={!!ot.cant} set={tg(ot, setOt, 'cant')} />
      <Out note={`Ottawa ankle/foot rule: ${a.text}`} onNote={onNote}><b>{a.text}</b></Out>
      <div className="text-xs font-extrabold uppercase text-slate-500">Knee (age 18 or more)</div>
      <Tick label={`Age 55 or more${age >= 55 ? ' (from patient age)' : ''}`} on={age >= 55 || !!ot.age55} set={tg(ot, setOt, 'age55')} /><Tick label="Isolated tenderness of the patella" on={!!ot.patella} set={tg(ot, setOt, 'patella')} />
      <Tick label="Tenderness at the head of the fibula" on={!!ot.fibula} set={tg(ot, setOt, 'fibula')} /><Tick label="Cannot bend the knee to 90°" on={!!ot.flex} set={tg(ot, setOt, 'flex')} /><Tick label="Cannot take 4 steps" on={!!ot.kcant} set={tg(ot, setOt, 'kcant')} />
      <Out note={`Ottawa knee rule: ${kn.xray ? `X-ray (${kn.why.join(', ')})` : 'no X-ray needed by this rule'}`} onNote={onNote}><b>{kn.xray ? 'X-ray the knee' : 'No X-ray needed by this rule'}</b>{kn.xray && <div className="text-xs text-slate-500">{kn.why.join(', ')}</div>}</Out>
      <div className="text-[11px] text-slate-500">Rules are for adults with a recent injury. Use your own judgement.</div>
    </div>);
  }
  if (k === 'insall') {
    const r = insall(n(tl), n(pl));
    return (<div className="space-y-2">
      <div className="grid grid-cols-2 gap-2"><In label="Patellar tendon length (mm)" v={tl} set={setTl} /><In label="Patella length (mm)" v={pl} set={setPl} /></div>
      <div className="text-xs text-slate-500">Measure on a lateral knee X-ray: tendon from the lower pole of the patella to the tibial tubercle; patella along its longest diagonal.</div>
      {r && <Out note={`Insall-Salvati ratio ${r.v} (${r.label})`} onNote={onNote}><b>{r.v}</b> · {r.label}</Out>}
    </div>);
  }
  if (k === 'xr') {
    const groups = [...new Set(MEASURES.map((m) => m.group))]; const m = MEASURES.find((x) => x.k === mk)!; const r = measureBand(mk, n(mv));
    return (<div className="space-y-2">
      <select className="field" value={mk} onChange={(e) => { setMk(e.target.value); setMv(''); }} aria-label="Measurement">{groups.map((g) => <optgroup key={g} label={g}>{MEASURES.filter((x) => x.group === g).map((x) => <option key={x.k} value={x.k}>{x.name}</option>)}</optgroup>)}</select>
      <In label={`Value you measured${m.unit ? ` (${m.unit})` : ''}`} v={mv} set={setMv} />
      {m.note && <div className="text-xs text-slate-500">{m.note}</div>}
      {r && <Out note={`${r.name} ${mv}${r.unit}: ${r.label}`} onNote={onNote}><b>{mv}{r.unit}</b> · {r.label}</Out>}
      <div className="text-[11px] text-slate-500">Typical adult reference values. The result only reads the number you measured.</div>
    </div>);
  }
  if (k === 'body') {
    const [hcm, setHcm] = [mv, setMv]; const r = bodySize(kg, n(hcm), !female, age);
    return (<div className="space-y-2">
      <div className="text-xs text-slate-500">Weight {kg > 0 ? `${kg} kg` : 'not entered'} comes from the patient; sex and age too.</div>
      <In label="Height (cm)" v={hcm} set={setHcm} />
      {r && <Out note={`BSA ${r.bsa} m², ideal weight ${r.ibw} kg, lean weight ${r.lbw} kg${r.bmr ? `, BMR ${r.bmr} kcal/day` : ''}`} onNote={onNote}>
        <div>BSA <b>{r.bsa} m²</b> (Mosteller)</div><div>Ideal body weight <b>{r.ibw} kg</b> (Devine)</div><div>Lean body weight <b>{r.lbw} kg</b> (Boer)</div>{r.bmr && <div>BMR <b>{r.bmr} kcal/day</b> (Mifflin-St Jeor)</div>}</Out>}
    </div>);
  }
  if (k === 'ebl') {
    const r = ebl(kg, female, n(hh), n(h2));
    return (<div className="space-y-2">
      <div className="text-xs text-slate-500">Weight {kg > 0 ? `${kg} kg` : 'not entered'} and sex come from the patient.</div>
      <div className="grid grid-cols-2 gap-2"><In label="Hb before (g/dL)" v={hh} set={setHh} /><In label="Hb after (g/dL)" v={h2} set={setH2} /></div>
      {r && <Out note={`Estimated blood loss about ${r.ml} mL (Hb ${hh} to ${h2}, blood volume ${r.ebv} mL)`} onNote={onNote}>Blood lost about <b>{r.ml} mL</b><div className="text-xs text-slate-500">Blood volume {r.ebv} mL × (Hb before − after) ÷ average Hb. Fluids and transfusion change the Hb, so treat it as a rough figure.</div></Out>}
    </div>);
  }
  if (k === 'tq') {
    const r = tourniquet(n(tqm));
    return (<div className="space-y-2"><In label="Tourniquet time so far (minutes)" v={tqm} set={setTqm} />
      {r && <Out note={`Tourniquet time ${tqm} min: ${r}`} onNote={onNote}><b>{tqm} min</b> · {r}</Out>}</div>);
  }
  if (k === 'ht') {
    const r = midParental(n(fa), n(mo), boy);
    return (<div className="space-y-2">
      <div className="flex gap-2"><label className="flex items-center gap-1.5 text-sm font-semibold"><input type="radio" checked={boy} onChange={() => setBoy(true)} /> Boy</label><label className="flex items-center gap-1.5 text-sm font-semibold"><input type="radio" checked={!boy} onChange={() => setBoy(false)} /> Girl</label></div>
      <div className="grid grid-cols-2 gap-2"><In label="Father's height (cm)" v={fa} set={setFa} /><In label="Mother's height (cm)" v={mo} set={setMo} /></div>
      {r && <Out note={`Mid-parental (target) height ${r.target} cm, range ${r.lo} to ${r.hi} cm`} onNote={onNote}>Target adult height <b>{r.target} cm</b> (range {r.lo} to {r.hi})<div className="text-xs text-slate-500">A genetic target only. For a limb discrepancy or growth plan use bone age and a growth chart.</div></Out>}
    </div>);
  }
  if (k === 'odi') {
    const vals = Array.from({ length: 10 }, (_, i) => (it[i] ?? '').trim() === '' ? null : Number(it[i])); const r = odi(vals);
    const names = ['Pain intensity', 'Personal care', 'Lifting', 'Walking', 'Sitting', 'Standing', 'Sleeping', 'Sex life', 'Social life', 'Travelling'];
    return (<div className="space-y-2"><div className="text-xs text-slate-500">Enter each section score 0 to 5 from the patient's form. Leave one blank if it was skipped (at least 8 needed).</div>
      <div className="grid grid-cols-2 gap-2">{names.map((nm, i) => <In key={nm} label={nm} v={it[i] ?? ''} set={(x) => setIt((p) => { const q = [...p]; q[i] = x; return q; })} />)}</div>
      {r && <Out note={`Oswestry Disability Index ${r.pct}% (${r.band})`} onNote={onNote}><b>{r.pct}%</b> · {r.band}<div className="text-xs text-slate-500">0 to 20 minimal, 21 to 40 moderate, 41 to 60 severe, 61 to 80 crippled, 81 to 100 bed-bound.</div></Out>}</div>);
  }
  if (k === 'dash') {
    const vals = Array.from({ length: 11 }, (_, i) => (it[i] ?? '').trim() === '' ? null : Number(it[i])); const r = quickDash(vals);
    return (<div className="space-y-2"><div className="text-xs text-slate-500">Enter the 11 item scores (1 to 5) from the patient's QuickDASH form. At least 10 are needed.</div>
      <div className="grid grid-cols-3 gap-2">{Array.from({ length: 11 }, (_, i) => <In key={i} label={`Item ${i + 1}`} v={it[i] ?? ''} set={(x) => setIt((p) => { const q = [...p]; q[i] = x; return q; })} />)}</div>
      {r !== null && <Out note={`QuickDASH ${r}/100 (higher is worse)`} onNote={onNote}><b>{r} / 100</b><div className="text-xs text-slate-500">0 is no disability, 100 is the most severe.</div></Out>}</div>);
  }
  if (k === 'womac') {
    const r = womac(n(hh), n(h2), n(h3));
    return (<div className="space-y-2"><div className="text-xs text-slate-500">Add up the patient's answers in each section (0 to 4 version).</div>
      <div className="grid grid-cols-3 gap-2"><In label="Pain (0 to 20)" v={hh} set={setHh} /><In label="Stiffness (0 to 8)" v={h2} set={setH2} /><In label="Function (0 to 68)" v={h3} set={setH3} /></div>
      {r && <Out note={`WOMAC ${r.total}/96 (${r.pct}%, higher is worse)`} onNote={onNote}><b>{r.total} / 96</b> · {r.pct}% <div className="text-xs text-slate-500">Higher is worse.</div></Out>}</div>);
  }
  if (k === 'hhs') {
    const r = harris(n(hh), n(h2), n(h3), n(h4));
    return (<div className="space-y-2"><div className="text-xs text-slate-500">Enter the points you scored in each part of the Harris Hip Score.</div>
      <div className="grid grid-cols-2 gap-2"><In label="Pain (0 to 44)" v={hh} set={setHh} /><In label="Function: gait and activities (0 to 47)" v={h2} set={setH2} /><In label="Absence of deformity (0 to 4)" v={h3} set={setH3} /><In label="Range of movement (0 to 5)" v={h4} set={setH4} /></div>
      {r && <Out note={`Harris Hip Score ${r.total}/100 (${r.band})`} onNote={onNote}><b>{r.total} / 100</b> · {r.band}<div className="text-xs text-slate-500">90 to 100 excellent, 80 to 89 good, 70 to 79 fair, under 70 poor.</div></Out>}</div>);
  }
  const r = oxfordBand(n(ox));
  return (<div className="space-y-2">
    <In label="Total score the patient got (0 to 48)" v={ox} set={setOx} />
    {r && <Out note={`Oxford score ${ox}/48 (${r})`} onNote={onNote}><b>{ox} / 48</b> · {r}<div className="text-xs text-slate-500">40 to 48 satisfactory, 30 to 39 mild to moderate, 20 to 29 moderate to severe, under 20 severe.</div></Out>}
  </div>);
}
