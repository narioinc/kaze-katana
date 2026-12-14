import React from 'react';

interface EqCurveSvgProps {
  /** Gain values in dB, normalized around 0 (e.g., 10 GEQ bands in [-24, 24] or 4 PEQ bands in [-20, 20]) */
  bands: { label: string; db: number }[];
  maxDb?: number;
  accent?: string;
}

export const EqCurveSvg: React.FC<EqCurveSvgProps> = ({
  bands,
  maxDb = 24,
  accent = '#e59922',
}) => {
  const w = 640;
  const h = 110;
  const padX = 24;
  const padY = 14;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const midY = padY + innerH / 2;

  const pts = bands.map((b, i) => {
    const x = padX + (bands.length > 1 ? (i / (bands.length - 1)) * innerW : innerW / 2);
    const clamped = Math.max(-maxDb, Math.min(maxDb, b.db));
    const y = midY - (clamped / maxDb) * (innerH / 2);
    return { x, y, ...b };
  });

  // Smooth quadratic spline path
  let pathD = '';
  if (pts.length > 0) {
    pathD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const cx = ((prev.x + cur.x) / 2).toFixed(1);
      pathD += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)}, ${cx} ${((prev.y + cur.y) / 2).toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    pathD += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  }

  const areaD =
    pts.length > 0
      ? `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${midY} L ${pts[0].x.toFixed(1)} ${midY} Z`
      : '';

  return (
    <div className="eq-curve-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="eq-curve-svg" preserveAspectRatio="none">
        {/* Horizontal dB grid lines */}
        <line x1={padX} y1={padY} x2={w - padX} y2={padY} stroke="#232832" strokeWidth="1" />
        <line x1={padX} y1={midY} x2={w - padX} y2={midY} stroke="#384152" strokeWidth="1" strokeDasharray="4 4" />
        <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="#232832" strokeWidth="1" />

        {/* Vertical band guides */}
        {pts.map((p) => (
          <line key={p.label} x1={p.x} y1={padY} x2={p.x} y2={h - padY} stroke="#1b2029" strokeWidth="1" />
        ))}

        {/* Shaded fill under curve */}
        {areaD && <path d={areaD} fill={accent} fillOpacity="0.14" />}

        {/* Response curve */}
        {pathD && <path d={pathD} fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />}

        {/* Band nodes */}
        {pts.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="3.6" fill="#0d1015" stroke={accent} strokeWidth="2" />
            <text x={p.x} y={h - 2} textAnchor="middle" fill="#7c8596" fontSize="9" fontFamily="monospace">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};
