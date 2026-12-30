import { useMemo, useState } from 'react';
import type { CategoryBreakdownItem, EntityId } from '../types/expense';
import { formatCurrency } from '../utils/date';
import { CATEGORY_COLORS } from './CategoryIcon';

interface SubcategoryChartProps {
  categories: CategoryBreakdownItem[];
  label: string;
  onInspectSubcategory: (
    categoryId: EntityId,
    subcategoryId?: EntityId,
  ) => void;
}

interface SubcategoryEntry {
  key: string;
  categoryId: EntityId;
  categoryName: string;
  subcategoryId: EntityId | null;
  subcategoryName: string;
  total: number;
  count: number;
  color: string;
  percentage: number;
}

const RADIUS = 62;
const STROKE = 18;
const SIZE = 168;
const CENTER = SIZE / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function SubcategoryChart({
  categories,
  label,
  onInspectSubcategory,
}: SubcategoryChartProps) {
  const [filterCatId, setFilterCatId] = useState<string>('all');
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const selectedCategory =
    filterCatId === 'all'
      ? null
      : (categories.find((c) => String(c.categoryId) === filterCatId) ?? null);

  const entries = useMemo<SubcategoryEntry[]>(() => {
    const sourceCats = selectedCategory ? [selectedCategory] : categories;
    const raw: Array<Omit<SubcategoryEntry, 'color' | 'percentage'>> = [];

    for (const cat of sourceCats) {
      for (const sub of cat.subcategories) {
        if (sub.total <= 0) continue;
        raw.push({
          key: `${String(cat.categoryId)}:${sub.subcategoryId ?? 'general'}`,
          categoryId: cat.categoryId,
          categoryName: cat.categoryName,
          subcategoryId: sub.subcategoryId,
          subcategoryName: sub.subcategoryName,
          total: sub.total,
          count: sub.count,
        });
      }
    }

    raw.sort((a, b) => b.total - a.total);
    const totalSum = raw.reduce((sum, item) => sum + item.total, 0);

    return raw.map((item, idx) => ({
      ...item,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      percentage: totalSum > 0 ? (item.total / totalSum) * 100 : 0,
    }));
  }, [categories, selectedCategory]);

  const grandTotal = entries.reduce((sum, e) => sum + e.total, 0);
  const maxVal = entries[0]?.total ?? 0;
  const activeEntry = entries.find((e) => e.key === activeKey) ?? null;

  let cumulativeOffset = 0;

  return (
    <section className="card chart-card">
      <div className="card-header subchart-header">
        <div>
          <h3 className="card-title">Expenses by Subcategory</h3>
          <p className="card-subtitle">
            {selectedCategory ? selectedCategory.categoryName : 'All categories'} · {label}
          </p>
        </div>

        {categories.length > 0 && (
          <select
            className="subchart-select"
            value={filterCatId}
            onChange={(e) => {
              setFilterCatId(e.target.value);
              setActiveKey(null);
            }}
            aria-label="Filter subcategory chart by category"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option
                key={String(cat.categoryId)}
                value={String(cat.categoryId)}
              >
                {cat.categoryName}
              </option>
            ))}
          </select>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="empty-chart">No subcategory expenses in this period.</div>
      ) : (
        <div className="subchart-layout">
          <div className="donut-svg-wrap">
            <svg
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="donut-svg"
              role="img"
              aria-label="Expenses by subcategory donut chart"
            >
              <circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke="var(--chart-track)"
                strokeWidth={STROKE}
              />
              {entries.map((entry) => {
                const fraction = grandTotal > 0 ? entry.total / grandTotal : 0;
                const dash = Math.max(fraction * CIRCUMFERENCE, 0);
                const offset = -cumulativeOffset;
                cumulativeOffset += dash;
                const isActive = activeKey === entry.key;
                const isDimmed = activeKey !== null && !isActive;

                return (
                  <circle
                    key={entry.key}
                    cx={CENTER}
                    cy={CENTER}
                    r={RADIUS}
                    fill="none"
                    stroke={entry.color}
                    strokeWidth={isActive ? STROKE + 4 : STROKE}
                    strokeDasharray={`${dash} ${CIRCUMFERENCE}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                    opacity={isDimmed ? 0.35 : 1}
                    className="donut-segment"
                    onMouseEnter={() => setActiveKey(entry.key)}
                    onMouseLeave={() => setActiveKey(null)}
                    onClick={() =>
                      setActiveKey((prev) =>
                        prev === entry.key ? null : entry.key,
                      )
                    }
                  />
                );
              })}
            </svg>

            <div className="donut-center">
              <span>{activeEntry ? activeEntry.subcategoryName : 'Total'}</span>
              <strong>
                {formatCurrency(activeEntry ? activeEntry.total : grandTotal)}
              </strong>
              {activeEntry && (
                <small>{activeEntry.percentage.toFixed(1)}%</small>
              )}
            </div>
          </div>

          <ul className="subchart-bars">
            {entries.map((entry) => {
              const barPct = maxVal > 0 ? (entry.total / maxVal) * 100 : 0;
              const isActive = activeKey === entry.key;
              return (
                <li
                  key={entry.key}
                  className={`subchart-row ${isActive ? 'is-active' : ''}`}
                  onMouseEnter={() => setActiveKey(entry.key)}
                  onMouseLeave={() => setActiveKey(null)}
                >
                  <button
                    type="button"
                    className="subchart-row-btn"
                    onClick={() => {
                      if (entry.subcategoryId === null) {
                        onInspectSubcategory(entry.categoryId, undefined);
                      } else {
                        onInspectSubcategory(
                          entry.categoryId,
                          entry.subcategoryId,
                        );
                      }
                    }}
                  >
                    <div className="subchart-row-top">
                      <span className="subchart-row-name">
                        <span
                          className="donut-legend-dot"
                          style={{ backgroundColor: entry.color }}
                        />
                        <strong>{entry.subcategoryName}</strong>
                        {!selectedCategory && (
                          <span className="subchart-parent-tag">
                            {entry.categoryName}
                          </span>
                        )}
                      </span>
                      <span className="subchart-row-val">
                        {formatCurrency(entry.total)}
                        <span className="breakdown-pct-pill">
                          {entry.percentage.toFixed(0)}%
                        </span>
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.max(barPct, 2)}%`,
                          backgroundColor: entry.color,
                        }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
