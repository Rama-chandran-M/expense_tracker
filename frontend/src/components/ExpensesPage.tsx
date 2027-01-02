import {
  Award,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  Category,
  EntityId,
  Expense,
  FilterPeriod,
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

interface ExpensesPageProps {
  expenses: Expense[];
  categories: Category[];
  loading: boolean;
  filterPeriod: FilterPeriod;
  anchorDate: string;
  rangeLabel: string;
  searchTerm: string;
  selectedCategoryId?: EntityId;
  selectedSubcategoryId?: EntityId;
  onChangeFilterPeriod: (period: FilterPeriod) => void;
  onChangeAnchorDate: (date: string) => void;
  onChangeSearch: (value: string) => void;
  onSelectCategory: (categoryId?: EntityId, subcategoryId?: EntityId) => void;
  onClearFilters: () => void;
  onOpenAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: EntityId) => Promise<void>;
  onOpenCategories: () => void;
}

export function ExpensesPage({
  expenses,
  categories,
  loading,
  filterPeriod,
  anchorDate,
  rangeLabel,
  searchTerm,
  selectedCategoryId,
  selectedSubcategoryId,
  onChangeFilterPeriod,
  onChangeAnchorDate,
  onChangeSearch,
  onSelectCategory,
  onClearFilters,
  onOpenAddExpense,
  onEditExpense,
  onDeleteExpense,
  onOpenCategories,
}: ExpensesPageProps) {
  const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
  const avgAmount = expenses.length > 0 ? totalAmount / expenses.length : 0;

  const categoryTotals = new Map<string, { name: string; total: number }>();
  for (const exp of expenses) {
    const key = String(exp.categoryId);
    const prev = categoryTotals.get(key) ?? {
      name: exp.category?.name ?? 'Uncategorized',
      total: 0,
    };
    prev.total += exp.amount;
    categoryTotals.set(key, prev);
  }
  const topCategory = [...categoryTotals.values()].sort(
    (a, b) => b.total - a.total,
  )[0];

  const selectedCategoryObj = categories.find(
    (c) => c.id === selectedCategoryId,
  );
  const filterSubcategories = selectedCategoryObj?.subcategories ?? [];

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      selectedCategoryId !== undefined ||
      selectedSubcategoryId !== undefined ||
      filterPeriod !== 'all',
  );

  return (
    <div className="page-stack">
      <div className="page-toolbar page-toolbar-end">
        <div className="page-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onOpenCategories}
          >
            <FolderPlus size={16} />
            <span>Categories</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onOpenAddExpense}
          >
            <Plus size={16} />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="card kpi-card kpi-card-primary">
          <div className="kpi-head">
            <span className="kpi-label">Total Spent</span>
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
            <span className="kpi-label">Transactions</span>
            <span className="kpi-icon is-indigo">
              <Receipt size={17} />
            </span>
          </div>
          <strong className="kpi-value">{expenses.length}</strong>
          <span className="kpi-meta">
            {selectedCategoryId !== undefined
              ? 'Filtered view'
              : 'All categories'}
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
          <span className="kpi-meta">Per entry</span>
        </div>

        <div className="card kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Top Category</span>
            <span className="kpi-icon is-amber">
              <Award size={17} />
            </span>
          </div>
          <strong className="kpi-value kpi-value-sm">
            {topCategory ? topCategory.name : '—'}
          </strong>
          <span className="kpi-meta">
            {topCategory
              ? `${formatCurrency(topCategory.total)} · ${
                  totalAmount > 0
                    ? `${((topCategory.total / totalAmount) * 100).toFixed(0)}%`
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
              {filterPeriod === 'all' ? 'All Expenses' : 'Expenses'}
            </h3>
            <span className="count-badge">{expenses.length}</span>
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
                selectedCategoryId !== undefined
                  ? String(selectedCategoryId)
                  : ''
              }
              onChange={(e) => {
                const matched = categories.find(
                  (c) => String(c.id) === e.target.value,
                );
                onSelectCategory(matched?.id, undefined);
              }}
              aria-label="Filter by category"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={String(cat.id)} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>

            {selectedCategoryId !== undefined &&
              filterSubcategories.length > 0 && (
                <select
                  value={
                    selectedSubcategoryId !== undefined
                      ? String(selectedSubcategoryId)
                      : ''
                  }
                  onChange={(e) => {
                    const matched = filterSubcategories.find(
                      (s) => String(s.id) === e.target.value,
                    );
                    onSelectCategory(selectedCategoryId, matched?.id);
                  }}
                  aria-label="Filter by subcategory"
                >
                  <option value="">All Subcategories</option>
                  {filterSubcategories.map((sub) => (
                    <option key={String(sub.id)} value={String(sub.id)}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              )}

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

        {loading && expenses.length === 0 ? (
          <div className="empty-ledger">Loading expenses...</div>
        ) : expenses.length === 0 ? (
          <div className="empty-ledger">
            <span className="empty-icon">
              <Receipt size={22} />
            </span>
            <p>No expenses found</p>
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
                className="btn-primary"
                onClick={onOpenAddExpense}
              >
                <Plus size={15} />
                Add Expense
              </button>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="expense-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Expense</th>
                  <th>Category & Subcategory</th>
                  <th className="num">Amount</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((exp) => (
                  <tr key={String(exp.id)}>
                    <td className="date-cell">
                      {formatDisplayDate(exp.expenseDate)}
                    </td>
                    <td>
                      <div className="expense-title">{exp.title}</div>
                      {exp.notes && (
                        <div className="expense-notes">{exp.notes}</div>
                      )}
                    </td>
                    <td>
                      <div className="category-cell-stack">
                        <span
                          className="category-pill"
                          style={{
                            borderColor: `${exp.category?.color ?? '#6366f1'}40`,
                            backgroundColor: `${exp.category?.color ?? '#6366f1'}15`,
                          }}
                        >
                          <span
                            className="cat-dot"
                            style={{
                              backgroundColor: exp.category?.color ?? '#6366f1',
                            }}
                          >
                            <CategoryIcon icon={exp.category?.icon} size={12} />
                          </span>
                          {exp.category?.name ?? 'Uncategorized'}
                        </span>
                        {exp.subcategory && (
                          <span className="subcategory-badge">
                            {exp.subcategory.name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="num amount-cell">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="actions-col">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit expense"
                        onClick={() => onEditExpense(exp)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Delete expense"
                        onClick={() => void onDeleteExpense(exp.id)}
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
