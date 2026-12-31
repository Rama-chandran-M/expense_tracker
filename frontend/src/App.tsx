import { useCallback, useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import {
  api,
  getAuthToken,
  setAuthToken,
  UnauthorizedError,
} from './api/client';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ExpensesPage } from './components/ExpensesPage';
import { HomePage } from './components/HomePage';
import { IncomeFormModal } from './components/IncomeFormModal';
import { IncomePage } from './components/IncomePage';
import { IncomeSourceManagerModal } from './components/IncomeSourceManagerModal';
import { VisualisationPage } from './components/VisualisationPage';
import type {
  AppPage,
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
import { getTodayIso } from './utils/date';
import { applyTheme, getInitialTheme, type ThemeMode } from './utils/theme';

type FilterPeriod = 'all' | ExpensePeriod;

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [activePage, setActivePage] = useState<AppPage>('home');

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Shared metadata
  const [categories, setCategories] = useState<Category[]>([]);
  const [incomeSources, setIncomeSources] = useState<IncomeSource[]>([]);

  // Home (selected date, defaults to today)
  const [homeDate, setHomeDate] = useState<string>(getTodayIso);
  const [todayExpenses, setTodayExpenses] = useState<Expense[]>([]);

  // Expenses page (defaults to All so all expenses are visible immediately)
  const [expenseFilterPeriod, setExpenseFilterPeriod] =
    useState<FilterPeriod>('all');
  const [expenseAnchorDate, setExpenseAnchorDate] =
    useState<string>(getTodayIso);
  const [expenseRangeLabel, setExpenseRangeLabel] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<
    EntityId | undefined
  >(undefined);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<
    EntityId | undefined
  >(undefined);
  const [expenseSearch, setExpenseSearch] = useState('');
  const [expenses, setExpenses] = useState<Expense[]>([]);

  // Income page (defaults to All so all income entries are visible immediately)
  const [incomeFilterPeriod, setIncomeFilterPeriod] =
    useState<FilterPeriod>('all');
  const [incomeAnchorDate, setIncomeAnchorDate] = useState<string>(getTodayIso);
  const [incomeRangeLabel, setIncomeRangeLabel] = useState<string>('');
  const [selectedSourceId, setSelectedSourceId] = useState<
    EntityId | undefined
  >(undefined);
  const [selectedFrequency, setSelectedFrequency] = useState<
    IncomeFrequency | ''
  >('');
  const [incomeSearch, setIncomeSearch] = useState('');
  const [incomes, setIncomes] = useState<Income[]>([]);

  // Visualisation page
  const [visualsPeriod, setVisualsPeriod] = useState<ExpensePeriod>('month');
  const [visualsAnchorDate, setVisualsAnchorDate] =
    useState<string>(getTodayIso);
  const [visualExpenseSummary, setVisualExpenseSummary] =
    useState<ExpenseSummary | null>(null);
  const [visualIncomeSummary, setVisualIncomeSummary] =
    useState<IncomeSummary | null>(null);

  // Modals
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = useCallback((notice?: string) => {
    setAuthToken(null);
    setUser(null);
    setActivePage('home');
    setHomeDate(getTodayIso());
    setCategories([]);
    setIncomeSources([]);
    setTodayExpenses([]);
    setExpenses([]);
    setIncomes([]);
    setVisualExpenseSummary(null);
    setVisualIncomeSummary(null);
    setExpenseFilterPeriod('all');
    setSelectedCategoryId(undefined);
    setSelectedSubcategoryId(undefined);
    setExpenseSearch('');
    setIncomeFilterPeriod('all');
    setSelectedSourceId(undefined);
    setSelectedFrequency('');
    setIncomeSearch('');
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

  const loadHomeData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [cats, weekExps] = await Promise.all([
        api.getCategories(),
        api.getExpenses({ period: 'week', date: homeDate }),
      ]);
      setCategories(cats);
      setTodayExpenses(weekExps.filter((e) => e.expenseDate === homeDate));
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSignOut(err.message);
        return;
      }
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user, homeDate, handleSignOut]);

  const loadExpensesData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [cats, exps, sum] = await Promise.all([
        api.getCategories(),
        api.getExpenses({
          period: expenseFilterPeriod,
          date: expenseFilterPeriod === 'all' ? undefined : expenseAnchorDate,
          categoryId: selectedCategoryId,
          subcategoryId: selectedSubcategoryId,
          search: expenseSearch,
        }),
        expenseFilterPeriod === 'all'
          ? Promise.resolve(null)
          : api.getSummary({
              period: expenseFilterPeriod,
              date: expenseAnchorDate,
            }),
      ]);
      setCategories(cats);
      setExpenses(exps);
      setExpenseRangeLabel(sum?.range.label ?? '');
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
    expenseFilterPeriod,
    expenseAnchorDate,
    selectedCategoryId,
    selectedSubcategoryId,
    expenseSearch,
    handleSignOut,
  ]);

  const loadIncomeData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [srcs, incs, sum] = await Promise.all([
        api.getIncomeSources(),
        api.getIncomes({
          period: incomeFilterPeriod,
          date: incomeFilterPeriod === 'all' ? undefined : incomeAnchorDate,
          sourceId: selectedSourceId,
          frequency: selectedFrequency || undefined,
          search: incomeSearch,
        }),
        incomeFilterPeriod === 'all'
          ? Promise.resolve(null)
          : api.getIncomeSummary({
              period: incomeFilterPeriod,
              date: incomeAnchorDate,
            }),
      ]);
      setIncomeSources(srcs);
      setIncomes(incs);
      setIncomeRangeLabel(sum?.range.label ?? '');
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
    incomeFilterPeriod,
    incomeAnchorDate,
    selectedSourceId,
    selectedFrequency,
    incomeSearch,
    handleSignOut,
  ]);

  const loadVisualsData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [expSum, incSum] = await Promise.all([
        api.getSummary({
          period: visualsPeriod,
          date: visualsAnchorDate,
        }),
        api.getIncomeSummary({
          period: visualsPeriod,
          date: visualsAnchorDate,
        }),
      ]);
      setVisualExpenseSummary(expSum);
      setVisualIncomeSummary(incSum);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSignOut(err.message);
        return;
      }
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user, visualsPeriod, visualsAnchorDate, handleSignOut]);

  const reloadCurrentPage = useCallback(async () => {
    if (activePage === 'home') {
      await loadHomeData();
    } else if (activePage === 'expenses') {
      await loadExpensesData();
    } else if (activePage === 'income') {
      await loadIncomeData();
    } else {
      await loadVisualsData();
    }
  }, [
    activePage,
    loadHomeData,
    loadExpensesData,
    loadIncomeData,
    loadVisualsData,
  ]);

  useEffect(() => {
    if (user) {
      void reloadCurrentPage();
    }
  }, [user, reloadCurrentPage]);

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
    await reloadCurrentPage();
  }

  async function handleDeleteExpense(id: EntityId) {
    try {
      await api.deleteExpense(id);
      await reloadCurrentPage();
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
    await reloadCurrentPage();
    return created;
  }

  async function handleDeleteCategory(id: EntityId) {
    await api.deleteCategory(id);
    if (selectedCategoryId === id) {
      setSelectedCategoryId(undefined);
      setSelectedSubcategoryId(undefined);
    }
    await reloadCurrentPage();
  }

  async function handleCreateSubcategory(
    categoryId: EntityId,
    payload: CreateSubcategoryPayload,
  ) {
    const created = await api.createSubcategory(categoryId, payload);
    await reloadCurrentPage();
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
    await reloadCurrentPage();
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
    await reloadCurrentPage();
  }

  async function handleDeleteIncome(id: EntityId) {
    try {
      await api.deleteIncome(id);
      await reloadCurrentPage();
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
    await reloadCurrentPage();
    return created;
  }

  async function handleDeleteIncomeSource(id: EntityId) {
    await api.deleteIncomeSource(id);
    if (selectedSourceId === id) {
      setSelectedSourceId(undefined);
    }
    await reloadCurrentPage();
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
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={(loggedInUser) => {
          setAuthNotice(null);
          setUser(loggedInUser);
        }}
      />
    );
  }

  return (
    <AppShell
      user={user}
      activePage={activePage}
      theme={theme}
      onToggleTheme={toggleTheme}
      onNavigate={(page) => {
        setError(null);
        setActivePage(page);
      }}
      onSignOut={() => handleSignOut()}
    >
      {error && (
        <div className="alert-error banner-error page-error-banner">
          <span>{error}</span>
          <button
            type="button"
            className="btn-link"
            onClick={() => void reloadCurrentPage()}
          >
            Retry
          </button>
        </div>
      )}

      {activePage === 'home' && (
        <HomePage
          selectedDate={homeDate}
          onChangeDate={setHomeDate}
          todayExpenses={todayExpenses}
          categories={categories}
          loading={loading}
          onSaveExpense={handleSaveExpense}
          onEditExpense={(exp) => {
            setEditingExpense(exp);
            setExpenseModalOpen(true);
          }}
          onDeleteExpense={handleDeleteExpense}
          onQuickCreateCategory={handleCreateCategory}
          onQuickCreateSubcategory={handleCreateSubcategory}
        />
      )}

      {activePage === 'expenses' && (
        <ExpensesPage
          expenses={expenses}
          categories={categories}
          loading={loading}
          filterPeriod={expenseFilterPeriod}
          anchorDate={expenseAnchorDate}
          rangeLabel={expenseRangeLabel}
          searchTerm={expenseSearch}
          selectedCategoryId={selectedCategoryId}
          selectedSubcategoryId={selectedSubcategoryId}
          onChangeFilterPeriod={setExpenseFilterPeriod}
          onChangeAnchorDate={setExpenseAnchorDate}
          onChangeSearch={setExpenseSearch}
          onSelectCategory={(catId, subId) => {
            setSelectedCategoryId(catId);
            setSelectedSubcategoryId(subId);
          }}
          onClearFilters={() => {
            setExpenseSearch('');
            setSelectedCategoryId(undefined);
            setSelectedSubcategoryId(undefined);
            setExpenseFilterPeriod('all');
          }}
          onOpenAddExpense={() => {
            setEditingExpense(null);
            setExpenseModalOpen(true);
          }}
          onEditExpense={(exp) => {
            setEditingExpense(exp);
            setExpenseModalOpen(true);
          }}
          onDeleteExpense={handleDeleteExpense}
          onOpenCategories={() => setCategoryModalOpen(true)}
        />
      )}

      {activePage === 'income' && (
        <IncomePage
          incomes={incomes}
          sources={incomeSources}
          loading={loading}
          filterPeriod={incomeFilterPeriod}
          anchorDate={incomeAnchorDate}
          rangeLabel={incomeRangeLabel}
          searchTerm={incomeSearch}
          selectedSourceId={selectedSourceId}
          selectedFrequency={selectedFrequency}
          onChangeFilterPeriod={setIncomeFilterPeriod}
          onChangeAnchorDate={setIncomeAnchorDate}
          onChangeSearch={setIncomeSearch}
          onSelectSource={setSelectedSourceId}
          onChangeFrequency={setSelectedFrequency}
          onClearFilters={() => {
            setIncomeSearch('');
            setSelectedSourceId(undefined);
            setSelectedFrequency('');
            setIncomeFilterPeriod('all');
          }}
          onOpenAddIncome={() => {
            setEditingIncome(null);
            setIncomeModalOpen(true);
          }}
          onEditIncome={(inc) => {
            setEditingIncome(inc);
            setIncomeModalOpen(true);
          }}
          onDeleteIncome={handleDeleteIncome}
          onOpenSources={() => setSourceModalOpen(true)}
        />
      )}

      {activePage === 'visuals' && (
        <VisualisationPage
          period={visualsPeriod}
          anchorDate={visualsAnchorDate}
          expenseSummary={visualExpenseSummary}
          incomeSummary={visualIncomeSummary}
          loading={loading}
          onChangePeriod={setVisualsPeriod}
          onChangeAnchorDate={setVisualsAnchorDate}
          onInspectCategory={(catId, subId) => {
            setExpenseFilterPeriod(visualsPeriod);
            setExpenseAnchorDate(visualsAnchorDate);
            setSelectedCategoryId(catId);
            setSelectedSubcategoryId(subId);
            setActivePage('expenses');
          }}
          onInspectSource={(srcId) => {
            setIncomeFilterPeriod(visualsPeriod);
            setIncomeAnchorDate(visualsAnchorDate);
            setSelectedSourceId(srcId);
            setActivePage('income');
          }}
        />
      )}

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
    </AppShell>
  );
}
