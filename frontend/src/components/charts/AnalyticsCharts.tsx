/**
 * Shared chart components for Module 5 visualisations.
 * 
 * Pure CSS/SVG implementations — no extra library needed.
 * Components: BarChart, HorizontalBar, PieDonut, HeatmapGrid, BoxSummary, GaugeArc
 */

import React from 'react';
import { motion } from 'framer-motion';

// ── Colour helpers ────────────────────────────────────────────────────────────

const PALETTE = [
  '#8b5cf6', '#6366f1', '#3b82f6', '#06b6d4', '#10b981',
  '#f59e0b', '#ef4444', '#ec4899', '#a3e635', '#fb923c',
];

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

function healthColor(score: number): string {
  if (score >= 90) return '#10b981';   // green
  if (score >= 75) return '#3b82f6';   // blue
  if (score >= 60) return '#f59e0b';   // amber
  return '#ef4444';                    // red
}

// ── Gauge Arc ─────────────────────────────────────────────────────────────────

interface GaugeProps {
  value: number;   // 0-100
  label?: string;
  grade?: string;
  size?: number;
}

export function GaugeArc({ value, label = 'Health Score', grade, size = 180 }: GaugeProps) {
  const r = size / 2 - 20;
  const cx = size / 2, cy = size / 2;
  const angle = (value / 100) * Math.PI;
  const x = cx + r * Math.cos(Math.PI - angle);
  const y = cy - r * Math.sin(angle);
  const arcPath = `M ${cx - r} ${cy} A ${r} ${r} 0 ${value > 50 ? 1 : 0} 1 ${x} ${y}`;
  const color = healthColor(value);

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size / 2 + 20} style={{ overflow: 'visible' }}>
        {/* Track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke="#1e293b" strokeWidth={14} strokeLinecap="round"
        />
        {/* Value arc */}
        <motion.path
          initial={{ pathLength: 0 }}
          animate={{ pathLength: value / 100 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke={color} strokeWidth={14} strokeLinecap="round"
          style={{ pathLength: value / 100 }}
        />
        {/* Center text */}
        <text x={cx} y={cy - 8} textAnchor="middle" fill={color} fontSize={28} fontWeight="bold" fontFamily="system-ui">
          {value}
        </text>
        <text x={cx} y={cy + 10} textAnchor="middle" fill="#64748b" fontSize={11} fontFamily="system-ui">
          {label}
        </text>
        {grade && (
          <text x={cx} y={cy + 26} textAnchor="middle" fill={color} fontSize={14} fontWeight="bold" fontFamily="system-ui">
            Grade {grade}
          </text>
        )}
      </svg>
    </div>
  );
}

// ── Horizontal Bar (feature importance, missing values) ───────────────────────

interface HBarProps {
  items: { label: string; value: number; max?: number; color?: string }[];
  unit?: string;
  animate?: boolean;
}

