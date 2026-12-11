import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import {
  api,
  getAuthToken,
  setAuthToken,
  UnauthorizedError,
} from './api/client';
import { AuthScreen } from './components/AuthScreen';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { CategoryIcon } from './components/CategoryIcon';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { TimelineChart } from './components/TimelineChart';
import type {
  AuthUser,
  Category,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateSubcategoryPayload,
  EntityId,
  Expense,
  ExpensePeriod,
  ExpenseSummary,
} from './types/expense';
import {
  formatCurrency,
  formatDisplayDate,
  getTodayIso,
  shiftPeriodDate,
} from './utils/date';

const PERIOD_OPTIONS: Array<{ value: ExpensePeriod; label: string }> = [
  { value: 'week', label: 'Week-wise' },
  { value: 'month', label: 'Month-wise' },
  { value: 'year', label: 'Year-wise' },
];

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [period, setPeriod] = useState<ExpensePeriod>('month');
  const [anchorDate, setAnchorDate] = useState<string>(getTodayIso);
  const [selectedCategoryId, setSelectedCategoryId] = useState<
    EntityId | undefined
  >(undefined);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<
    EntityId | undefined
  >(undefined);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAllTimeExpenses, setShowAllTimeExpenses] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const handleSignOut = useCallback((notice?: string) => {
    setAuthToken(null);
    setUser(null);
    setCategories([]);
    setSummary(null);
    setExpenses([]);
    setSelectedCategoryId(undefined);
    setSelectedSubcategoryId(undefined);
    setSearchTerm('');
    setShowAllTimeExpenses(false);
    setExpenseModalOpen(false);
    setEditingExpense(null);
    setCategoryModalOpen(false);
    setError(null);
    setAuthNotice(notice ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const token = getAuthToken();
      if (!token) {
        if (active) setAuthChecking(false);
        return;
      }
      try {
        const profile = await api.getMe();
        if (active) {
          setUser(profile);
          setAuthNotice(null);
        }
      } catch {
        setAuthToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [cats, sum, exps] = await Promise.all([
        api.getCategories(),
        api.getSummary({
          period,
          date: anchorDate,
          categoryId: selectedCategoryId,
          subcategoryId: selectedSubcategoryId,
        }),
        api.getExpenses({
          period: showAllTimeExpenses ? 'all' : period,
          date: anchorDate,
          categoryId: selectedCategoryId,
          subcategoryId: selectedSubcategoryId,
          search: searchTerm,
        }),
      ]);
      setCategories(cats);
      setSummary(sum);
      setExpenses(exps);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSignOut(err.message);
        return;
      }
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [
    user,
    period,
    anchorDate,
    selectedCategoryId,
    selectedSubcategoryId,
    searchTerm,
    showAllTimeExpenses,
    handleSignOut,
  ]);

  useEffect(() => {
    if (user) {
      void loadData();
    }
  }, [user, loadData]);

  async function handleSaveExpense(
    payload: CreateExpensePayload,
    expenseId?: EntityId,
  ) {
    if (expenseId !== undefined) {
      await api.updateExpense(expenseId, payload);
    } else {
      await api.createExpense(payload);
    }
    await loadData();
  }

  async function handleDeleteExpense(id: EntityId) {
    try {
      await api.deleteExpense(id);
      await loadData();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSignOut(err.message);
        return;
      }
      setError((err as Error).message);
    }
  }

  async function handleCreateCategory(payload: CreateCategoryPayload) {
    const created = await api.createCategory(payload);
    await loadData();
    return created;
  }

  async function handleDeleteCategory(id: EntityId) {
    await api.deleteCategory(id);
    if (selectedCategoryId === id) {
      setSelectedCategoryId(undefined);
      setSelectedSubcategoryId(undefined);
    }
    await loadData();
  }

  async function handleCreateSubcategory(
    categoryId: EntityId,
    payload: CreateSubcategoryPayload,
  ) {
    const created = await api.createSubcategory(categoryId, payload);
    await loadData();
    return created;
  }

  async function handleDeleteSubcategory(
    categoryId: EntityId,
    subcategoryId: EntityId,
  ) {
    await api.deleteSubcategory(categoryId, subcategoryId);
    if (selectedSubcategoryId === subcategoryId) {
      setSelectedSubcategoryId(undefined);
    }
    await loadData();
  }

  function handleSelectCategoryFilter(
    categoryId?: EntityId,
    subcategoryId?: EntityId,
  ) {
    setSelectedCategoryId(categoryId);
    setSelectedSubcategoryId(subcategoryId);
  }

  function handleClearFilters() {
    setSearchTerm('');
    setSelectedCategoryId(undefined);
    setSelectedSubcategoryId(undefined);
    setShowAllTimeExpenses(false);
  }

  if (authChecking) {
    return (
      <div className="auth-loading">
        <div className="brand-icon">
          <Wallet size={22} />
        </div>
        <p>Checking session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        initialMessage={authNotice}
        onAuthenticated={(loggedInUser) => {
          setAuthNotice(null);
          setUser(loggedInUser);
        }}
      />
    );
  }

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      selectedCategoryId !== undefined ||
      selectedSubcategoryId !== undefined ||
      showAllTimeExpenses,
  );

  const selectedCategoryObj = categories.find(
    (c) => c.id === selectedCategoryId,
  );
  const filterSubcategories = selectedCategoryObj?.subcategories ?? [];

  const prevTotal = summary?.previousPeriodTotal ?? 0;
  const currTotal = summary?.totalAmount ?? 0;
  const deltaPct =
    prevTotal > 0 ? ((currTotal - prevTotal) / prevTotal) * 100 : null;

  const topCategory = summary?.byCategory[0];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Wallet size={20} />
          </div>
          <div>
            <h1>ExpensePulse</h1>
            <p>Track expenses by category, subcategory, week, month & year</p>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setCategoryModalOpen(true)}
          >
            <FolderPlus size={16} />
            Categories & Subcategories
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setEditingExpense(null);
              setExpenseModalOpen(true);
            }}
          >
            <Plus size={16} />
            Add Expense
          </button>

          <div className="user-pill" title={user.email}>
            <UserIcon size={14} />
            <span>{user.name}</span>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => handleSignOut()}
            title="Sign out"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </header>

      <main className="main-content">
        <section className="controls-bar card">
          <div className="period-tabs" role="tablist" aria-label="View period">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={period === opt.value}
                className={`period-tab ${period === opt.value ? 'is-active' : ''}`}
                onClick={() => {
                  setPeriod(opt.value);
                  setShowAllTimeExpenses(false);
                }}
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
                setAnchorDate((d) => shiftPeriodDate(d, period, -1))
              }
              title={`Previous ${period}`}
            >
              <ChevronLeft size={18} />
            </button>

            <div className="period-label-pill">
              <Calendar size={15} />
              <span>{summary?.range.label ?? anchorDate}</span>
            </div>

            <button
              type="button"
              className="icon-btn"
              onClick={() =>
                setAnchorDate((d) => shiftPeriodDate(d, period, 1))
              }
              title={`Next ${period}`}
            >
              <ChevronRight size={18} />
            </button>

            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setAnchorDate(getTodayIso())}
            >
              Today
            </button>

            <input
              type="date"
              className="date-jump-input"
              value={anchorDate}
              onChange={(e) => {
                if (e.target.value) setAnchorDate(e.target.value);
              }}
              aria-label="Jump to date"
            />
          </div>
        </section>

        {error && (
          <div className="alert-error banner-error">
            <span>{error}</span>
            <button
              type="button"
              className="btn-link"
              onClick={() => void loadData()}
            >
              Retry
            </button>
          </div>
        )}

        <section className="kpi-grid">
          <div className="card kpi-card">
            <span className="kpi-label">
              Total ({summary?.range.label ?? period})
            </span>
            <strong className="kpi-value">{formatCurrency(currTotal)}</strong>
            <span className="kpi-meta">
              {deltaPct === null ? (
                <span>Previous {period}: {formatCurrency(prevTotal)}</span>
              ) : (
                <span className={deltaPct > 0 ? 'trend-up' : 'trend-down'}>
                  {deltaPct > 0 ? (
                    <TrendingUp size={13} />
                  ) : (
                    <TrendingDown size={13} />
                  )}
                  {deltaPct > 0 ? '+' : ''}
                  {deltaPct.toFixed(1)}% vs prior {period}
                </span>
              )}
            </span>
          </div>

          <div className="card kpi-card">
            <span className="kpi-label">Transactions</span>
            <strong className="kpi-value">{summary?.expenseCount ?? 0}</strong>
            <span className="kpi-meta">
              {selectedCategoryId
                ? 'Filtered by category'
                : 'Across all categories'}
            </span>
          </div>

          <div className="card kpi-card">
            <span className="kpi-label">Average Expense</span>
            <strong className="kpi-value">
              {formatCurrency(summary?.averageExpense ?? 0)}
            </strong>
            <span className="kpi-meta">Per transaction in {period}</span>
          </div>

          <div className="card kpi-card">
            <span className="kpi-label">Top Category</span>
            <strong className="kpi-value kpi-value-sm">
              {topCategory ? topCategory.categoryName : '—'}
            </strong>
            <span className="kpi-meta">
              {topCategory
                ? `${formatCurrency(topCategory.total)} (${topCategory.percentage.toFixed(0)}%)`
                : 'No expenses yet'}
            </span>
          </div>
        </section>

        <section className="analytics-grid">
          <TimelineChart
            timeline={summary?.timeline ?? []}
            period={period}
            label={summary?.range.label ?? ''}
          />
          <CategoryBreakdown
            items={summary?.byCategory ?? []}
            selectedCategoryId={selectedCategoryId}
            selectedSubcategoryId={selectedSubcategoryId}
            onSelectCategory={handleSelectCategoryFilter}
          />
        </section>

        <section className="card ledger-card">
          <div className="ledger-header">
            <div>
              <h2 className="card-title">Expenses</h2>
              <p className="card-subtitle">
                {showAllTimeExpenses
                  ? `Showing all matching expenses (${expenses.length})`
                  : `Showing expenses for ${summary?.range.label ?? period} (${expenses.length})`}
              </p>
            </div>

            <div className="ledger-filters">
              <div className="search-box">
                <Search size={15} />
                <input
                  type="search"
                  placeholder="Search title, notes, sub..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <select
                value={selectedCategoryId !== undefined ? String(selectedCategoryId) : ''}
                onChange={(e) => {
                  const matched = categories.find(
                    (c) => String(c.id) === e.target.value,
                  );
                  setSelectedCategoryId(matched?.id);
                  setSelectedSubcategoryId(undefined);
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
                      setSelectedSubcategoryId(matched?.id);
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

              <label className="toggle-pill">
                <input
                  type="checkbox"
                  checked={showAllTimeExpenses}
                  onChange={(e) => setShowAllTimeExpenses(e.target.checked)}
                />
                <span>All time</span>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={handleClearFilters}
                >
                  <X size={14} />
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {loading && expenses.length === 0 ? (
            <div className="empty-ledger">Loading expenses...</div>
          ) : expenses.length === 0 ? (
            <div className="empty-ledger">
              <p>No expenses found for this view.</p>
              <div className="topbar-actions">
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleClearFilters}
                  >
                    <X size={16} />
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setEditingExpense(null);
                    setExpenseModalOpen(true);
                  }}
                >
                  <Plus size={16} />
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
                    <tr key={exp.id}>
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
                                backgroundColor:
                                  exp.category?.color ?? '#6366f1',
                              }}
                            >
                              <CategoryIcon
                                icon={exp.category?.icon}
                                size={12}
                              />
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
                          onClick={() => {
                            setEditingExpense(exp);
                            setExpenseModalOpen(true);
                          }}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Delete expense"
                          onClick={() => void handleDeleteExpense(exp.id)}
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
      </main>

      {expenseModalOpen && (
        <ExpenseFormModal
          categories={categories}
          initialExpense={editingExpense}
          onClose={() => {
            setExpenseModalOpen(false);
            setEditingExpense(null);
          }}
          onSaveExpense={handleSaveExpense}
          onQuickCreateCategory={handleCreateCategory}
          onQuickCreateSubcategory={handleCreateSubcategory}
        />
      )}

      {categoryModalOpen && (
        <CategoryManagerModal
          categories={categories}
          onClose={() => setCategoryModalOpen(false)}
          onCreateCategory={handleCreateCategory}
          onDeleteCategory={handleDeleteCategory}
          onCreateSubcategory={handleCreateSubcategory}
          onDeleteSubcategory={handleDeleteSubcategory}
        />
      )}
    </div>
  );
}
