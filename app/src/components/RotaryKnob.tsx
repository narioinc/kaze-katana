import React, { useCallback, useRef } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  unit?: string;
  size?: 'sm' | 'md' | 'lg';
  accent?: string;
  bipolar?: boolean;
  onChange: (val: number) => void;
}

const SIZE_PX = { sm: 50, md: 60, lg: 70 };
const START_ANGLE = -135;
const SWEEP_ANGLE = 270;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  if (Math.abs(endAngle - startAngle) < 0.5) return '';
  const a1 = Math.min(startAngle, endAngle);
  const a2 = Math.max(startAngle, endAngle);
  const start = polarToCartesian(cx, cy, r, a1);
  const end = polarToCartesian(cx, cy, r, a2);
  const largeArc = a2 - a1 > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  unit = '',
  size = 'md',
  accent = '#e59922',
  bipolar = false,
  onChange,
}) => {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
  const px = SIZE_PX[size];
  const clamped = Math.max(min, Math.min(max, value));
  const norm = max > min ? (clamped - min) / (max - min) : 0;
  const angle = START_ANGLE + norm * SWEEP_ANGLE;

  const zeroNorm = bipolar && min < 0 && max > 0 ? (0 - min) / (max - min) : 0;
  const zeroAngle = START_ANGLE + zeroNorm * SWEEP_ANGLE;

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { startY: e.clientY, startVal: clamped };
    },
    [clamped]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return;
      const dy = dragRef.current.startY - e.clientY;
      const sensitivity = e.shiftKey ? 450 : 150;
      const delta = (dy / sensitivity) * (max - min);
      const next = Math.round(Math.max(min, Math.min(max, dragRef.current.startVal + delta)));
      if (next !== clamped) {
        onChange(next);
      }
    },
    [clamped, max, min, onChange]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragRef.current = null;
    }
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const step = Math.max(1, Math.round((max - min) / (e.shiftKey ? 100 : 40)));
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = Math.max(min, Math.min(max, clamped + dir * step));
      if (next !== clamped) onChange(next);
    },
    [clamped, max, min, onChange]
  );

  const handleDoubleClick = useCallback(() => {
    const def = defaultValue ?? (bipolar ? 0 : Math.round((min + max) / 2));
    onChange(def);
  }, [bipolar, defaultValue, max, min, onChange]);

  const cx = 36;
  const cy = 36;
  const trackR = 30;
  const capR = 21;

  const formattedVal =
    bipolar && clamped > 0 ? `+${clamped}${unit}` : `${clamped}${unit}`;

  return (
    <div className="knob-unit" title={`${label}: ${formattedVal} (drag, scroll, double-click to reset)`}>
      <div
        className="knob-dial"
        style={{ width: px, height: px }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      >
        <svg viewBox="0 0 72 72" width={px} height={px}>
          {/* Recessed background arc */}
          <path
            d={describeArc(cx, cy, trackR, START_ANGLE, START_ANGLE + SWEEP_ANGLE)}
            fill="none"
            stroke="#2a2e35"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Active value arc */}
          <path
            d={describeArc(cx, cy, trackR, bipolar ? zeroAngle : START_ANGLE, angle)}
            fill="none"
            stroke={accent}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Outer machined skirt */}
          <circle cx={cx} cy={cy} r={capR + 3} fill="#0e1012" stroke="#30353d" strokeWidth="1" />
          {/* Knurled aluminum cap */}
          <circle cx={cx} cy={cy} r={capR} fill="url(#knobGrad)" stroke="#3e444f" strokeWidth="1" />
          {/* Pointer notch */}
          <g transform={`rotate(${angle} ${cx} ${cy})`}>
            <line
              x1={cx}
              y1={cy - 6}
              x2={cx}
              y2={cy - capR + 2}
              stroke="#f3f4f6"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
          <defs>
            <radialGradient id="knobGrad" cx="38%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#3b4048" />
              <stop offset="65%" stopColor="#202328" />
              <stop offset="100%" stopColor="#141619" />
            </radialGradient>
          </defs>
        </svg>
      </div>
      <div className="knob-label">{label}</div>
      <div className="knob-value">{formattedVal}</div>
    </div>
  );
};
