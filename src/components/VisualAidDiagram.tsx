import type { VisualAidType } from '../types/quiz';

interface VisualAidDiagramProps {
  type?: VisualAidType;
}

export function VisualAidDiagram({ type }: VisualAidDiagramProps) {
  if (!type || type === 'none') return null;

  if (type === 'ruler_2_11' || type === 'ruler_3_15') {
    const start = type === 'ruler_2_11' ? 2 : 3;
    const end = type === 'ruler_2_11' ? 11 : 15;
    const maxTick = type === 'ruler_2_11' ? 13 : 16;
    const label = type === 'ruler_2_11' ? 'Pensil' : 'Buku';
    const xForTick = (t: number) => 24 + (t / maxTick) * 412;

    return (
      <div className="my-3 rounded-xl border border-slate-200 bg-sky-50/60 p-3">
        <svg viewBox="0 0 460 110" className="w-full max-w-lg mx-auto h-auto" role="img" aria-label={`Ilustrasi ${label} di atas penggaris`}>
          {/* Object (Pencil or Book) */}
          {type === 'ruler_2_11' ? (
            <g>
              <rect
                x={xForTick(start)}
                y={16}
                width={xForTick(end) - xForTick(start) - 18}
                height={18}
                rx={3}
                fill="#F59E0B"
                stroke="#B45309"
                strokeWidth="2"
              />
              <polygon
                points={`${xForTick(end) - 18},16 ${xForTick(end)},25 ${xForTick(end) - 18},34`}
                fill="#FDE68A"
                stroke="#B45309"
                strokeWidth="2"
              />
              <polygon
                points={`${xForTick(end) - 6},22 ${xForTick(end)},25 ${xForTick(end) - 6},28`}
                fill="#1E293B"
              />
            </g>
          ) : (
            <rect
              x={xForTick(start)}
              y={12}
              width={xForTick(end) - xForTick(start)}
              height={24}
              rx={4}
              fill="#38BDF8"
              stroke="#0369A1"
              strokeWidth="2"
            />
          )}

          {/* Dashed alignment guides */}
          <line x1={xForTick(start)} y1={35} x2={xForTick(start)} y2={54} stroke="#0284C7" strokeWidth="1.5" strokeDasharray="3 3" />
          <line x1={xForTick(end)} y1={35} x2={xForTick(end)} y2={54} stroke="#0284C7" strokeWidth="1.5" strokeDasharray="3 3" />

          {/* Ruler body */}
          <rect x="14" y="54" width="432" height="40" rx="5" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          {Array.from({ length: maxTick + 1 }).map((_, tick) => {
            const x = xForTick(tick);
            const isHighlighted = tick === start || tick === end;
            return (
              <g key={tick}>
                <line
                  x1={x}
                  y1={54}
                  x2={x}
                  y2={isHighlighted ? 74 : 68}
                  stroke={isHighlighted ? '#DC2626' : '#78350F'}
                  strokeWidth={isHighlighted ? 2.5 : 1.5}
                />
                <text
                  x={x}
                  y={87}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isHighlighted ? '700' : '500'}
                  fill={isHighlighted ? '#DC2626' : '#78350F'}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  if (type === 'fraction_3_8' || type === 'fraction_4_10') {
    const total = type === 'fraction_3_8' ? 8 : 10;
    const shaded = type === 'fraction_3_8' ? 3 : 4;
    return (
      <div className="my-3 rounded-xl border border-slate-200 bg-sky-50/60 p-3">
        <svg viewBox="0 0 420 56" className="w-full max-w-md mx-auto h-auto" role="img" aria-label={`Pita pecahan ${shaded} dari ${total} bagian diarsir`}>
          {Array.from({ length: total }).map((_, idx) => {
            const w = 380 / total;
            const x = 20 + idx * w;
            const isShaded = idx < shaded;
            return (
              <rect
                key={idx}
                x={x}
                y={10}
                width={w}
                height={36}
                fill={isShaded ? '#0284C7' : '#FFFFFF'}
                stroke="#0F172A"
                strokeWidth="2"
              />
            );
          })}
        </svg>
      </div>
    );
  }

  if (type === 'l_shape_8x4_4x4') {
    return (
      <div className="my-3 rounded-xl border border-slate-200 bg-sky-50/60 p-3">
        <svg viewBox="0 0 340 160" className="w-full max-w-xs mx-auto h-auto" role="img" aria-label="Bangun gabungan 8x4 cm dan 4x4 cm">
          <rect x="40" y="25" width="160" height="80" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2.5" />
          <rect x="200" y="25" width="80" height="80" fill="#FDE68A" stroke="#D97706" strokeWidth="2.5" />
          <text x="120" y="70" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0369A1">8 cm × 4 cm</text>
          <text x="240" y="70" textAnchor="middle" fontSize="13" fontWeight="700" fill="#B45309">4 × 4</text>
          <text x="120" y="125" textAnchor="middle" fontSize="12" fill="#334155">8 cm</text>
          <text x="240" y="125" textAnchor="middle" fontSize="12" fill="#334155">4 cm</text>
          <text x="20" y="70" textAnchor="middle" fontSize="12" fill="#334155">4 cm</text>
        </svg>
      </div>
    );
  }

  if (type === 'compass_rose') {
    return (
      <div className="my-3 rounded-xl border border-slate-200 bg-amber-50/60 p-3">
        <svg viewBox="0 0 220 150" className="w-48 mx-auto h-auto" role="img" aria-label="Kompas arah mata angin">
          <circle cx="110" cy="75" r="46" fill="#FFFFFF" stroke="#D97706" strokeWidth="2.5" />
          <polygon points="110,33 119,70 110,64 101,70" fill="#DC2626" />
          <polygon points="110,117 119,80 110,86 101,80" fill="#64748B" />
          <polygon points="152,75 115,66 121,75 115,84" fill="#0284C7" />
          <polygon points="68,75 105,66 99,75 105,84" fill="#64748B" />
          <text x="110" y="20" textAnchor="middle" fontSize="12" fontWeight="700" fill="#DC2626">UTARA</text>
          <text x="110" y="140" textAnchor="middle" fontSize="12" fontWeight="700" fill="#334155">SELATAN</text>
          <text x="184" y="79" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0284C7">TIMUR</text>
          <text x="34" y="79" textAnchor="middle" fontSize="12" fontWeight="700" fill="#334155">BARAT</text>
        </svg>
      </div>
    );
  }

  if (type === 'kebun_pots') {
    return (
      <div className="my-3 rounded-xl border border-slate-200 bg-amber-50/60 p-3">
        <svg viewBox="0 0 360 88" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="Empat pot bunga di kebun mini sekolah">
          <line x1="16" y1="74" x2="344" y2="74" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
          {[0, 1, 2, 3].map((idx) => {
            const cx = 60 + idx * 80;
            const flowerColors = ['#F43F5E', '#F59E0B', '#EC4899', '#8B5CF6'];
            return (
              <g key={idx}>
                <line x1={cx} y1={32} x2={cx} y2={50} stroke="#16A34A" strokeWidth="3" />
                <circle cx={cx} cy={24} r={10} fill={flowerColors[idx]} />
                <circle cx={cx} cy={24} r={4} fill="#FEF08A" />
                <polygon points={`${cx - 14},50 ${cx + 14},50 ${cx + 10},72 ${cx - 10},72`} fill="#EA580C" stroke="#9A3412" strokeWidth="1.5" />
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  if (type === 'plant_parts') {
    return (
      <div className="my-3 rounded-xl border border-slate-200 bg-emerald-50/60 p-3">
        <svg viewBox="0 0 280 130" className="w-60 mx-auto h-auto" role="img" aria-label="Bagian-bagian tumbuhan">
          <rect x="20" y="90" width="240" height="28" rx="4" fill="#D6D3D1" />
          {/* Roots */}
          <path d="M140 90 Q130 105 112 114 M140 90 Q142 108 140 116 M140 90 Q152 106 168 113" stroke="#78350F" strokeWidth="3" fill="none" strokeLinecap="round" />
          {/* Stem */}
          <line x1="140" y1="30" x2="140" y2="90" stroke="#15803D" strokeWidth="5" strokeLinecap="round" />
          {/* Leaves */}
          <ellipse cx="115" cy="58" rx="18" ry="8" transform="rotate(-20 115 58)" fill="#22C55E" />
          <ellipse cx="165" cy="52" rx="18" ry="8" transform="rotate(20 165 52)" fill="#22C55E" />
          {/* Flower */}
          <circle cx="140" cy="24" r="12" fill="#F43F5E" />
          <circle cx="140" cy="24" r="5" fill="#FACC15" />
          <text x="196" y="28" fontSize="11" fontWeight="600" fill="#1E293B">Bunga</text>
          <text x="196" y="56" fontSize="11" fontWeight="600" fill="#1E293B">Daun</text>
          <text x="196" y="80" fontSize="11" fontWeight="600" fill="#1E293B">Batang</text>
          <text x="196" y="108" fontSize="11" fontWeight="600" fill="#78350F">? (Di dalam tanah)</text>
        </svg>
      </div>
    );
  }

  if (type === 'smp_leaf') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 420 185" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Penampang melintang jaringan daun">
          {/* 1: Epidermis atas */}
          <rect x="28" y="14" width="250" height="22" rx="4" fill="#BBF7D0" stroke="#15803D" strokeWidth="2" />
          <circle cx="44" cy="25" r="9" fill="#0F172A" />
          <text x="44" y="29" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">1</text>
          {/* 2: Jaringan Palisade */}
          <g fill="#22C55E" stroke="#14532D" strokeWidth="1.5">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <rect key={i} x={34 + i * 30} y={40} width={24} height={50} rx={5} />
            ))}
          </g>
          <circle cx="44" cy="64" r="9" fill="#0F172A" />
          <text x="44" y="68" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">2</text>
          {/* 3: Berkas Pembuluh */}
          <circle cx="215" cy="112" r="22" fill="#FDE68A" stroke="#D97706" strokeWidth="2.5" />
          <circle cx="209" cy="107" r="6" fill="#EF4444" />
          <circle cx="222" cy="117" r="6" fill="#0284C7" />
          <circle cx="244" cy="112" r="9" fill="#0F172A" />
          <text x="244" y="116" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">3</text>
          {/* 4: Jaringan Spons */}
          <g fill="#86EFAC" stroke="#16A34A" strokeWidth="1.5">
            <circle cx="66" cy="116" r="14" />
            <circle cx="108" cy="112" r="15" />
            <circle cx="152" cy="122" r="13" />
            <circle cx="88" cy="142" r="12" />
            <circle cx="132" cy="145" r="11" />
          </g>
          <circle cx="44" cy="126" r="9" fill="#0F172A" />
          <text x="44" y="130" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">4</text>
          {/* Epidermis bawah + stomata */}
          <rect x="28" y="158" width="110" height="16" rx="3" fill="#BBF7D0" stroke="#15803D" strokeWidth="2" />
          <rect x="166" y="158" width="112" height="16" rx="3" fill="#BBF7D0" stroke="#15803D" strokeWidth="2" />
          {/* Legend */}
          <text x="292" y="30" fontSize="11" fontWeight="700" fill="#0F172A">1. Epidermis Atas</text>
          <text x="292" y="68" fontSize="11" fontWeight="700" fill="#15803D">2. Palisade (Tiang)</text>
          <text x="292" y="114" fontSize="11" fontWeight="700" fill="#B45309">3. Xilem &amp; Floem</text>
          <text x="292" y="146" fontSize="11" fontWeight="700" fill="#0369A1">4. Spons (Rongga)</text>
        </svg>
      </div>
    );
  }

  if (type === 'smp_skin') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 420 190" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Penampang anatomi kulit manusia">
          {/* Epidermis & Dermis & Hipodermis */}
          <rect x="20" y="28" width="240" height="24" fill="#FDBA74" stroke="#C2410C" strokeWidth="1.5" />
          <rect x="20" y="52" width="240" height="84" fill="#FED7AA" stroke="#EA580C" strokeWidth="1.5" />
          <rect x="20" y="136" width="240" height="36" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1.5" />
          {/* 1: Lemak / Hipodermis */}
          <circle cx="52" cy="154" r="9" fill="#0F172A" />
          <text x="52" y="158" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">1</text>
          {/* 2 & 3: Batang & Folikel Rambut */}
          <path d="M98 8 L108 110" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="109" cy="112" rx="10" ry="14" fill="#94A3B8" stroke="#334155" strokeWidth="1.5" />
          <circle cx="80" cy="20" r="9" fill="#0F172A" />
          <text x="80" y="24" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">2</text>
          <circle cx="84" cy="112" r="9" fill="#0F172A" />
          <text x="84" y="116" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">3</text>
          {/* 4: Pembuluh Darah */}
          <path d="M24 122 Q86 92 150 108 T254 96" fill="none" stroke="#DC2626" strokeWidth="4" />
          <path d="M24 128 Q86 100 150 114 T254 104" fill="none" stroke="#2563EB" strokeWidth="3" />
          <circle cx="152" cy="96" r="9" fill="#0F172A" />
          <text x="152" y="100" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">4</text>
          {/* 5: Kelenjar Keringat */}
          <path d="M206 28 L206 94 Q192 110 212 116 Q226 122 204 128 Q190 120 206 106" fill="none" stroke="#0284C7" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="228" cy="114" r="9" fill="#0F172A" />
          <text x="228" y="118" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">5</text>
          {/* Legend */}
          <text x="272" y="42" fontSize="11" fontWeight="700" fill="#0F172A">1. Hipodermis (Lemak)</text>
          <text x="272" y="68" fontSize="11" fontWeight="700" fill="#0F172A">2. Batang Rambut</text>
          <text x="272" y="94" fontSize="11" fontWeight="700" fill="#0F172A">3. Folikel Rambut</text>
          <text x="272" y="120" fontSize="11" fontWeight="700" fill="#DC2626">4. Pembuluh Darah</text>
          <text x="272" y="146" fontSize="11" fontWeight="700" fill="#0284C7">5. Kelenjar Keringat</text>
        </svg>
      </div>
    );
  }

  if (type === 'smp_vt_graph') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 380 185" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Grafik kecepatan v terhadap waktu t">
          <line x1="56" y1="145" x2="350" y2="145" stroke="#0F172A" strokeWidth="2.5" />
          <line x1="56" y1="22" x2="56" y2="145" stroke="#0F172A" strokeWidth="2.5" />
          {/* Shaded Area under curve: t=0..10 (v=20), t=10..15 (v=20..0) */}
          <polygon points="56,55 216,55 296,145 56,145" fill="#BAE6FD" opacity="0.7" />
          <polyline points="56,55 216,55 296,145" fill="none" stroke="#0284C7" strokeWidth="3.5" strokeLinejoin="round" />
          <line x1="216" y1="55" x2="216" y2="145" stroke="#0369A1" strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="22" y="30" fontSize="11" fontWeight="700" fill="#0F172A">v (m/s)</text>
          <text x="34" y="60" fontSize="11" fontWeight="700" fill="#0284C7" fontFamily="JetBrains Mono, monospace">20</text>
          <text x="42" y="149" fontSize="11" fontWeight="700" fill="#0F172A" fontFamily="JetBrains Mono, monospace">0</text>
          <text x="216" y="164" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A" fontFamily="JetBrains Mono, monospace">10</text>
          <text x="296" y="164" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A" fontFamily="JetBrains Mono, monospace">15</text>
          <text x="342" y="164" fontSize="11" fontWeight="700" fill="#0F172A">t (s)</text>
          <text x="136" y="106" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0369A1">GLB</text>
          <text x="248" y="118" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0369A1">GLBB</text>
        </svg>
      </div>
    );
  }

  if (type === 'smp_pascal') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 360 175" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Skema dongkrak hidrolik Hukum Pascal">
          <path d="M55 46 L55 150 L305 150 L305 46 L215 46 L215 112 L105 112 L105 46 Z" fill="#BAE6FD" stroke="#0369A1" strokeWidth="2.5" />
          <rect x="57" y="56" width="46" height="14" fill="#475569" />
          <rect x="217" y="56" width="86" height="14" fill="#475569" />
          <line x1="80" y1="20" x2="80" y2="54" stroke="#DC2626" strokeWidth="3" />
          <polygon points="80,58 74,48 86,48" fill="#DC2626" />
          <line x1="260" y1="54" x2="260" y2="20" stroke="#16A34A" strokeWidth="3" />
          <polygon points="260,16 254,26 266,26" fill="#16A34A" />
          <text x="80" y="15" textAnchor="middle" fontSize="11" fontWeight="700" fill="#DC2626" fontFamily="JetBrains Mono, monospace">F₁ = 100 N</text>
          <text x="80" y="92" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F172A" fontFamily="JetBrains Mono, monospace">d₁ = 4 cm</text>
          <text x="260" y="14" textAnchor="middle" fontSize="11" fontWeight="700" fill="#15803D" fontFamily="JetBrains Mono, monospace">F₂ = ?</text>
          <text x="260" y="92" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F172A" fontFamily="JetBrains Mono, monospace">d₂ = 20 cm</text>
        </svg>
      </div>
    );
  }

  if (type === 'smp_mirror') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 380 160" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Pembentukan bayangan cermin cekung">
          <line x1="20" y1="95" x2="340" y2="95" stroke="#475569" strokeWidth="2" />
          <path d="M300 22 Q335 95 300 150" fill="none" stroke="#0284C7" strokeWidth="4" />
          <circle cx="240" cy="95" r="4" fill="#DC2626" />
          <text x="240" y="112" textAnchor="middle" fontSize="11" fontWeight="700" fill="#DC2626" fontFamily="JetBrains Mono, monospace">F (10 cm)</text>
          <circle cx="170" cy="95" r="4" fill="#0F172A" />
          <text x="170" y="112" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A" fontFamily="JetBrains Mono, monospace">R (20 cm)</text>
          {/* Object at s = 15 cm */}
          <line x1="205" y1="95" x2="205" y2="52" stroke="#16A34A" strokeWidth="3.5" />
          <polygon points="205,46 199,56 211,56" fill="#16A34A" />
          <text x="205" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill="#15803D">Benda (15 cm)</text>
          {/* Principal Ray */}
          <line x1="205" y1="52" x2="313" y2="52" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 3" />
          <line x1="313" y1="52" x2="108" y2="145" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      </div>
    );
  }

  if (type === 'smp_circuit') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 360 175" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Rangkaian tiga resistor paralel 6 ohm dengan sumber 12 volt">
          <rect x="52" y="28" width="256" height="118" fill="none" stroke="#0F172A" strokeWidth="2.5" rx="6" />
          <line x1="52" y1="86" x2="308" y2="86" stroke="#0F172A" strokeWidth="2" />
          {/* 3 Parallel Resistors */}
          {[28, 86, 146].map((ry, i) => (
            <g key={i}>
              <rect x="148" y={ry - 10} width="64" height="20" rx="4" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2" />
              <text x="180" y={ry + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A" fontFamily="JetBrains Mono, monospace">6 Ω</text>
            </g>
          ))}
          {/* Battery */}
          <rect x="26" y="72" width="52" height="28" rx="6" fill="#0284C7" />
          <text x="52" y="90" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF" fontFamily="JetBrains Mono, monospace">12 V</text>
          <text x="322" y="90" fontSize="11" fontWeight="700" fill="#DC2626" fontFamily="JetBrains Mono, monospace">I = ?</text>
        </svg>
      </div>
    );
  }

  if (type === 'smp_incline') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 360 165" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Bidang miring dengan panjang 3 meter dan tinggi 1.5 meter">
          <polygon points="48,136 300,136 300,52" fill="#E2E8F0" stroke="#334155" strokeWidth="2.5" />
          <g transform="translate(155, 84) rotate(-18.4)">
            <rect x="-18" y="-22" width="36" height="22" rx="4" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
            <text x="0" y="-7" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F172A">50 kg</text>
          </g>
          <line x1="176" y1="74" x2="218" y2="60" stroke="#DC2626" strokeWidth="3" />
          <polygon points="222,58 212,56 216,66" fill="#DC2626" />
          <text x="185" y="48" fontSize="11" fontWeight="700" fill="#DC2626">F = ?</text>
          <text x="165" y="108" fontSize="11" fontWeight="700" fill="#0369A1" fontFamily="JetBrains Mono, monospace">s = 3 m</text>
          <text x="312" y="98" fontSize="11" fontWeight="700" fill="#0F172A" fontFamily="JetBrains Mono, monospace">h = 1,5 m</text>
        </svg>
      </div>
    );
  }

  if (type === 'smp_induction') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 360 140" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Magnet batang di dalam kumparan kawat terhubung galvanometer">
          {/* Magnet */}
          <rect x="44" y="54" width="52" height="30" fill="#64748B" stroke="#0F172A" strokeWidth="2" />
          <rect x="96" y="54" width="52" height="30" fill="#EF4444" stroke="#0F172A" strokeWidth="2" />
          <text x="70" y="73" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">S</text>
          <text x="122" y="73" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">U</text>
          {/* Coil */}
          {[0, 1, 2, 3, 4].map((i) => (
            <ellipse key={i} cx={194 + i * 16} cy={69} rx="7" ry="30" fill="none" stroke="#D97706" strokeWidth="3" />
          ))}
          <polyline points="194,99 194,122 258,122 258,99" fill="none" stroke="#0F172A" strokeWidth="2" />
          <circle cx="226" cy="122" r="14" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2" />
          <text x="226" y="126" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0284C7">G</text>
        </svg>
      </div>
    );
  }

  if (type === 'smp_parabola') {
    return (
      <div className="my-3 rounded-xl border border-cyan-200 bg-slate-50 p-3">
        <svg viewBox="0 0 360 155" className="w-full max-w-md mx-auto h-auto" role="img" aria-label="Lintasan gerak parabola bola dengan vektor vx dan vy">
          <line x1="32" y1="132" x2="332" y2="132" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M48 132 Q180 18 312 132" fill="none" stroke="#0284C7" strokeWidth="3" strokeDasharray="6 4" />
          <circle cx="116" cy="75" r="8" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
          <line x1="116" y1="75" x2="156" y2="75" stroke="#16A34A" strokeWidth="2.5" />
          <line x1="116" y1="75" x2="116" y2="45" stroke="#DC2626" strokeWidth="2.5" />
          <text x="158" y="72" fontSize="11" fontWeight="700" fill="#15803D" fontFamily="JetBrains Mono, monospace">vₓ (GLB)</text>
          <text x="120" y="42" fontSize="11" fontWeight="700" fill="#DC2626" fontFamily="JetBrains Mono, monospace">vᵧ (GLBB)</text>
        </svg>
      </div>
    );
  }

  return null;
}
