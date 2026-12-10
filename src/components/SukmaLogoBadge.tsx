interface SukmaLogoBadgeProps {
  size?: number;
  className?: string;
  showText?: boolean;
}

const HEX_CELLS: {
  letter: string;
  cx: number;
  cy: number;
  light: string;
  dark: string;
}[] = [
  { letter: 'S', cx: 35.6, cy: 28, light: '#D8292F', dark: '#A81E23' },
  { letter: 'U', cx: 78, cy: 28, light: '#179CE2', dark: '#0D7AB8' },
  { letter: 'K', cx: 120.4, cy: 28, light: '#4CAF50', dark: '#328537' },
  { letter: 'M', cx: 56.8, cy: 65, light: '#F7A81B', dark: '#CF850B' },
  { letter: 'A', cx: 99.2, cy: 65, light: '#154BB8', dark: '#0E358A' },
];

function getPointyHexHalves(cx: number, cy: number, r: number) {
  const dx = (Math.sqrt(3) / 2) * r;
  const dy = r / 2;
  const top = `${cx},${cy - r}`;
  const topLeft = `${cx - dx},${cy - dy}`;
  const bottomLeft = `${cx - dx},${cy + dy}`;
  const bottom = `${cx},${cy + r}`;
  const bottomRight = `${cx + dx},${cy + dy}`;
  const topRight = `${cx + dx},${cy - dy}`;
  return {
    left: `${top} ${topLeft} ${bottomLeft} ${bottom}`,
    right: `${top} ${topRight} ${bottomRight} ${bottom}`,
  };
}

/**
 * Official 5-Hexagon SUKMA Malang Logo (S-U-K / M-A):
 * Sekolah Unggulan Kebonsari Malang · Sekolah Para Juara.
 */
export function SukmaLogoBadge({
  size = 44,
  className = '',
  showText = false,
}: SukmaLogoBadgeProps) {
  const viewH = showText ? 122 : 92;
  const aspectH = Math.round((size * viewH) / 156);

  return (
    <svg
      width={size}
      height={aspectH}
      viewBox={`0 0 156 ${viewH}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Logo Kampus Mitra PintarVerse"
    >
      {HEX_CELLS.map((cell) => {
        const { left, right } = getPointyHexHalves(cell.cx, cell.cy, 21.5);
        return (
          <g key={cell.letter}>
            <polygon points={left} fill={cell.light} />
            <polygon points={right} fill={cell.dark} />
            <text
              x={cell.cx}
              y={cell.cy + 1.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#FFFFFF"
              fontSize="24"
              fontWeight="900"
              fontFamily="'Plus Jakarta Sans', 'Fredoka', Arial, sans-serif"
            >
              {cell.letter}
            </text>
          </g>
        );
      })}

      {showText && (
        <g>
          <text
            x="78"
            y="102"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="6.7"
            fontWeight="700"
            fontFamily="'Plus Jakarta Sans', Arial, sans-serif"
            letterSpacing="0.25"
          >
            SEKOLAH UNGGULAN KEBONSARI MALANG
          </text>
          <text
            x="78"
            y="115"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="10.2"
            fontWeight="900"
            fontFamily="'Plus Jakarta Sans', Arial, sans-serif"
            letterSpacing="0.4"
          >
            SEKOLAH PARA JUARA
          </text>
        </g>
      )}
    </svg>
  );
}

/**
 * Pure Canvas2D renderer of the official 5-Hexagon SUKMA MALANG logo
 * for 3D podium plaques and exported PNG/WebM Gift Share cards.
 */
export function drawSukmaCrestOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const s = size / 156;
  ctx.save();
  ctx.translate(cx - 78 * s, cy - 46 * s);
  ctx.scale(s, s);

  const r = 21.5;
  const dx = (Math.sqrt(3) / 2) * r;
  const dy = r / 2;

  for (const cell of HEX_CELLS) {
    // Left half facet
    ctx.beginPath();
    ctx.moveTo(cell.cx, cell.cy - r);
    ctx.lineTo(cell.cx - dx, cell.cy - dy);
    ctx.lineTo(cell.cx - dx, cell.cy + dy);
    ctx.lineTo(cell.cx, cell.cy + r);
    ctx.closePath();
    ctx.fillStyle = cell.light;
    ctx.fill();

    // Right half facet
    ctx.beginPath();
    ctx.moveTo(cell.cx, cell.cy - r);
    ctx.lineTo(cell.cx + dx, cell.cy - dy);
    ctx.lineTo(cell.cx + dx, cell.cy + dy);
    ctx.lineTo(cell.cx, cell.cy + r);
    ctx.closePath();
    ctx.fillStyle = cell.dark;
    ctx.fill();

    // Bold White Letter
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 24px "Plus Jakarta Sans", "Fredoka", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cell.letter, cell.cx, cell.cy + 1);
  }

  ctx.restore();
}
