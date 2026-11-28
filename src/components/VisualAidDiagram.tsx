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

  return null;
}
