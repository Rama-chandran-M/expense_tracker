import { useId, useState } from 'react';
import type { FilterPeriod, TimelinePoint } from '../types/expense';
import { formatCurrency } from '../utils/date';

interface TimelineChartProps {
  timeline: TimelinePoint[];
  period: FilterPeriod;
  label: string;
  activeKey?: string;
  variant?: 'expense' | 'income';
}

const CHART_W = 560;
const CHART_H = 210;
const PAD_LEFT = 54;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;
const PLOT_W = CHART_W - PAD_LEFT - PAD_RIGHT;
const PLOT_H = CHART_H - PAD_TOP - PAD_BOTTOM;

function formatCompactInr(value: number): string {
  if (value === 0) return '₹0';
  if (value >= 100000) return `₹${(value / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `₹${Math.round(value)}`;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) / 2;
    d += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  return d;
}

export function TimelineChart({
  timeline,
  period,
  label,
  activeKey,
  variant = 'expense',
}: TimelineChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gradId = useId().replace(/:/g, '');

  const maxTotal = Math.max(...timeline.map((t) => t.total), 0);
  const strokeColor = variant === 'income' ? '#059669' : '#4f46e5';
  const fillTop =
    variant === 'income'
      ? 'rgba(16, 185, 129, 0.28)'
      : 'rgba(99, 102, 241, 0.26)';
  const fillBottom =
    variant === 'income'
      ? 'rgba(16, 185, 129, 0.01)'
      : 'rgba(99, 102, 241, 0.01)';

  const peakIdx = timeline.reduce(
    (best, curr, idx, arr) => (curr.total > (arr[best]?.total ?? -1) ? idx : best),
    0,
  );
  const keyMatchIdx = activeKey
    ? timeline.findIndex((t) => t.key === activeKey)
    : -1;
  const activeIdx =
    hoveredIdx !== null && timeline[hoveredIdx]
      ? hoveredIdx
      : keyMatchIdx >= 0
        ? keyMatchIdx
        : peakIdx;
  const activePoint = timeline[activeIdx] ?? null;

  const points = timeline.map((point, idx) => {
    const x =
      timeline.length <= 1
        ? PAD_LEFT + PLOT_W / 2
        : PAD_LEFT + (idx / (timeline.length - 1)) * PLOT_W;
    const y =
      maxTotal > 0
        ? PAD_TOP + PLOT_H - (point.total / maxTotal) * PLOT_H
        : PAD_TOP + PLOT_H;
    return { ...point, x, y };
  });

  const linePath = buildSmoothPath(points);
  const baseY = PAD_TOP + PLOT_H;
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${baseY} L ${points[0].x} ${baseY} Z`
      : '';

  const gridLevels = [0, 0.5, 1];
  const labelStep =
    timeline.length > 7 ? Math.ceil(timeline.length / 6) : 1;

  const kindLabel = variant === 'income' ? 'Earnings' : 'Spending';

  return (
    <section className="card chart-card">
      <div className="card-header">
        <div>
          <h2 className="card-title">{kindLabel} Trend</h2>
          <p className="card-subtitle">{label}</p>
        </div>

        {activePoint && activePoint.total > 0 && (
          <div
            className={`chart-highlight ${variant === 'income' ? 'is-income' : ''}`}
          >
            <span className="chart-highlight-label">{activePoint.label}</span>
            <strong className="chart-highlight-value">
              {formatCurrency(activePoint.total)}
            </strong>
            <span className="chart-highlight-count">
              {activePoint.count} {activePoint.count === 1 ? 'entry' : 'entries'}
            </span>
          </div>
        )}
      </div>

      {maxTotal === 0 || timeline.length === 0 ? (
        <div className="empty-chart">
          No {variant === 'income' ? 'income' : 'expenses'} in{' '}
          {period === 'all' ? 'this view' : `this ${period}`}.
        </div>
      ) : (
        <div className="line-chart-wrap">
          <svg
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            className="line-chart-svg"
            role="img"
            aria-label={`${period} ${variant} line chart`}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={fillTop} />
                <stop offset="100%" stopColor={fillBottom} />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines + Y-axis labels */}
            {gridLevels.map((lvl) => {
              const y = PAD_TOP + PLOT_H - lvl * PLOT_H;
              return (
                <g key={lvl}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={CHART_W - PAD_RIGHT}
                    y2={y}
                    stroke={lvl === 0 ? 'var(--border-strong)' : 'var(--border)'}
                    strokeDasharray={lvl === 0 ? undefined : '4 4'}
                    strokeWidth={1}
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="line-axis-text"
                  >
                    {formatCompactInr(maxTotal * lvl)}
                  </text>
                </g>
              );
            })}

            {/* Area fill */}
            <path d={areaPath} fill={`url(#${gradId})`} />

            {/* Line */}
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Active vertical guide */}
            {points[activeIdx] && (
              <line
                x1={points[activeIdx].x}
                y1={PAD_TOP}
                x2={points[activeIdx].x}
                y2={baseY}
                stroke={strokeColor}
                strokeOpacity={0.28}
                strokeDasharray="3 3"
                strokeWidth={1.25}
              />
            )}

            {/* Data dots + X labels + hover targets */}
            {points.map((pt, idx) => {
              const isSelected = idx === activeIdx;
              const showXLabel =
                idx === 0 ||
                idx === points.length - 1 ||
                idx % labelStep === 0;
              const hitW =
                points.length > 1 ? PLOT_W / (points.length - 1) : PLOT_W;

              return (
                <g key={pt.key}>
                  {(isSelected || pt.total > 0) && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 5.5 : 3}
                      fill={isSelected ? strokeColor : 'var(--surface)'}
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 2.5 : 2}
                    />
                  )}
                  {isSelected && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={10}
                      fill={strokeColor}
                      fillOpacity={0.14}
                    />
                  )}
                  {showXLabel && (
                    <text
                      x={pt.x}
                      y={CHART_H - 7}
                      textAnchor="middle"
                      className={`line-axis-text ${isSelected ? 'is-active' : ''}`}
                    >
                      {pt.label}
                    </text>
                  )}
                  <rect
                    x={pt.x - hitW / 2}
                    y={PAD_TOP}
                    width={hitW}
                    height={PLOT_H}
                    fill="transparent"
                    className="line-hit-area"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onClick={() => setHoveredIdx(idx)}
                  >
                    <title>
                      {`${pt.label}: ${formatCurrency(pt.total)} (${pt.count} ${pt.count === 1 ? 'entry' : 'entries'})`}
                    </title>
                  </rect>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}