export function HorizontalBar({ items, unit = '%', animate = true }: HBarProps) {
  const maxVal = Math.max(...items.map(i => i.value), 1);
  return (
    <div className="space-y-2.5">
      {items.map((item, i) => (
        <div key={item.label} className="flex items-center gap-3">
          <span className="text-xs text-slate-400 w-36 truncate flex-shrink-0" title={item.label}>
            {item.label}
          </span>
          <div className="flex-1 h-2 bg-slate-800/60 rounded-full overflow-hidden">
            <motion.div
              initial={animate ? { width: 0 } : undefined}
              animate={{ width: `${(item.value / maxVal) * 100}%` }}
              transition={{ duration: 0.7, delay: i * 0.05 }}
              className="h-full rounded-full"
              style={{ backgroundColor: item.color || PALETTE[i % PALETTE.length] }}
            />
          </div>
          <span className="text-xs font-mono text-slate-400 w-16 text-right flex-shrink-0">
            {item.value.toFixed(item.value < 1 ? 3 : 1)}{unit}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Vertical Bar Chart ────────────────────────────────────────────────────────

interface VBarProps {
  labels: string[];
  values: number[];
  color?: string;
  height?: number;
}

export function VerticalBar({ labels, values, color = '#8b5cf6', height = 180 }: VBarProps) {
  const maxVal = Math.max(...values, 1);
  const barW = Math.max(20, Math.min(40, (300 - labels.length * 4) / labels.length));

  return (
    <div className="overflow-x-auto">
      <svg width={Math.max(300, labels.length * (barW + 8))} height={height + 40} style={{ overflow: 'visible' }}>
        {values.map((val, i) => {
          const barH = (val / maxVal) * height;
          const x = i * (barW + 8) + 4;
          const y = height - barH;
          return (
            <g key={i}>
              <rect x={x} y={height} width={barW} height={0} rx={3} fill={color} opacity={0.15} />
              <motion.rect
                x={x} y={y} width={barW} rx={3}
                initial={{ height: 0, y: height }}
                animate={{ height: barH, y }}
                transition={{ duration: 0.6, delay: i * 0.04 }}
                fill={color} opacity={0.85}
              />
              <text x={x + barW / 2} y={height + 16} textAnchor="middle"
                fill="#64748b" fontSize={9} fontFamily="system-ui">
                {labels[i]?.slice(0, 8)}
              </text>
              <text x={x + barW / 2} y={y - 4} textAnchor="middle"
                fill="#94a3b8" fontSize={9} fontFamily="system-ui">
                {val > 999 ? `${(val / 1000).toFixed(0)}k` : val.toFixed(val < 10 ? 1 : 0)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── Pie / Donut ───────────────────────────────────────────────────────────────

interface DonutProps {
  segments: { label: string; value: number }[];
  size?: number;
}

export function DonutChart({ segments, size = 160 }: DonutProps) {
  const total = segments.reduce((s, sg) => s + sg.value, 0);
  const r = size / 2 - 20;
  const cx = size / 2, cy = size / 2;

  let cumulativeAngle = -Math.PI / 2;
  const paths: { d: string; color: string; label: string; pct: number }[] = [];

  segments.forEach((seg, i) => {
    const pct = seg.value / total;
    const angle = pct * 2 * Math.PI;
    const x1 = cx + r * Math.cos(cumulativeAngle);
    const y1 = cy + r * Math.sin(cumulativeAngle);
    const x2 = cx + r * Math.cos(cumulativeAngle + angle);
    const y2 = cy + r * Math.sin(cumulativeAngle + angle);
    const largeArc = angle > Math.PI ? 1 : 0;

    paths.push({
      d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`,
      color: PALETTE[i % PALETTE.length],
      label: seg.label,
      pct: Math.round(pct * 100),
    });
    cumulativeAngle += angle;
  });

  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size}>
        {paths.map((p, i) => (
          <motion.path
            key={i}
            d={p.d}
            fill={p.color}
            opacity={0.85}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.85 }}
            transition={{ delay: i * 0.1 }}
          />
        ))}
        {/* Donut hole */}
        <circle cx={cx} cy={cy} r={r * 0.55} fill="#0f172a" />
        <text x={cx} y={cy + 4} textAnchor="middle" fill="#94a3b8" fontSize={11} fontFamily="system-ui">
          {total}
        </text>
      </svg>
      <div className="space-y-1.5">
        {paths.map((p, i) => (
          <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
            <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: p.color }} />
            {p.label} — {p.pct}%
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Correlation Heatmap (CSS grid) ────────────────────────────────────────────

interface HeatmapProps {
  columns: string[];
  matrix: number[][];
}

export function CorrelationHeatmap({ columns, matrix }: HeatmapProps) {
  if (!columns.length || !matrix.length) return null;

  function cellColor(v: number): string {
    const abs = Math.abs(v);
    if (abs < 0.2) return '#1e293b';
    if (v > 0) {
      const t = (abs - 0.2) / 0.8;
      const r = Math.round(lerp(139, 16, t));
      const g = Math.round(lerp(92, 185, t));
      const b = Math.round(lerp(246, 129, t));
      return `rgb(${r},${g},${b})`;
    } else {
      const t = (abs - 0.2) / 0.8;
      const r = Math.round(lerp(239, 220, t));
      const g = Math.round(lerp(68, 38, t));
      const b = Math.round(lerp(68, 38, t));
      return `rgb(${r},${g},${b})`;
    }
  }

  const n = columns.length;
  const cellSize = Math.min(36, Math.floor(560 / n));

  return (
    <div className="overflow-x-auto">
      <div style={{ display: 'inline-block' }}>
        {/* Column labels */}
        <div style={{ display: 'flex', paddingLeft: 80 }}>
          {columns.map((col, j) => (
            <div key={j} style={{ width: cellSize, fontSize: 8, color: '#64748b', textAlign: 'center',
                                  transform: 'rotate(-45deg)', transformOrigin: 'bottom left', whiteSpace: 'nowrap',
                                  height: 60, paddingTop: 4 }}>
              {col.slice(0, 10)}
            </div>
          ))}
        </div>
        {/* Rows */}
        {matrix.map((row, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: 80, fontSize: 9, color: '#64748b', textAlign: 'right', paddingRight: 6, flexShrink: 0 }}>
              {columns[i]?.slice(0, 12)}
            </div>
            {row.map((val, j) => (
              <motion.div
                key={j}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: (i + j) * 0.01 }}
                title={`${columns[i]} × ${columns[j]}: ${val.toFixed(2)}`}
                style={{
                  width: cellSize, height: cellSize,
                  backgroundColor: cellColor(val),
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: cellSize > 28 ? 8 : 0,
                  color: Math.abs(val) > 0.5 ? '#fff' : '#64748b',
                  border: '1px solid #0f172a',
                }}
              >
                {cellSize > 28 && Math.abs(val).toFixed(1)}
              </motion.div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Severity Badge ─────────────────────────────────────────────────────────────

interface SeverityProps { severity: string }
export function SeverityBadge({ severity }: SeverityProps) {
  const MAP: Record<string, string> = {
    none:     'bg-slate-800 text-slate-500',
    low:      'bg-green-500/15 text-green-400',
    medium:   'bg-amber-500/15 text-amber-400',
    high:     'bg-orange-500/15 text-orange-400',
    critical: 'bg-red-500/15 text-red-400',
  };
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${MAP[severity] || MAP.low}`}>
      {severity}
    </span>
  );
}

// ── Model Rank Badge ───────────────────────────────────────────────────────────

interface RankBadgeProps { rank: number }
export function RankBadge({ rank }: RankBadgeProps) {
  const MAP = ['🥇', '🥈', '🥉', '4️⃣'];
  return <span className="text-base">{MAP[rank - 1] || `#${rank}`}</span>;
}
