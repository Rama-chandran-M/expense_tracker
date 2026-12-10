import { useState } from 'react';
import type { ExpensePeriod, TimelinePoint } from '../types/expense';
import { formatCurrency } from '../utils/date';

interface TimelineChartProps {
  timeline: TimelinePoint[];
  period: ExpensePeriod;
  label: string;
}

export function TimelineChart({ timeline, period, label }: TimelineChartProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const maxTotal = Math.max(...timeline.map((t) => t.total), 0);
  const activePoint =
    timeline.find((t) => t.key === hoveredKey) ??
    timeline.reduce<TimelinePoint | null>(
      (best, curr) => (!best || curr.total > best.total ? curr : best),
      null,
    );

  const subtitle =
    period === 'week'
      ? 'Daily spending across Monday–Sunday'
      : period === 'month'
        ? 'Daily spending across the selected month'
        : 'Monthly spending across the selected year';

  return (
    <section className="card chart-card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            {period === 'week'
              ? 'Week-wise Spending'
              : period === 'month'
                ? 'Month-wise Spending'
                : 'Year-wise Spending'}
          </h2>
          <p className="card-subtitle">
            {subtitle} ({label})
          </p>
        </div>

        {activePoint && activePoint.total > 0 && (
          <div className="chart-highlight">
            <span className="chart-highlight-label">{activePoint.label}</span>
            <strong className="chart-highlight-value">
              {formatCurrency(activePoint.total)}
            </strong>
            <span className="chart-highlight-count">
              {activePoint.count} {activePoint.count === 1 ? 'item' : 'items'}
            </span>
          </div>
        )}
      </div>

      {maxTotal === 0 ? (
        <div className="empty-chart">
          No expenses recorded in this {period}. Add an expense to see your{' '}
          {period}-wise trend.
        </div>
      ) : (
        <div
          className={`bar-chart ${period === 'month' ? 'bar-chart-dense' : ''}`}
          role="img"
          aria-label={`${period} spending chart`}
        >
          {timeline.map((point) => {
            const heightPct =
              maxTotal > 0 ? Math.max((point.total / maxTotal) * 100, point.total > 0 ? 5 : 0) : 0;
            const isHovered = hoveredKey === point.key;
            return (
              <div
                key={point.key}
                className={`bar-col ${isHovered ? 'is-active' : ''}`}
                onMouseEnter={() => setHoveredKey(point.key)}
                onMouseLeave={() => setHoveredKey(null)}
                title={`${point.label}: ${formatCurrency(point.total)} (${point.count} expense${point.count === 1 ? '' : 's'})`}
              >
                <div className="bar-track">
                  <div
                    className={`bar-fill ${point.total === 0 ? 'is-zero' : ''}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="bar-label">{point.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
