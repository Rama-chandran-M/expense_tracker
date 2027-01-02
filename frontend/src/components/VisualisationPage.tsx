import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type {
  EntityId,
  ExpenseSummary,
  FilterPeriod,
} from '../types/expense';
import { formatDisplayDate, getTodayIso, shiftFilterDate } from '../utils/date';
import { getBucketKey } from '../utils/summary';
import { CategoryBreakdown } from './CategoryBreakdown';
import { DonutChart } from './DonutChart';
import { SubcategoryChart } from './SubcategoryChart';
import { TimelineChart } from './TimelineChart';

const PERIOD_OPTIONS: Array<{
  value: Exclude<FilterPeriod, 'all'>;
  label: string;
}> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

interface VisualisationPageProps {
  period: FilterPeriod;
  anchorDate: string;
  fromDate: string;
  expenseSummary: ExpenseSummary | null;
  loading: boolean;
  onChangePeriod: (period: FilterPeriod) => void;
  onChangeAnchorDate: (date: string) => void;
  onChangeFromDate: (date: string) => void;
  onInspectCategory: (categoryId?: EntityId, subcategoryId?: EntityId) => void;
}

export function VisualisationPage({
  period,
  anchorDate,
  fromDate,
  expenseSummary,
  loading,
  onChangePeriod,
  onChangeAnchorDate,
  onChangeFromDate,
  onInspectCategory,
}: VisualisationPageProps) {
  const today = getTodayIso();
  const isFromRange = Boolean(fromDate);

  const rangeLabel = isFromRange
    ? `${formatDisplayDate(fromDate)} – Today`
    : period === 'all'
      ? 'All time'
      : (expenseSummary?.range.label ?? anchorDate);

  const emptyPeriodText = isFromRange
    ? 'in this date range'
    : period === 'all'
      ? 'recorded yet'
      : `in this ${period}`;

  const seriesSubtitle = isFromRange
    ? `${formatDisplayDate(fromDate)} – Today`
    : period === 'day'
      ? 'By day'
      : period === 'week'
        ? 'By week'
        : period === 'year'
          ? 'By year'
          : 'By month';

  const activeSeriesKey =
    isFromRange || period === 'all' ? undefined : getBucketKey(anchorDate, period);

  const expenseSlices = (expenseSummary?.byCategory ?? []).map((item) => ({
    id: String(item.categoryId),
    label: item.categoryName,
    value: item.total,
    color: item.color,
    percentage: item.percentage,
  }));

  return (
    <div className="page-stack">
      <div className="page-toolbar">
        <div className="visuals-controls visuals-controls-full">
          <div className="visuals-filter-bar">
            <div className="period-tabs" role="group" aria-label="Chart period">
              {PERIOD_OPTIONS.map((opt) => {
                const isActive = !isFromRange && period === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isActive}
                    className={`period-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      onChangeFromDate('');
                      if (isActive) {
                        onChangePeriod('all');
                      } else {
                        if (opt.value === 'day') {
                          onChangeAnchorDate(today);
                        }
                        onChangePeriod(opt.value);
                      }
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <label
              className={`icon-btn visuals-from-btn ${isFromRange ? 'is-custom' : ''}`}
              title="Show expenses from a date until today"
            >
              <Calendar size={17} />
              <input
                type="date"
                className="home-date-native-input"
                value={fromDate}
                max={today}
                onChange={(e) => {
                  const picked = e.target.value;
                  if (picked) {
                    onChangePeriod('all');
                    onChangeFromDate(picked);
                  }
                }}
                aria-label="Filter expenses from date until today"
              />
            </label>
          </div>

          {isFromRange && (
            <div className="from-range-pill">
              <Calendar size={14} />
              <span>{rangeLabel}</span>
              <button
                type="button"
                className="subcat-remove"
                onClick={() => onChangeFromDate('')}
                title="Clear date range"
                aria-label="Clear date range"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {!isFromRange && period !== 'all' && (
            <div className="date-navigator">
              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  onChangeAnchorDate(shiftFilterDate(anchorDate, period, -1))
                }
                title={`Previous ${period}`}
              >
                <ChevronLeft size={18} />
              </button>
              <div className="period-label-pill">
                <Calendar size={14} />
                <span>{rangeLabel}</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  onChangeAnchorDate(shiftFilterDate(anchorDate, period, 1))
                }
                title={`Next ${period}`}
              >
                <ChevronRight size={18} />
              </button>
              {anchorDate !== today && (
                <button
                  type="button"
                  className="btn-secondary btn-sm date-today-btn"
                  onClick={() => onChangeAnchorDate(today)}
                >
                  Today
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {loading && !expenseSummary ? (
        <div className="card empty-ledger">Loading visualisations...</div>
      ) : (
        <>
          <DonutChart
            title="Expenses by Category"
            subtitle={rangeLabel}
            slices={expenseSlices}
            emptyMessage={`No expenses ${emptyPeriodText}.`}
            centerLabel="Spent"
          />

          <SubcategoryChart
            categories={expenseSummary?.byCategory ?? []}
            label={rangeLabel}
            onInspectSubcategory={onInspectCategory}
          />

          <TimelineChart
            timeline={expenseSummary?.timeline ?? []}
            period={isFromRange ? 'day' : period}
            label={seriesSubtitle}
            activeKey={activeSeriesKey}
            variant="expense"
          />

          <CategoryBreakdown
            items={expenseSummary?.byCategory ?? []}
            onSelectCategory={onInspectCategory}
          />
        </>
      )}
    </div>
  );
}
