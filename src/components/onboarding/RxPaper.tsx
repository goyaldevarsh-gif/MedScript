import { cx } from '../../lib/util';

export type PaperStyle = 'classic' | 'modern' | 'minimal' | 'sidebar' | 'compact';
export interface PaperProps {
  name: string; quals: string; reg: string; phone: string;
  clinic: string; address: string; timings: string;
  logo?: string; signature?: string;
  accent: string; style: PaperStyle; hasStamp: boolean;
  className?: string; flat?: boolean; /** the field being typed in, highlighted on the pad */ focus?: '' | 'doctor' | 'clinic' | 'logo' | 'sign';
}
const clip = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
const mix = (hex: string, k: number) => { // k = share of the colour, rest white
  const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return '#f3f6fa';
  const v = parseInt(m[1], 16); const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => Math.round(255 - (255 - x) * k));
  return `rgb(${c.join(',')})`;
};
/** A to-scale picture of the prescription that fills in as the doctor types: grey bars turn into the real text. */
export default function RxPaper(p: PaperProps) {
  const { style: st, accent } = p;
  const minimal = st === 'minimal', modern = st === 'modern', side = st === 'sidebar', compact = st === 'compact';
  const tint = minimal ? '#f6f6f6' : mix(accent, 0.1);
  const rule = minimal ? '#d4d4d4' : mix(accent, 0.55);
  const x0 = side ? 84 : 22; // content starts after the side panel
  const hy = compact ? 0 : 6; // header height tweak
  const Bar = ({ x, y, w, h = 6, c = '#e2e8f0', d = 0 }: { x: number; y: number; w: number; h?: number; c?: string; d?: number }) => (
    <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={c} className="ob-draw" style={{ animationDelay: d + 's' }} />
  );
  const name = p.name.trim(), clinic = p.clinic.trim();
  return (
    <svg viewBox="0 0 340 480" role="img" aria-label="Preview of your prescription" className={cx('h-auto w-full', p.flat ? 'drop-shadow-md' : 'drop-shadow-[0_18px_40px_rgba(2,12,27,.45)]', p.className)}>
      <rect width="340" height="480" rx="8" fill="#fff" />
      {modern && <rect width="340" height="12" rx="0" fill={accent} />}
      {modern && <rect y="12" width="340" height="2.5" fill="#10243A" />}
      {side && <rect width="68" height="480" rx="8" fill={mix(accent, 0.1)} />}
      {side && <g>{[0, 1, 2, 3, 4].map((i) => <rect key={i} x="10" y={92 + i * 20} width={i % 2 ? 40 : 48} height="5" rx="2.5" fill={mix(accent, 0.45)} />)}<rect x="10" y="40" width="48" height="22" rx="4" fill={accent} opacity=".9" /><rect x="18" y="420" width="32" height="32" rx="3" fill="none" stroke={accent} strokeWidth="2" opacity=".6" /></g>}
      {/* header */}
      <g transform={`translate(0 ${modern ? 8 : 0})`}>
        {p.logo ? <image href={p.logo} x={x0} y={18 + hy / 2} width="40" height="34" preserveAspectRatio="xMinYMid meet" /> : <rect x={x0} y={22} width="30" height="30" rx="8" fill={mix(accent, 0.14)} />}
        {!p.logo && <path d={`M${x0 + 7} 44 L${x0 + 11} 28 L${x0 + 16} 38 L${x0 + 21} 28 L${x0 + 24} 44`} fill="none" stroke={accent} strokeWidth="3.4" opacity=".75" />}
        {clinic ? <text x={x0 + 46} y="34" fontSize={compact ? 10.5 : 12} fontWeight="800" fill="#10243A">{clip(clinic, side ? 14 : 22)}</text> : <Bar x={x0 + 46} y={28} w={side ? 70 : 100} h={8} c="#cfd8e3" d={0} />}
        {p.address.trim() ? <text x={x0 + 46} y="47" fontSize="7.2" fill="#64748b">{clip(p.address.trim(), side ? 20 : 34)}</text> : <Bar x={x0 + 46} y={43} w={side ? 56 : 84} h={5} d={0.1} />}
        {p.timings.trim() ? <text x={x0 + 46} y="57" fontSize="6.6" fill="#94a3b8">{clip(p.timings.trim(), side ? 22 : 38)}</text> : <Bar x={x0 + 46} y={54} w={side ? 44 : 60} h={4} d={0.15} />}
        {/* doctor */}
        <g textAnchor="end">
          {name ? <text x="320" y="33" fontSize={compact ? 10.5 : 12} fontWeight="800" fill={modern ? accent : '#10243A'}>{clip(/^dr\.?\s/i.test(name) ? name : 'Dr. ' + name, side ? 16 : 20)}</text> : <Bar x={side ? 210 : 214} y={27} w={side ? 108 : 106} h={8} c="#cfd8e3" d={0.05} />}
          {p.quals.trim() ? <text x="320" y="45" fontSize="7.2" fill="#475569">{clip(p.quals.trim(), 30)}</text> : <Bar x={236} y={41} w={84} h={5} d={0.12} />}
          {p.reg.trim() ? <text x="320" y="55" fontSize="6.8" fill="#64748b">Reg. No. {clip(p.reg.trim(), 16)}</text> : <Bar x={252} y={51} w={68} h={4} d={0.18} />}
          {p.phone.trim() && <text x="320" y="65" fontSize="6.6" fill="#94a3b8">+91-{p.phone.replace(/\D/g, '').slice(-10)}</text>}
        </g>
        <rect x={x0} y={72} width={340 - x0 - 20} height={minimal ? 0.8 : 2} fill={minimal ? '#bdbdbd' : accent} className="ob-draw" />
      </g>
      {/* patient strip */}
      <g transform={`translate(0 ${modern ? 8 : 0})`}>
        <rect x={x0} y="84" width={340 - x0 - 20} height="34" rx={minimal ? 0 : 5} fill={tint} stroke={minimal ? '#d4d4d4' : 'none'} strokeWidth=".8" />
        <text x={x0 + 8} y="97" fontSize="7" fill="#64748b">Patient</text><text x={x0 + 8} y="109" fontSize="9" fontWeight="700" fill="#10243A">TEST Patient</text>
        <text x={x0 + 108} y="97" fontSize="7" fill="#64748b">Age / Sex</text><text x={x0 + 108} y="109" fontSize="9" fontWeight="700" fill="#10243A">45 / M</text>
        <text x={x0 + 168} y="97" fontSize="7" fill="#64748b">Date</text><text x={x0 + 168} y="109" fontSize="9" fontWeight="700" fill="#10243A">29 Dec 2026</text>
      </g>
      {/* body */}
      <g transform={`translate(0 ${modern ? 8 : 0})`}>
        <text x={x0} y="150" fontSize="9" fontWeight="800" fill={accent}>Diagnosis</text>
        <Bar x={x0} y={157} w={110} h={6} c="#cbd5e1" d={0.3} />
        <text x={x0} y="196" fontSize="30" fontWeight="800" fill={accent} opacity=".9" fontFamily="serif">℞</text>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x={x0 + 34} y={188 + i * 26} width={140 - i * 12} height="7" rx="3.5" fill="#cbd5e1" className="ob-draw" style={{ animationDelay: 0.4 + i * 0.15 + 's' }} />
            <rect x={x0 + 34} y={199 + i * 26} width={90 - i * 8} height="5" rx="2.5" fill="#e2e8f0" className="ob-draw" style={{ animationDelay: 0.5 + i * 0.15 + 's' }} />
            <rect x={340 - 20 - 52} y={190 + i * 26} width="52" height="8" rx="4" fill={tint} stroke={minimal ? '#d4d4d4' : 'none'} strokeWidth=".6" />
          </g>
        ))}
        <text x={x0} y="312" fontSize="9" fontWeight="800" fill={accent}>Advice</text>
        <Bar x={x0} y={319} w={160} h={5} d={0.9} /><Bar x={x0} y={331} w={128} h={5} d={1} />
      </g>
      {/* signature + stamp */}
      <g transform="translate(0 6)">
        <line x1={190} y1={430} x2={320} y2={430} stroke="#94a3b8" strokeWidth=".8" />
        {p.signature ? <image href={p.signature} x="206" y="388" width="100" height="40" preserveAspectRatio="xMidYMid meet" /> : <path d="M214 416 q10 -22 18 -4 t16 -2 t18 0 t14 -8" fill="none" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="3 3" />}
        <text x="320" y="441" fontSize="7" textAnchor="end" fill="#64748b">{name ? clip(/^dr\.?\s/i.test(name) ? name : 'Dr. ' + name, 26) : 'Doctor signature'}</text>
        {p.hasStamp && <g key={name + p.reg} className="ob-stamp">
          <circle cx="164" cy="408" r="26" fill="none" stroke={accent} strokeWidth="2" opacity=".85" />
          <circle cx="164" cy="408" r="21" fill="none" stroke={accent} strokeWidth=".8" opacity=".6" />
          <text x="164" y="406" fontSize="6.6" fontWeight="800" textAnchor="middle" fill={accent}>{clip(/^dr\.?\s/i.test(name) ? name : 'Dr. ' + name, 13)}</text>
          <text x="164" y="416" fontSize="5.6" textAnchor="middle" fill={accent}>Reg. {clip(p.reg.trim(), 11)}</text>
        </g>}
      </g>
      {p.focus && (() => { const t = modern ? 8 : 0; const r = p.focus === 'doctor' ? [196, 20 + t, 134, 52] : p.focus === 'clinic' ? [x0 - 4, 20 + t, 190 - (side ? 36 : 0), 46] : p.focus === 'logo' ? [x0 - 4, 16 + t, 50, 44] : [160, 376, 166, 72];
        return <rect key={p.focus} x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx="7" fill={accent} fillOpacity=".07" stroke={accent} strokeWidth="1.6" strokeDasharray="5 3" className="ob-blink" />; })()}
      <rect x={x0} y="462" width={340 - x0 - 20} height="4" rx="2" fill={mix(accent, 0.12)} />
    </svg>
  );
}
