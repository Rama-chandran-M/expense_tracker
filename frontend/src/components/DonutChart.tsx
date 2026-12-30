import { useState } from 'react';
import { formatCurrency } from '../utils/date';

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
  percentage: number;
}

interface DonutChartProps {
  title: string;
  subtitle?: string;
  slices: DonutSlice[];
  emptyMessage: string;
  centerLabel?: string;
}

const RADIUS = 62;
const STROKE = 18;
const SIZE = 168;
const CENTER = SIZE / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function DonutChart({
  title,
  subtitle,
  slices,
  emptyMessage,
  centerLabel = 'Total',
}: DonutChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const activeSlice = slices.find((s) => s.id === activeId) ?? null;

  let cumulativeOffset = 0;

  return (
    <section className="card chart-card">
      <div className="card-header">
        <div>
          <h3 className="card-title">{title}</h3>
          {subtitle && <p className="card-subtitle">{subtitle}</p>}
        </div>
      </div>

      {total <= 0 || slices.length === 0 ? (
        <div className="empty-chart">{emptyMessage}</div>
      ) : (
        <div className="donut-layout">
          <div className="donut-svg-wrap">
            <svg
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="donut-svg"
              role="img"
              aria-label={title}
            >
              <circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke="var(--chart-track)"
                strokeWidth={STROKE}
              />
              {slices.map((slice) => {
                const fraction = slice.value / total;
                const dash = Math.max(fraction * CIRCUMFERENCE, 0);
                const offset = -cumulativeOffset;
                cumulativeOffset += dash;
                const isActive = activeId === slice.id;
                const isDimmed = activeId !== null && !isActive;

                return (
                  <circle
                    key={slice.id}
                    cx={CENTER}
                    cy={CENTER}
                    r={RADIUS}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isActive ? STROKE + 4 : STROKE}
                    strokeDasharray={`${dash} ${CIRCUMFERENCE}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                    opacity={isDimmed ? 0.35 : 1}
                    className="donut-segment"
                    onMouseEnter={() => setActiveId(slice.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onClick={() =>
                      setActiveId((prev) => (prev === slice.id ? null : slice.id))
                    }
                  />
                );
              })}
            </svg>

            <div className="donut-center">
              <span>{activeSlice ? activeSlice.label : centerLabel}</span>
              <strong>
                {formatCurrency(activeSlice ? activeSlice.value : total)}
              </strong>
              {activeSlice && (
                <small>{activeSlice.percentage.toFixed(1)}%</small>
              )}
            </div>
          </div>

          <ul className="donut-legend">
            {slices.slice(0, 8).map((slice) => {
              const isActive = activeId === slice.id;
              return (
                <li
                  key={slice.id}
                  className={`donut-legend-item ${isActive ? 'is-active' : ''}`}
                  onMouseEnter={() => setActiveId(slice.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() =>
                    setActiveId((prev) => (prev === slice.id ? null : slice.id))
                  }
                >
                  <span
                    className="donut-legend-dot"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="donut-legend-label">{slice.label}</span>
                  <span className="donut-legend-value">
                    {slice.percentage.toFixed(0)}%
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
