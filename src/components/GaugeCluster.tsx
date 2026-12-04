import React from 'react';
import { RDX_J35Z2_MAX_RPM } from '../utils/telemetry';

interface DialProps {
  value: number | null;
  max: number;
  redlineStart?: number;
  label: string;
  unit: string;
  sublabel?: string;
  majorStep: number;
  scaleDivisor?: number;
  highlightActive?: boolean;
  shiftAlert?: boolean;
  highlightLabel?: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

const InstrumentDial: React.FC<DialProps> = ({
  value,
  max,
  redlineStart,
  label,
  unit,
  sublabel,
  majorStep,
  scaleDivisor = 1,
  highlightActive = false,
  shiftAlert = false,
  highlightLabel,
}) => {
  const startAngle = -132;
  const endAngle = 132;
  const sweep = endAngle - startAngle;
  const numericVal = value ?? 0;
  const clamped = Math.max(0, Math.min(max, numericVal));
  const valueAngle = startAngle + (clamped / max) * sweep;
  const redlineAngle = redlineStart ? startAngle + (redlineStart / max) * sweep : null;

  const ticks: { angle: number; major: boolean; tickLabel?: string; isRed: boolean }[] = [];
  const totalSubSteps = (max / majorStep) * 2;
  for (let i = 0; i <= totalSubSteps; i++) {
    const stepVal = (i * majorStep) / 2;
    const angle = startAngle + (stepVal / max) * sweep;
    const isMajor = i % 2 === 0;
    const isRed = redlineStart !== undefined && stepVal >= redlineStart;
    ticks.push({
      angle,
      major: isMajor,
      tickLabel: isMajor ? String(stepVal / scaleDivisor) : undefined,
      isRed,
    });
  }

  const cx = 140;
  const cy = 140;
  const rOuter = 116;

  return (
    <div className="flex flex-col items-center justify-center w-full">
      <svg
        viewBox="0 0 280 250"
        className="w-full max-w-[280px] h-auto select-none"
        role="img"
        aria-label={`${label}: ${value === null ? 'No sensor data' : `${value} ${unit}`}`}
      >
        <circle
          cx={cx}
          cy={cy}
          r={126}
          fill="#0C1018"
          stroke={shiftAlert ? '#EF4444' : '#1E2736'}
          strokeWidth={shiftAlert ? '3' : '2'}
        />
        <circle cx={cx} cy={cy} r={120} fill="none" stroke="#151C28" strokeWidth="1" />

        <path
          d={describeArc(cx, cy, rOuter - 8, startAngle, endAngle)}
          fill="none"
          stroke="#192130"
          strokeWidth="10"
          strokeLinecap="butt"
        />

        {redlineAngle !== null && (
          <path
            d={describeArc(cx, cy, rOuter - 8, redlineAngle, endAngle)}
            fill="none"
            stroke="#C8102E"
            strokeOpacity="0.45"
            strokeWidth="10"
            strokeLinecap="butt"
          />
        )}

        {value !== null && clamped > 0 && (
          <path
            d={describeArc(cx, cy, rOuter - 8, startAngle, valueAngle)}
            fill="none"
            stroke={
              shiftAlert || (redlineStart && clamped >= redlineStart)
                ? '#EF4444'
                : highlightActive
                  ? '#F59E0B'
                  : '#E2E8F0'
            }
            strokeWidth="10"
            strokeLinecap="butt"
          />
        )}

        {ticks.map((t, idx) => {
          const p1 = polarToCartesian(cx, cy, rOuter - 16, t.angle);
          const p2 = polarToCartesian(cx, cy, t.major ? rOuter - 28 : rOuter - 22, t.angle);
          const pLabel = polarToCartesian(cx, cy, rOuter - 42, t.angle);
          return (
            <g key={idx}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={t.isRed ? '#EF4444' : t.major ? '#CBD5E1' : '#475569'}
                strokeWidth={t.major ? 2.2 : 1.2}
              />
              {t.tickLabel && (
                <text
                  x={pLabel.x}
                  y={pLabel.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={t.isRed ? '#F87171' : '#94A3B8'}
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {t.tickLabel}
                </text>
              )}
            </g>
          );
        })}

        <g
          transform={`rotate(${valueAngle} ${cx} ${cy})`}
          style={{ transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        >
          <polygon
            points={`${cx - 2.5},${cy + 16} ${cx + 2.5},${cy + 16} ${cx + 1},${cy - 92} ${cx - 1},${cy - 92}`}
            fill={value === null ? '#475569' : '#C8102E'}
          />
          <circle cx={cx} cy={cy} r={9} fill="#1E2736" stroke="#475569" strokeWidth="1.5" />
          <circle cx={cx} cy={cy} r={3.5} fill={value === null ? '#475569' : '#C8102E'} />
        </g>

        <text
          x={cx}
          y={cy + 46}
          textAnchor="middle"
          fill={value === null ? '#64748B' : '#F8FAFC'}
          fontSize="36"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {value === null ? '—' : value}
        </text>
        <text
          x={cx}
          y={cy + 66}
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="11"
          fontWeight="600"
          letterSpacing="1.6"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {unit}
        </text>

        {highlightLabel && (
          <text
            x={cx}
            y={cy + 88}
            textAnchor="middle"
            fill={shiftAlert ? '#EF4444' : highlightActive ? '#F59E0B' : '#475569'}
            fontSize="11"
            fontWeight="700"
            letterSpacing="1.4"
            fontFamily="JetBrains Mono, monospace"
          >
            {highlightLabel}
          </text>
        )}
      </svg>
      <div className="text-center mt-1.5">
        <div className="text-sm font-medium text-slate-200">{label}</div>
        {sublabel && <div className="text-xs text-slate-500 mt-0.5">{sublabel}</div>}
      </div>
    </div>
  );
};

export const TachometerDial: React.FC<{
  rpm: number | null;
  redlineRpm: number;
  vtecEngageRpm: number;
  shiftLightRpm: number;
  shiftLightEnabled: boolean;
}> = ({ rpm, redlineRpm, vtecEngageRpm, shiftLightRpm, shiftLightEnabled }) => {
  const vtecActive = rpm !== null && rpm >= vtecEngageRpm;
  const shiftAlert = shiftLightEnabled && rpm !== null && rpm >= shiftLightRpm;

  return (
    <InstrumentDial
      value={rpm}
      max={RDX_J35Z2_MAX_RPM}
      redlineStart={redlineRpm}
      label="Tachometer (×1000)"
      unit="RPM"
      sublabel={`J35Z2 3.5L V6 · ${redlineRpm.toLocaleString()} Redline`}
      majorStep={1000}
      scaleDivisor={1000}
      highlightActive={vtecActive}
      shiftAlert={shiftAlert}
      highlightLabel={
        shiftAlert ? 'SHIFT NOW' : vtecActive ? 'i-VTEC ENGAGED' : rpm === null ? 'OBD-II STANDBY' : 'i-VTEC READY'
      }
    />
  );
};

export const SpeedometerDial: React.FC<{
  speed: number | null;
  unitLabel: 'MPH' | 'KM/H';
  sourceLabel: string;
}> = ({ speed, unitLabel, sourceLabel }) => (
  <InstrumentDial
    value={speed}
    max={unitLabel === 'KM/H' ? 240 : 160}
    label="Speedometer"
    unit={unitLabel}
    sublabel={sourceLabel}
    majorStep={unitLabel === 'KM/H' ? 30 : 20}
    scaleDivisor={1}
  />
);
