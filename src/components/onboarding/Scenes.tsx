/* Three small animated pictures for the welcome slides. Drawn in SVG + CSS only: no images, no animation library, works offline. */
const W = '#fff';
const d = (s: number) => ({ animationDelay: s + 's' });

export function SceneRx() {
  return (
    <svg viewBox="0 0 320 220" className="h-auto w-full max-w-[400px] overflow-visible lg:max-w-[520px]" aria-hidden>
      <circle cx="160" cy="110" r="92" fill="#2563EB" opacity=".16" className="ob-ring" />
      <circle cx="160" cy="110" r="92" fill="#2563EB" opacity=".14" className="ob-ring" style={d(1.3)} />
      <g className="ob-float">
        <rect x="92" y="18" width="136" height="184" rx="12" fill={W} />
        <rect x="92" y="18" width="136" height="26" rx="12" fill="#2563EB" />
        <rect x="92" y="34" width="136" height="10" fill="#2563EB" />
        <rect x="104" y="26" width="46" height="6" rx="3" fill={W} opacity=".95" className="ob-draw" />
        <text x="106" y="82" fontSize="26" fontWeight="800" fill="#2563EB" fontFamily="serif">℞</text>
        {[0, 1, 2, 3].map((i) => <g key={i}><rect x="138" y={62 + i * 22} width={76 - i * 8} height="7" rx="3.5" fill="#cbd5e1" className="ob-draw" style={d(0.5 + i * 0.35)} /><rect x="138" y={73 + i * 22} width={52 - i * 5} height="5" rx="2.5" fill="#e2e8f0" className="ob-draw" style={d(0.65 + i * 0.35)} /></g>)}
        <circle cx="206" cy="172" r="15" fill="#0D9488" className="ob-pop" style={d(2.1)} />
        <path d="M199 172 l5 5 l9 -10" fill="none" stroke={W} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="ob-pop" style={d(2.25)} />
      </g>
      <g className="ob-rise" style={d(0.9)}><rect x="20" y="64" width="78" height="26" rx="13" fill="#0D9488" /><text x="59" y="81" fontSize="10.5" fontWeight="700" fill={W} textAnchor="middle">Knee OA</text></g>
      <g className="ob-rise" style={d(1.4)}><rect x="236" y="104" width="68" height="26" rx="13" fill="#2563EB" /><text x="270" y="121" fontSize="10.5" fontWeight="700" fill={W} textAnchor="middle">Print</text></g>
      <g className="ob-rise" style={d(1.9)}><rect x="228" y="148" width="86" height="26" rx="13" fill="#16a34a" /><text x="271" y="165" fontSize="10.5" fontWeight="700" fill={W} textAnchor="middle">WhatsApp</text></g>
    </svg>
  );
}

export function SceneDesk() {
  const rows = [['1', 'Done', '#64748b'], ['2', 'In room', '#0D9488'], ['3', 'Waiting', '#2563EB'], ['4', 'Waiting', '#2563EB']];
  return (
    <svg viewBox="0 0 320 232" className="h-auto w-full max-w-[400px] overflow-visible lg:max-w-[520px]" aria-hidden>
      <rect x="40" y="22" width="240" height="176" rx="16" fill="#17324d" stroke="#2c5078" strokeWidth="2" />
      <text x="58" y="46" fontSize="11" fontWeight="800" fill={W}>Today's queue</text>
      <rect x="214" y="35" width="50" height="16" rx="8" fill="#0D9488" className="ob-blink" /><text x="239" y="47" fontSize="8.5" fontWeight="700" fill={W} textAnchor="middle">LIVE</text>
      {rows.map(([n, t, c], i) => (
        <g key={n} className="ob-slide" style={d(0.3 + i * 0.35)}>
          <rect x="54" y={62 + i * 32} width="212" height="26" rx="9" fill={i === 1 ? '#0b766d' : '#1f3f5f'} />
          <circle cx="72" cy={75 + i * 32} r="9" fill={c} /><text x="72" y={78.5 + i * 32} fontSize="10" fontWeight="800" fill={W} textAnchor="middle">{n}</text>
          <rect x="90" y={71 + i * 32} width={70 - i * 6} height="7" rx="3.5" fill={W} opacity=".75" />
          <text x="254" y={79 + i * 32} fontSize="9" fontWeight="700" fill={W} opacity=".85" textAnchor="end">{t}</text>
        </g>
      ))}
      <g className="ob-pop" style={d(1.9)}><rect x="176" y="186" width="116" height="30" rx="15" fill="#16a34a" /><text x="234" y="205" fontSize="10" fontWeight="700" fill={W} textAnchor="middle">Reminder sent</text></g>
      <g className="ob-pop ob-float" style={d(1.2)}><circle cx="278" cy="26" r="15" fill="#2563EB" /><path d="M271 26h14M278 19v14" stroke={W} strokeWidth="3.4" strokeLinecap="round" /></g>
    </svg>
  );
}

