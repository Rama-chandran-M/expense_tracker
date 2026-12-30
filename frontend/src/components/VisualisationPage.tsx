import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  Scale,
} from 'lucide-react';
import type {
  EntityId,
  ExpensePeriod,
  ExpenseSummary,
  IncomeSummary,
} from '../types/expense';
import {
  formatCurrency,
  getTodayIso,
  shiftPeriodDate,
} from '../utils/date';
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
  const totalIncome = incomeSummary?.totalAmount ?? 0;
  const totalExpense = expenseSummary?.totalAmount ?? 0;
  const netBalance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? (netBalance / totalIncome) * 100 : null;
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
      <div className="page-header">
        <div>
          <h2 className="page-title">Visualisation</h2>
          <p className="page-subtitle">{rangeLabel}</p>
        </div>

        <div className="visuals-controls">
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
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onChangeAnchorDate(getTodayIso())}
            >
              Today
            </button>
          </div>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Total Income</span>
            <span className="kpi-icon is-emerald">
              <ArrowDownLeft size={17} />
            </span>
          </div>
          <strong className="kpi-value is-positive">
            {formatCurrency(totalIncome)}
          </strong>
          <span className="kpi-meta">
            {incomeSummary?.incomeCount ?? 0} entries
          </span>
        </div>

        <div className="card kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Total Expenses</span>
            <span className="kpi-icon is-indigo">
              <ArrowUpRight size={17} />
            </span>
          </div>
          <strong className="kpi-value">{formatCurrency(totalExpense)}</strong>
          <span className="kpi-meta">
            {expenseSummary?.expenseCount ?? 0} entries
          </span>
        </div>

        <div
          className={`card kpi-card kpi-card-primary ${
            netBalance >= 0 ? 'is-income' : 'is-deficit'
          }`}
        >
          <div className="kpi-head">
            <span className="kpi-label">Net Cash Flow</span>
            <span className="kpi-icon">
              <Scale size={17} />
            </span>
          </div>
          <strong className="kpi-value">
            {netBalance >= 0 ? '+' : ''}
            {formatCurrency(netBalance)}
          </strong>
          <span className="kpi-meta">
            {netBalance >= 0 ? 'Surplus' : 'Deficit'} in {period}
          </span>
        </div>

        <div className="card kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Savings Rate</span>
            <span className="kpi-icon is-amber">
              <PiggyBank size={17} />
            </span>
          </div>
          <strong className="kpi-value">
            {savingsRate === null ? '—' : `${savingsRate.toFixed(1)}%`}
          </strong>
          <span className="kpi-meta">
            {savingsRate === null ? 'Add income to compute' : 'Of total income'}
          </span>
        </div>
      </section>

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
