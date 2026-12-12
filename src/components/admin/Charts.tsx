import { useEffect, useRef, useState } from 'react';

export interface Series { name: string; color: string; data: number[]; kind?: 'area' | 'line' | 'bar' }
/** top of the y axis as 4 equal whole-number steps */
const nice = (m: number) => { const raw = Math.max(1, m) / 4; const p = Math.pow(10, Math.floor(Math.log10(raw))); const step = raw <= 10 ? Math.ceil(raw) : raw <= 50 ? Math.ceil(raw / 5) * 5 : raw <= 100 ? Math.ceil(raw / 10) * 10 : Math.ceil(raw / p) * p; return step * 4; };
function useWidth(): [React.RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement>(null); const [w, setW] = useState(640);
  useEffect(() => { const el = ref.current; if (!el) return; const f = () => setW(Math.max(260, Math.round(el.getBoundingClientRect().width))); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect(); }, []);
  return [ref, w];
}
const dm = (d: string) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** Hover or touch a chart to read every series for that day. Plain SVG, no library. */
export function TrendChart({ labels, series, height = 190 }: { labels: string[]; series: Series[]; height?: number }) {
  const [hi, setHi] = useState<number | null>(null);
  const [wrap, W] = useWidth();
  const H = height, L = 30, R = 8, T = 10, B = 22, n = labels.length;
  const max = nice(Math.max(1, ...series.flatMap((s) => s.data)));
  const x = (i: number) => L + (n <= 1 ? 0 : (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const bars = series.filter((s) => s.kind === 'bar'); const bw = Math.max(2, ((W - L - R) / Math.max(1, n)) * 0.62);
  const step = Math.max(1, Math.ceil(n / Math.max(3, Math.floor((W - L) / 70))));
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHi(Math.min(n - 1, Math.max(0, Math.round(((px - L) / (W - L - R)) * (n - 1))))); };
  const path = (s: Series) => s.data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  return (
    <div className="relative" ref={wrap}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full touch-pan-y select-none" role="img" aria-label={series.map((s) => s.name).join(', ') + ' over time'} onPointerMove={move} onPointerLeave={() => setHi(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => <g key={g}><line x1={L} x2={W - R} y1={y(max * g)} y2={y(max * g)} stroke="#e2e8f0" strokeWidth="1" /><text x={L - 5} y={y(max * g) + 3.5} textAnchor="end" fontSize="10" fill="#64748b">{Math.round(max * g)}</text></g>)}
        {labels.map((d, i) => i % step === 0 ? <text key={d} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="#64748b">{dm(d)}</text> : null)}
        {series.map((s) => s.kind === 'bar' ? s.data.map((v, i) => <rect key={i} x={x(i) - bw / 2 + (bars.indexOf(s) - (bars.length - 1) / 2) * (bw / bars.length)} width={bw / bars.length} y={y(v)} height={Math.max(0, y(0) - y(v))} rx="1.5" fill={s.color} opacity={hi === i ? 1 : 0.8} />) : (
          <g key={s.name}>
            {s.kind !== 'line' && <path d={`${path(s)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={s.color} opacity="0.12" />}
            <path d={path(s)} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
          </g>))}
        {hi !== null && <g><line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} stroke="#94a3b8" strokeDasharray="3 3" />{series.map((s) => <circle key={s.name} cx={x(hi)} cy={y(s.data[hi])} r="3.8" fill="#fff" stroke={s.color} strokeWidth="2" />)}</g>}
      </svg>
      {hi !== null && (
        <div className="pointer-events-none absolute top-1 z-10 rounded-lg bg-navy px-2.5 py-1.5 text-xs text-white shadow-lg" style={{ left: Math.min(W - 150, Math.max(2, x(hi) - 60)) }}>
          <div className="font-extrabold">{dm(labels[hi])}</div>
          {series.map((s) => <div key={s.name} className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}: <b>{s.data[hi]}</b></div>)}
        </div>
      )}
      <div className="mt-1 flex flex-wrap gap-3 text-xs font-semibold text-slate-600">{series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}</div>
    </div>
  );
}

export function Spark({ data, color }: { data: number[]; color: string }) {
  const W = 100, H = 28, max = Math.max(1, ...data); const n = data.length;
  const d = data.map((v, i) => `${i ? 'L' : 'M'}${((i * W) / Math.max(1, n - 1)).toFixed(1)},${(H - 2 - (v / max) * (H - 4)).toFixed(1)}`).join('');
  return <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-full" preserveAspectRatio="none" aria-hidden><path d={`${d}L${W},${H}L0,${H}Z`} fill={color} opacity=".12" /><path d={d} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" /></svg>;
}

export function Funnel({ steps }: { steps: { label: string; n: number; color: string }[] }) {
  const top = Math.max(1, steps[0]?.n || 1);
  return (
    <div className="space-y-2.5">
      {steps.map((s, i) => (
        <div key={s.label}>
          <div className="mb-1 flex items-baseline justify-between text-sm"><span className="font-bold text-navy">{s.label}</span><span className="text-slate-600"><b className="text-navy">{s.n}</b>{i > 0 && <span className="ml-1.5 text-xs">{Math.round((s.n / top) * 100)}%</span>}</span></div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(s.n ? 3 : 0, (s.n / top) * 100)}%`, background: s.color }} /></div>
        </div>
      ))}
    </div>
  );
}

export function HBars({ rows, color }: { rows: { label: string; n: number }[]; color: string }) {
  const top = Math.max(1, ...rows.map((r) => r.n));
  return <div className="space-y-2">{rows.map((r) => <div key={r.label} className="flex items-center gap-2 text-sm"><div className="w-36 shrink-0 truncate font-semibold text-navy sm:w-44" title={r.label}>{r.label}</div><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${(r.n / top) * 100}%`, background: color }} /></div><div className="w-10 text-right font-extrabold">{r.n}</div></div>)}</div>;
}
