import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  LogOut,
  Pencil,
  Plus,
  Receipt,
  Repeat,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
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
import { IncomeFormModal } from './components/IncomeFormModal';
import { IncomeSourceBreakdown } from './components/IncomeSourceBreakdown';
import { IncomeSourceManagerModal } from './components/IncomeSourceManagerModal';
import { TimelineChart } from './components/TimelineChart';
import type {
  AuthUser,
  Category,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateIncomePayload,
  CreateIncomeSourcePayload,
  CreateSubcategoryPayload,
  EntityId,
  Expense,
  ExpensePeriod,
  ExpenseSummary,
  Income,
  IncomeFrequency,
  IncomeSource,
  IncomeSummary,
} from './types/expense';
import {
  formatCurrency,
  formatDisplayDate,
  getTodayIso,
  shiftPeriodDate,
} from './utils/date';

const PERIOD_OPTIONS: Array<{ value: ExpensePeriod; label: string }> = [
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

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<'expenses' | 'income'>(
    'expenses',
  );
  const [period, setPeriod] = useState<ExpensePeriod>('month');
  const [anchorDate, setAnchorDate] = useState<string>(getTodayIso);

  // Expense state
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
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  // Income state
  const [selectedSourceId, setSelectedSourceId] = useState<
    EntityId | undefined
  >(undefined);
  const [selectedFrequency, setSelectedFrequency] = useState<
    IncomeFrequency | ''
  >('');
  const [incomeSearchTerm, setIncomeSearchTerm] = useState('');
  const [showAllTimeIncomes, setShowAllTimeIncomes] = useState(false);

  const [incomeSources, setIncomeSources] = useState<IncomeSource[]>([]);
  const [incomeSummary, setIncomeSummary] = useState<IncomeSummary | null>(null);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = useCallback((notice?: string) => {
    setAuthToken(null);
    setUser(null);
    setCategories([]);
    setSummary(null);
    setExpenses([]);
    setIncomeSources([]);
    setIncomeSummary(null);
    setIncomes([]);
    setSelectedCategoryId(undefined);
    setSelectedSubcategoryId(undefined);
    setSearchTerm('');
    setShowAllTimeExpenses(false);
    setSelectedSourceId(undefined);
    setSelectedFrequency('');
    setIncomeSearchTerm('');
    setShowAllTimeIncomes(false);
    setExpenseModalOpen(false);
    setEditingExpense(null);
    setCategoryModalOpen(false);
    setIncomeModalOpen(false);
    setEditingIncome(null);
    setSourceModalOpen(false);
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

  const loadExpensesData = useCallback(async () => {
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

  const loadIncomeData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [srcs, incSum, incs] = await Promise.all([
        api.getIncomeSources(),
        api.getIncomeSummary({
          period,
          date: anchorDate,
          sourceId: selectedSourceId,
        }),
        api.getIncomes({
          period: showAllTimeIncomes ? 'all' : period,
          date: anchorDate,
          sourceId: selectedSourceId,
          frequency: selectedFrequency || undefined,
          search: incomeSearchTerm,
        }),
      ]);
      setIncomeSources(srcs);
      setIncomeSummary(incSum);
      setIncomes(incs);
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
    selectedSourceId,
    selectedFrequency,
    incomeSearchTerm,
    showAllTimeIncomes,
    handleSignOut,
  ]);

  const loadData = useCallback(async () => {
    if (activeSection === 'expenses') {
      await loadExpensesData();
    } else {
      await loadIncomeData();
    }
  }, [activeSection, loadExpensesData, loadIncomeData]);

  useEffect(() => {
    if (user) {
      void loadData();
    }
  }, [user, loadData]);

  // Expense handlers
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

  function handleClearExpenseFilters() {
    setSearchTerm('');
    setSelectedCategoryId(undefined);
    setSelectedSubcategoryId(undefined);
    setShowAllTimeExpenses(false);
  }

  // Income handlers
  async function handleSaveIncome(
    payload: CreateIncomePayload,
    incomeId?: EntityId,
  ) {
    if (incomeId !== undefined) {
      await api.updateIncome(incomeId, payload);
    } else {
      await api.createIncome(payload);
    }
    await loadData();
  }

  async function handleDeleteIncome(id: EntityId) {
    try {
      await api.deleteIncome(id);
      await loadData();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSignOut(err.message);
        return;
      }
      setError((err as Error).message);
    }
  }

  async function handleCreateIncomeSource(payload: CreateIncomeSourcePayload) {
    const created = await api.createIncomeSource(payload);
    await loadData();
    return created;
  }

  async function handleDeleteIncomeSource(id: EntityId) {
    await api.deleteIncomeSource(id);
    if (selectedSourceId === id) {
      setSelectedSourceId(undefined);
    }
    await loadData();
  }

  function handleClearIncomeFilters() {
    setIncomeSearchTerm('');
    setSelectedSourceId(undefined);
    setSelectedFrequency('');
    setShowAllTimeIncomes(false);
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

  const hasActiveExpenseFilters = Boolean(
    searchTerm.trim() ||
      selectedCategoryId !== undefined ||
      selectedSubcategoryId !== undefined ||
      showAllTimeExpenses,
  );

  const hasActiveIncomeFilters = Boolean(
    incomeSearchTerm.trim() ||
      selectedSourceId !== undefined ||
      selectedFrequency !== '' ||
      showAllTimeIncomes,
  );

  const selectedCategoryObj = categories.find(
    (c) => c.id === selectedCategoryId,
  );
  const filterSubcategories = selectedCategoryObj?.subcategories ?? [];

  const prevExpenseTotal = summary?.previousPeriodTotal ?? 0;
  const currExpenseTotal = summary?.totalAmount ?? 0;
  const expenseDeltaPct =
    prevExpenseTotal > 0
      ? ((currExpenseTotal - prevExpenseTotal) / prevExpenseTotal) * 100
      : null;

  const prevIncomeTotal = incomeSummary?.previousPeriodTotal ?? 0;
  const currIncomeTotal = incomeSummary?.totalAmount ?? 0;
  const incomeDeltaPct =
    prevIncomeTotal > 0
      ? ((currIncomeTotal - prevIncomeTotal) / prevIncomeTotal) * 100
      : null;

  const topCategory = summary?.byCategory[0];
  const topSource = incomeSummary?.bySource[0];
  const activeRangeLabel =
    activeSection === 'expenses'
      ? (summary?.range.label ?? anchorDate)
      : (incomeSummary?.range.label ?? anchorDate);

  const userInitial = (user.name.trim()[0] || user.username[0] || 'U').toUpperCase();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className={`brand-icon ${activeSection === 'income' ? 'is-income' : ''}`}>
            <Wallet size={20} />
          </div>
          <div>
            <h1>ExpensePulse</h1>
            <p className="brand-sub">@{user.username}</p>
          </div>
        </div>

        <div className="topbar-actions">
          {activeSection === 'expenses' ? (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setCategoryModalOpen(true)}
              >
                <FolderPlus size={16} />
                <span>Categories</span>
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
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSourceModalOpen(true)}
              >
                <FolderPlus size={16} />
                Sources
              </button>
              <button
                type="button"
                className="btn-primary btn-income"
                onClick={() => {
                  setEditingIncome(null);
                  setIncomeModalOpen(true);
                }}
              >
                <Plus size={16} />
                Add Income
              </button>
            </>
          )}

          <div className="user-pill" title={`@${user.username}`}>
            <span className="user-avatar">{userInitial}</span>
            <span>{user.name}</span>
          </div>

          <button
            type="button"
            className="icon-btn logout-btn"
            onClick={() => handleSignOut()}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <main className="main-content">
        <section className="controls-bar card">
          <div className="controls-left">
            <div
              className="section-tabs"
              role="tablist"
              aria-label="App section"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'expenses'}
                className={`section-tab ${activeSection === 'expenses' ? 'is-active' : ''}`}
                onClick={() => setActiveSection('expenses')}
              >
                <ArrowUpRight size={15} />
                Expenses
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'income'}
                className={`section-tab is-income-tab ${activeSection === 'income' ? 'is-active' : ''}`}
                onClick={() => setActiveSection('income')}
              >
                <ArrowDownLeft size={15} />
                Income
              </button>
            </div>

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
                    setShowAllTimeIncomes(false);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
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
              <span>{activeRangeLabel}</span>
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

        {activeSection === 'expenses' ? (
          <>
            <section className="kpi-grid">
              <div className="card kpi-card kpi-card-primary">
                <div className="kpi-head">
                  <span className="kpi-label">Total Spent</span>
                  <span className="kpi-icon">
                    <Wallet size={17} />
                  </span>
                </div>
                <strong className="kpi-value">
                  {formatCurrency(currExpenseTotal)}
                </strong>
                <span className="kpi-meta">
                  {expenseDeltaPct === null ? (
                    <span>Prev: {formatCurrency(prevExpenseTotal)}</span>
                  ) : (
                    <span
                      className={`kpi-trend-pill ${
                        expenseDeltaPct > 0 ? 'is-up' : 'is-down'
                      }`}
                    >
                      {expenseDeltaPct > 0 ? (
                        <TrendingUp size={13} />
                      ) : (
                        <TrendingDown size={13} />
                      )}
                      {expenseDeltaPct > 0 ? '+' : ''}
                      {expenseDeltaPct.toFixed(1)}% vs prior {period}
                    </span>
                  )}
                </span>
              </div>

              <div className="card kpi-card">
                <div className="kpi-head">
                  <span className="kpi-label">Transactions</span>
                  <span className="kpi-icon is-indigo">
                    <Receipt size={17} />
                  </span>
                </div>
                <strong className="kpi-value">
                  {summary?.expenseCount ?? 0}
                </strong>
                <span className="kpi-meta">
                  {selectedCategoryId ? 'Filtered view' : 'All categories'}
                </span>
              </div>

              <div className="card kpi-card">
                <div className="kpi-head">
                  <span className="kpi-label">Average</span>
                  <span className="kpi-icon is-sky">
                    <BarChart3 size={17} />
                  </span>
                </div>
                <strong className="kpi-value">
                  {formatCurrency(summary?.averageExpense ?? 0)}
                </strong>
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
                  {topCategory ? topCategory.categoryName : '—'}
                </strong>
                <span className="kpi-meta">
                  {topCategory
                    ? `${formatCurrency(topCategory.total)} · ${topCategory.percentage.toFixed(0)}%`
                    : 'No entries'}
                </span>
              </div>
            </section>

            <section className="analytics-grid">
              <TimelineChart
                timeline={summary?.timeline ?? []}
                period={period}
                label={summary?.range.label ?? ''}
                variant="expense"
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
                <div className="ledger-title-row">
                  <h2 className="card-title">Expenses</h2>
                  <span className="count-badge">{expenses.length}</span>
                </div>

                <div className="ledger-filters">
                  <div className="search-box">
                    <Search size={15} />
                    <input
                      type="search"
                      placeholder="Search..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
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

                  {hasActiveExpenseFilters && (
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={handleClearExpenseFilters}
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
                  <span className="empty-icon">
                    <Receipt size={22} />
                  </span>
                  <p>No expenses yet</p>
                  <div className="topbar-actions">
                    {hasActiveExpenseFilters && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleClearExpenseFilters}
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
          </>
        ) : (
          <>
            <section className="kpi-grid">
              <div className="card kpi-card kpi-card-primary is-income">
                <div className="kpi-head">
                  <span className="kpi-label">Total Income</span>
                  <span className="kpi-icon">
                    <Wallet size={17} />
                  </span>
                </div>
                <strong className="kpi-value">
                  {formatCurrency(currIncomeTotal)}
                </strong>
                <span className="kpi-meta">
                  {incomeDeltaPct === null ? (
                    <span>Prev: {formatCurrency(prevIncomeTotal)}</span>
                  ) : (
                    <span
                      className={`kpi-trend-pill ${
                        incomeDeltaPct >= 0 ? 'is-down' : 'is-up'
                      }`}
                    >
                      {incomeDeltaPct >= 0 ? (
                        <TrendingUp size={13} />
                      ) : (
                        <TrendingDown size={13} />
                      )}
                      {incomeDeltaPct >= 0 ? '+' : ''}
                      {incomeDeltaPct.toFixed(1)}% vs prior {period}
                    </span>
                  )}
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
                  {formatCurrency(incomeSummary?.recurringTotal ?? 0)}
                </strong>
                <span className="kpi-meta">
                  One-time: {formatCurrency(incomeSummary?.oneTimeTotal ?? 0)}
                </span>
              </div>

              <div className="card kpi-card">
                <div className="kpi-head">
                  <span className="kpi-label">Average</span>
                  <span className="kpi-icon is-sky">
                    <BarChart3 size={17} />
                  </span>
                </div>
                <strong className="kpi-value">
                  {formatCurrency(incomeSummary?.averageIncome ?? 0)}
                </strong>
                <span className="kpi-meta">
                  {incomeSummary?.incomeCount ?? 0}{' '}
                  {incomeSummary?.incomeCount === 1 ? 'entry' : 'entries'}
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
                  {topSource ? topSource.sourceName : '—'}
                </strong>
                <span className="kpi-meta">
                  {topSource
                    ? `${formatCurrency(topSource.total)} · ${topSource.percentage.toFixed(0)}%`
                    : 'No entries'}
                </span>
              </div>
            </section>

            <section className="analytics-grid">
              <TimelineChart
                timeline={incomeSummary?.timeline ?? []}
                period={period}
                label={incomeSummary?.range.label ?? ''}
                variant="income"
              />
              <IncomeSourceBreakdown
                items={incomeSummary?.bySource ?? []}
                selectedSourceId={selectedSourceId}
                onSelectSource={setSelectedSourceId}
              />
            </section>

            <section className="card ledger-card">
              <div className="ledger-header">
                <div className="ledger-title-row">
                  <h2 className="card-title">Income</h2>
                  <span className="count-badge is-income">{incomes.length}</span>
                </div>

                <div className="ledger-filters">
                  <div className="search-box">
                    <Search size={15} />
                    <input
                      type="search"
                      placeholder="Search..."
                      value={incomeSearchTerm}
                      onChange={(e) => setIncomeSearchTerm(e.target.value)}
                    />
                  </div>

                  <select
                    value={
                      selectedSourceId !== undefined
                        ? String(selectedSourceId)
                        : ''
                    }
                    onChange={(e) => {
                      const matched = incomeSources.find(
                        (s) => String(s.id) === e.target.value,
                      );
                      setSelectedSourceId(matched?.id);
                    }}
                    aria-label="Filter by income source"
                  >
                    <option value="">All Sources</option>
                    {incomeSources.map((src) => (
                      <option key={String(src.id)} value={String(src.id)}>
                        {src.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedFrequency}
                    onChange={(e) =>
                      setSelectedFrequency(
                        e.target.value as IncomeFrequency | '',
                      )
                    }
                    aria-label="Filter by frequency"
                  >
                    <option value="">All Frequencies</option>
                    <option value="one-time">One-time</option>
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                    <option value="yearly">Yearly</option>
                  </select>

                  <label className="toggle-pill">
                    <input
                      type="checkbox"
                      checked={showAllTimeIncomes}
                      onChange={(e) => setShowAllTimeIncomes(e.target.checked)}
                    />
                    <span>All time</span>
                  </label>

                  {hasActiveIncomeFilters && (
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={handleClearIncomeFilters}
                    >
                      <X size={14} />
                      Clear filters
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
                  <p>No income entries yet</p>
                  <div className="topbar-actions">
                    {hasActiveIncomeFilters && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleClearIncomeFilters}
                      >
                        <X size={16} />
                        Clear filters
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-primary btn-income"
                      onClick={() => {
                        setEditingIncome(null);
                        setIncomeModalOpen(true);
                      }}
                    >
                      <Plus size={16} />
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
                                    backgroundColor:
                                      inc.source?.color ?? '#10b981',
                                  }}
                                >
                                  <CategoryIcon
                                    icon={inc.source?.icon}
                                    size={12}
                                  />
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
                              onClick={() => {
                                setEditingIncome(inc);
                                setIncomeModalOpen(true);
                              }}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="Delete income"
                              onClick={() => void handleDeleteIncome(inc.id)}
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
          </>
        )}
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

      {incomeModalOpen && (
        <IncomeFormModal
          sources={incomeSources}
          initialIncome={editingIncome}
          onClose={() => {
            setIncomeModalOpen(false);
            setEditingIncome(null);
          }}
          onSaveIncome={handleSaveIncome}
          onQuickCreateSource={handleCreateIncomeSource}
        />
      )}

      {sourceModalOpen && (
        <IncomeSourceManagerModal
          sources={incomeSources}
          onClose={() => setSourceModalOpen(false)}
          onCreateSource={handleCreateIncomeSource}
          onDeleteSource={handleDeleteIncomeSource}
        />
      )}
    </div>
  );
}
