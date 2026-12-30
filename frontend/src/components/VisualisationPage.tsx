import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type {
  EntityId,
  ExpensePeriod,
  ExpenseSummary,
  IncomeSummary,
} from '../types/expense';
import { shiftPeriodDate } from '../utils/date';
import { CategoryBreakdown } from './CategoryBreakdown';
import { DonutChart } from './DonutChart';
import { IncomeSourceBreakdown } from './IncomeSourceBreakdown';
import { SubcategoryChart } from './SubcategoryChart';
import { TimelineChart } from './TimelineChart';

const PERIOD_OPTIONS: Array<{ value: ExpensePeriod; label: string }> = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

interface VisualisationPageProps {
  period: ExpensePeriod;
  anchorDate: string;
  expenseSummary: ExpenseSummary | null;
  incomeSummary: IncomeSummary | null;
  loading: boolean;
  onChangePeriod: (period: ExpensePeriod) => void;
  onChangeAnchorDate: (date: string) => void;
  onInspectCategory: (categoryId?: EntityId, subcategoryId?: EntityId) => void;
  onInspectSource: (sourceId?: EntityId) => void;
}

export function VisualisationPage({
  period,
  anchorDate,
  expenseSummary,
  incomeSummary,
  loading,
  onChangePeriod,
  onChangeAnchorDate,
  onInspectCategory,
  onInspectSource,
}: VisualisationPageProps) {
  const rangeLabel =
    expenseSummary?.range.label ?? incomeSummary?.range.label ?? anchorDate;

  const expenseSlices = (expenseSummary?.byCategory ?? []).map((item) => ({
    id: String(item.categoryId),
    label: item.categoryName,
    value: item.total,
    color: item.color,
    percentage: item.percentage,
  }));

  const incomeSlices = (incomeSummary?.bySource ?? []).map((item) => ({
    id: String(item.sourceId),
    label: item.sourceName,
    value: item.total,
    color: item.color,
    percentage: item.percentage,
  }));

  return (
    <div className="page-stack">
      <div className="page-toolbar">
        <div className="visuals-controls visuals-controls-full">
          <div className="period-tabs" role="tablist" aria-label="Chart period">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={period === opt.value}
                className={`period-tab ${period === opt.value ? 'is-active' : ''}`}
                onClick={() => onChangePeriod(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="date-navigator">
            <button
              type="button"
              className="icon-btn"
              onClick={() =>
                onChangeAnchorDate(shiftPeriodDate(anchorDate, period, -1))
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
                onChangeAnchorDate(shiftPeriodDate(anchorDate, period, 1))
              }
              title={`Next ${period}`}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {loading && !expenseSummary && !incomeSummary ? (
        <div className="card empty-ledger">Loading visualisations...</div>
      ) : (
        <>
          <section className="visuals-two-col">
            <DonutChart
              title="Expenses by Category"
              subtitle={rangeLabel}
              slices={expenseSlices}
              emptyMessage={`No expenses in this ${period}.`}
              centerLabel="Spent"
            />
            <DonutChart
              title="Income by Source"
              subtitle={rangeLabel}
              slices={incomeSlices}
              emptyMessage={`No income in this ${period}.`}
              centerLabel="Earned"
            />
          </section>

          <SubcategoryChart
            categories={expenseSummary?.byCategory ?? []}
            label={rangeLabel}
            onInspectSubcategory={onInspectCategory}
          />

          <section className="visuals-two-col">
            <TimelineChart
              timeline={expenseSummary?.timeline ?? []}
              period={period}
              label={rangeLabel}
              variant="expense"
            />
            <TimelineChart
              timeline={incomeSummary?.timeline ?? []}
              period={period}
              label={rangeLabel}
              variant="income"
            />
          </section>

          <section className="visuals-two-col">
            <CategoryBreakdown
              items={expenseSummary?.byCategory ?? []}
              onSelectCategory={onInspectCategory}
            />
            <IncomeSourceBreakdown
              items={incomeSummary?.bySource ?? []}
              onSelectSource={onInspectSource}
            />
          </section>
        </>
      )}
    </div>
  );
}
