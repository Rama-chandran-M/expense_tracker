import {
  ArrowDownLeft,
  Award,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  EntityId,
  FilterPeriod,
  Income,
  IncomeFrequency,
  IncomeSource,
} from '../types/expense';
import {
  formatCurrency,
  formatDisplayDate,
  getTodayIso,
  shiftFilterDate,
} from '../utils/date';
import { CategoryIcon } from './CategoryIcon';

const PERIOD_OPTIONS: Array<{
  value: Exclude<FilterPeriod, 'all'>;
  label: string;
}> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

const FREQUENCY_LABELS: Record<IncomeFrequency, string> = {
  'one-time': 'One-time',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

interface IncomePageProps {
  incomes: Income[];
  sources: IncomeSource[];
  loading: boolean;
  filterPeriod: FilterPeriod;
  anchorDate: string;
  rangeLabel: string;
  searchTerm: string;
  selectedSourceId?: EntityId;
  selectedFrequency: IncomeFrequency | '';
  onChangeFilterPeriod: (period: FilterPeriod) => void;
  onChangeAnchorDate: (date: string) => void;
  onChangeSearch: (value: string) => void;
  onSelectSource: (sourceId?: EntityId) => void;
  onChangeFrequency: (frequency: IncomeFrequency | '') => void;
  onClearFilters: () => void;
  onOpenAddIncome: () => void;
  onEditIncome: (income: Income) => void;
  onDeleteIncome: (id: EntityId) => Promise<void>;
  onOpenSources: () => void;
}

export function IncomePage({
  incomes,
  sources,
  loading,
  filterPeriod,
  anchorDate,
  rangeLabel,
  searchTerm,
  selectedSourceId,
  selectedFrequency,
  onChangeFilterPeriod,
  onChangeAnchorDate,
  onChangeSearch,
  onSelectSource,
  onChangeFrequency,
  onClearFilters,
  onOpenAddIncome,
  onEditIncome,
  onDeleteIncome,
  onOpenSources,
}: IncomePageProps) {
  const totalAmount = incomes.reduce((sum, i) => sum + i.amount, 0);
  const recurringTotal = incomes
    .filter((i) => i.frequency !== 'one-time')
    .reduce((sum, i) => sum + i.amount, 0);
  const oneTimeTotal = totalAmount - recurringTotal;
  const avgAmount = incomes.length > 0 ? totalAmount / incomes.length : 0;

  const sourceTotals = new Map<string, { name: string; total: number }>();
  for (const inc of incomes) {
    const key = String(inc.sourceId);
    const prev = sourceTotals.get(key) ?? {
      name: inc.source?.name ?? 'Other Income',
      total: 0,
    };
    prev.total += inc.amount;
    sourceTotals.set(key, prev);
  }
  const topSource = [...sourceTotals.values()].sort(
    (a, b) => b.total - a.total,
  )[0];

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      selectedSourceId !== undefined ||
      selectedFrequency !== '' ||
      filterPeriod !== 'all',
  );

  return (
    <div className="page-stack">
      <div className="page-toolbar page-toolbar-end">
        <div className="page-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onOpenSources}
          >
            <FolderPlus size={16} />
            <span>Sources</span>
          </button>
          <button
            type="button"
            className="btn-primary btn-income"
            onClick={onOpenAddIncome}
          >
            <Plus size={16} />
            <span>Add Income</span>
          </button>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="card kpi-card kpi-card-primary is-income">
          <div className="kpi-head">
            <span className="kpi-label">Total Income</span>
            <span className="kpi-icon">
              <Wallet size={17} />
            </span>
          </div>
          <strong className="kpi-value">{formatCurrency(totalAmount)}</strong>
          <span className="kpi-meta">
            {filterPeriod === 'all' ? 'All time' : rangeLabel}
          </span>
        </div>

        <div className="card kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Recurring</span>
            <span className="kpi-icon is-emerald">
              <Repeat size={17} />
            </span>
          </div>
          <strong className="kpi-value">
            {formatCurrency(recurringTotal)}
          </strong>
          <span className="kpi-meta">
            One-time: {formatCurrency(oneTimeTotal)}
          </span>
        </div>

        <div className="card kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Average</span>
            <span className="kpi-icon is-sky">
              <BarChart3 size={17} />
            </span>
          </div>
          <strong className="kpi-value">{formatCurrency(avgAmount)}</strong>
          <span className="kpi-meta">
            {incomes.length} {incomes.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        <div className="card kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Top Source</span>
            <span className="kpi-icon is-amber">
              <Award size={17} />
            </span>
          </div>
          <strong className="kpi-value kpi-value-sm">
            {topSource ? topSource.name : '—'}
          </strong>
          <span className="kpi-meta">
            {topSource
              ? `${formatCurrency(topSource.total)} · ${
                  totalAmount > 0
                    ? `${((topSource.total / totalAmount) * 100).toFixed(0)}%`
                    : '0%'
                }`
              : 'No entries'}
          </span>
        </div>
      </section>

      <section className="card ledger-card">
        <div className="controls-inline">
          <div className="period-tabs" role="group" aria-label="Filter period">
            {PERIOD_OPTIONS.map((opt) => {
              const isActive = filterPeriod === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isActive}
                  className={`period-tab ${isActive ? 'is-active' : ''}`}
                  onClick={() => {
                    if (isActive) {
                      onChangeFilterPeriod('all');
                    } else {
                      if (opt.value === 'day') {
                        onChangeAnchorDate(getTodayIso());
                      }
                      onChangeFilterPeriod(opt.value);
                    }
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {filterPeriod !== 'all' && (
            <div className="date-navigator">
              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  onChangeAnchorDate(
                    shiftFilterDate(anchorDate, filterPeriod, -1),
                  )
                }
                title={`Previous ${filterPeriod}`}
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
                  onChangeAnchorDate(
                    shiftFilterDate(anchorDate, filterPeriod, 1),
                  )
                }
                title={`Next ${filterPeriod}`}
              >
                <ChevronRight size={18} />
              </button>
              {anchorDate !== getTodayIso() && (
                <button
                  type="button"
                  className="btn-secondary btn-sm date-today-btn"
                  onClick={() => onChangeAnchorDate(getTodayIso())}
                >
                  Today
                </button>
              )}
            </div>
          )}
        </div>

        <div className="ledger-header">
          <div className="ledger-title-row">
            <h3 className="card-title">
              {filterPeriod === 'all' ? 'All Income' : 'Income'}
            </h3>
            <span className="count-badge is-income">{incomes.length}</span>
          </div>

          <div className="ledger-filters">
            <div className="search-box">
              <Search size={15} />
              <input
                type="search"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => onChangeSearch(e.target.value)}
              />
            </div>

            <select
              value={
                selectedSourceId !== undefined ? String(selectedSourceId) : ''
              }
              onChange={(e) => {
                const matched = sources.find(
                  (s) => String(s.id) === e.target.value,
                );
                onSelectSource(matched?.id);
              }}
              aria-label="Filter by income source"
            >
              <option value="">All Sources</option>
              {sources.map((src) => (
                <option key={String(src.id)} value={String(src.id)}>
                  {src.name}
                </option>
              ))}
            </select>

            <select
              value={selectedFrequency}
              onChange={(e) =>
                onChangeFrequency(e.target.value as IncomeFrequency | '')
              }
              aria-label="Filter by frequency"
            >
              <option value="">All Frequencies</option>
              <option value="one-time">One-time</option>
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
              <option value="yearly">Yearly</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={onClearFilters}
              >
                <X size={14} />
                Clear
              </button>
            )}
          </div>
        </div>

        {loading && incomes.length === 0 ? (
          <div className="empty-ledger">Loading income...</div>
        ) : incomes.length === 0 ? (
          <div className="empty-ledger">
            <span className="empty-icon is-income">
              <ArrowDownLeft size={22} />
            </span>
            <p>No income entries found</p>
            <div className="page-header-actions">
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={onClearFilters}
                >
                  <X size={15} />
                  Clear filters
                </button>
              )}
              <button
                type="button"
                className="btn-primary btn-income"
                onClick={onOpenAddIncome}
              >
                <Plus size={15} />
                Add Income
              </button>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="expense-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Income</th>
                  <th>Source & Frequency</th>
                  <th className="num">Amount</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {incomes.map((inc) => (
                  <tr key={String(inc.id)}>
                    <td className="date-cell">
                      {formatDisplayDate(inc.incomeDate)}
                    </td>
                    <td>
                      <div className="expense-title">{inc.title}</div>
                      {inc.notes && (
                        <div className="expense-notes">{inc.notes}</div>
                      )}
                    </td>
                    <td>
                      <div className="category-cell-stack">
                        <span
                          className="category-pill"
                          style={{
                            borderColor: `${inc.source?.color ?? '#10b981'}40`,
                            backgroundColor: `${inc.source?.color ?? '#10b981'}15`,
                          }}
                        >
                          <span
                            className="cat-dot"
                            style={{
                              backgroundColor: inc.source?.color ?? '#10b981',
                            }}
                          >
                            <CategoryIcon icon={inc.source?.icon} size={12} />
                          </span>
                          {inc.source?.name ?? 'Other Income'}
                        </span>
                        <span className="subcategory-badge">
                          {FREQUENCY_LABELS[inc.frequency]}
                        </span>
                      </div>
                    </td>
                    <td className="num amount-cell is-positive">
                      +{formatCurrency(inc.amount)}
                    </td>
                    <td className="actions-col">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit income"
                        onClick={() => onEditIncome(inc)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Delete income"
                        onClick={() => void onDeleteIncome(inc.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
