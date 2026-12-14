import { useState } from 'react';
import type { ExpensePeriod, TimelinePoint } from '../types/expense';
import { formatCurrency } from '../utils/date';

interface TimelineChartProps {
  timeline: TimelinePoint[];
  period: ExpensePeriod;
  label: string;
  variant?: 'expense' | 'income';
}

export function TimelineChart({
  timeline,
  period,
  label,
  variant = 'expense',
}: TimelineChartProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const maxTotal = Math.max(...timeline.map((t) => t.total), 0);
  const activePoint =
    timeline.find((t) => t.key === hoveredKey) ??
    timeline.reduce<TimelinePoint | null>(
      (best, curr) => (!best || curr.total > best.total ? curr : best),
      null,
    );

  const kindLabel = variant === 'income' ? 'Earnings' : 'Spending';
  const subtitle =
    period === 'week'
      ? `Daily ${kindLabel.toLowerCase()} across Monday–Sunday`
      : period === 'month'
        ? `Daily ${kindLabel.toLowerCase()} across the selected month`
        : `Monthly ${kindLabel.toLowerCase()} across the selected year`;

  return (
    <section className="card chart-card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            {period === 'week'
              ? `Week-wise ${kindLabel}`
              : period === 'month'
                ? `Month-wise ${kindLabel}`
                : `Year-wise ${kindLabel}`}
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
              {activePoint.count} {activePoint.count === 1 ? 'entry' : 'entries'}
            </span>
          </div>
        )}
      </div>

      {maxTotal === 0 ? (
        <div className="empty-chart">
          No {variant === 'income' ? 'income' : 'expenses'} recorded in this{' '}
          {period}. Add one to see your {period}-wise trend.
        </div>
      ) : (
        <div
          className={`bar-chart ${period === 'month' ? 'bar-chart-dense' : ''} ${
            variant === 'income' ? 'bar-chart-income' : ''
          }`}
          role="img"
          aria-label={`${period} ${variant} chart`}
        >
          {timeline.map((point) => {
            const heightPct =
              maxTotal > 0
                ? Math.max(
                    (point.total / maxTotal) * 100,
                    point.total > 0 ? 5 : 0,
                  )
                : 0;
            const isHovered = hoveredKey === point.key;
            return (
              <div
                key={point.key}
                className={`bar-col ${isHovered ? 'is-active' : ''}`}
                onMouseEnter={() => setHoveredKey(point.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() =>
                  setHoveredKey((prev) =>
                    prev === point.key ? null : point.key,
                  )
                }
                title={`${point.label}: ${formatCurrency(point.total)} (${point.count} ${point.count === 1 ? 'entry' : 'entries'})`}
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
