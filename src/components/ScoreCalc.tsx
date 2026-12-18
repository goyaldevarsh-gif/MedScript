import { useState } from 'react';
import { Btn } from './ui';
import { BEIGHTON, beighton, cdai, das28Crp, das28Esr, insall, ottawaAnkle, ottawaKnee, oxfordBand } from '../lib/scores';

export type ScoreKey = 'das' | 'cdai' | 'beighton' | 'ottawa' | 'insall' | 'oxford';
export const SCORES: { k: ScoreKey; l: string }[] = [
  { k: 'das', l: 'DAS28 (rheumatoid arthritis)' }, { k: 'cdai', l: 'CDAI (arthritis, no blood test)' }, { k: 'beighton', l: 'Beighton (joint hypermobility)' },
  { k: 'ottawa', l: 'Ottawa rules: ankle, foot, knee X-ray?' }, { k: 'insall', l: 'Insall-Salvati (patella height)' }, { k: 'oxford', l: 'Oxford knee / hip score band' },
];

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
export default function ScoreCalc({ k, age, onNote }: { k: ScoreKey; age: number; onNote: (t: string) => void }) {
  const [tj, setTj] = useState(''); const [sj, setSj] = useState(''); const [lab, setLab] = useState(''); const [gh, setGh] = useState(''); const [useCrp, setUseCrp] = useState(false);
  const [pg, setPg] = useState(''); const [dg, setDg] = useState('');
  const [bt, setBt] = useState<Record<string, boolean>>({});
  const [ot, setOt] = useState<Record<string, boolean>>({});
  const [tl, setTl] = useState(''); const [pl, setPl] = useState(''); const [ox, setOx] = useState('');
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
  const r = oxfordBand(n(ox));
  return (<div className="space-y-2">
    <In label="Total score the patient got (0 to 48)" v={ox} set={setOx} />
    {r && <Out note={`Oxford score ${ox}/48 (${r})`} onNote={onNote}><b>{ox} / 48</b> · {r}<div className="text-xs text-slate-500">40 to 48 satisfactory, 30 to 39 mild to moderate, 20 to 29 moderate to severe, under 20 severe.</div></Out>}
  </div>);
}