export function SceneBackup() {
  return (
    <svg viewBox="0 0 320 232" className="h-auto w-full max-w-[400px] overflow-visible lg:max-w-[520px]" aria-hidden>
      <circle cx="160" cy="110" r="70" fill="#0D9488" opacity=".18" className="ob-ring" />
      <circle cx="160" cy="110" r="70" fill="#0D9488" opacity=".14" className="ob-ring" style={d(1.3)} />
      <g className="ob-orbit">
        {[0, 120, 240].map((a, i) => <g key={a} transform={`rotate(${a} 160 110)`}><rect x="152" y="22" width="16" height="22" rx="4" fill="#2563EB" /><rect x="155" y="26" width="10" height="12" rx="1.5" fill={W} opacity=".9" style={d(i)} /></g>)}
      </g>
      <g className="ob-float">
        <path d="M118 128 a26 26 0 0 1 4 -51 a36 36 0 0 1 68 -6 a30 30 0 0 1 14 57 z" fill={W} />
        <path d="M160 74 l24 9 v18 c0 15 -10 25 -24 31 c-14 -6 -24 -16 -24 -31 v-18 z" fill="#0D9488" className="ob-pop" style={d(0.5)} />
        <path d="M149 103 l8 8 l14 -16" fill="none" stroke={W} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="ob-pop" style={d(0.8)} />
      </g>
      <text x="160" y="224" fontSize="11" fontWeight="700" fill={W} textAnchor="middle" opacity=".85" className="ob-rise" style={d(1)}>Your own Google Drive</text>
    </svg>
  );
}


export function SceneLang() {
  return (
    <svg viewBox="0 0 320 220" className="h-auto w-full max-w-[400px] overflow-visible lg:max-w-[520px]" aria-hidden>
      <circle cx="160" cy="112" r="90" fill="#7c3aed" opacity=".14" className="ob-ring" />
      <g className="ob-float" style={d(0.4)}>
        <g transform="rotate(-8 110 120)"><rect x="40" y="40" width="130" height="152" rx="12" fill={W} opacity=".95" /><rect x="40" y="40" width="130" height="22" rx="12" fill="#2563EB" /><rect x="40" y="52" width="130" height="10" fill="#2563EB" />
          <text x="54" y="88" fontSize="10" fontWeight="800" fill="#2563EB">Medicines</text>
          {[0, 1, 2].map((i) => <rect key={i} x="54" y={98 + i * 20} width={92 - i * 12} height="7" rx="3.5" fill="#cbd5e1" className="ob-draw" style={d(0.6 + i * 0.25)} />)}
          <text x="54" y="170" fontSize="10" fontWeight="800" fill="#2563EB">Advice</text><rect x="54" y="177" width="80" height="6" rx="3" fill="#e2e8f0" /></g>
      </g>
      <g className="ob-float" style={d(1.2)}>
        <g transform="rotate(6 220 124)"><rect x="150" y="32" width="136" height="160" rx="12" fill={W} /><rect x="150" y="32" width="136" height="22" rx="12" fill="#0D9488" /><rect x="150" y="44" width="136" height="10" fill="#0D9488" />
          <text x="164" y="82" fontSize="12" fontWeight="800" fill="#0D9488">दवाइयाँ</text>
          {[0, 1, 2].map((i) => <rect key={i} x="164" y={92 + i * 20} width={96 - i * 12} height="7" rx="3.5" fill="#cbd5e1" className="ob-draw" style={d(1.4 + i * 0.25)} />)}
          <text x="164" y="164" fontSize="12" fontWeight="800" fill="#0D9488">सलाह</text><rect x="164" y="172" width="84" height="6" rx="3" fill="#e2e8f0" /></g>
      </g>
      <g className="ob-pop" style={d(2)}><rect x="104" y="6" width="112" height="28" rx="14" fill="#17324d" stroke="#2c5078" /><rect x="108" y="10" width="52" height="20" rx="10" fill={W} /><text x="134" y="24" fontSize="10" fontWeight="800" fill="#10243A" textAnchor="middle">English</text><text x="188" y="24" fontSize="11" fontWeight="800" fill={W} textAnchor="middle">हिंदी</text></g>
    </svg>
  );
}

/** one-shot confetti for the last step */
export function Confetti() {
  const cols = ['#2563EB', '#0D9488', '#f59e0b', '#e11d48', '#7c3aed', '#16a34a'];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-0">
      {Array.from({ length: 34 }, (_, i) => {
        const dx = ((i * 53) % 260) - 130, rot = ((i * 97) % 720) - 360;
        return <span key={i} className="ob-confetti" style={{ left: ((i * 29) % 100) + '%', background: cols[i % cols.length], animationDelay: (i % 9) * 0.07 + 's', animationDuration: 2.2 + (i % 5) * 0.25 + 's', ['--dx' as string]: dx + 'px', ['--rot' as string]: rot + 'deg' } as React.CSSProperties} />;
      })}
    </div>
  );
}
