import { useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  Category,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateSubcategoryPayload,
  EntityId,
  Expense,
  Subcategory,
} from '../types/expense';
import { formatCurrency, formatDisplayDate, getTodayIso } from '../utils/date';
import { CATEGORY_COLORS, CategoryIcon } from './CategoryIcon';

interface HomePageProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  todayExpenses: Expense[];
  categories: Category[];
  loading: boolean;
  onSaveExpense: (
    payload: CreateExpensePayload,
    expenseId?: EntityId,
  ) => Promise<void>;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: EntityId) => Promise<void>;
  onQuickCreateCategory: (payload: CreateCategoryPayload) => Promise<Category>;
  onQuickCreateSubcategory: (
    categoryId: EntityId,
    payload: CreateSubcategoryPayload,
  ) => Promise<Subcategory>;
}

export function HomePage({
  selectedDate,
  onChangeDate,
  todayExpenses,
  categories,
  loading,
  onSaveExpense,
  onEditExpense,
  onDeleteExpense,
  onQuickCreateCategory,
  onQuickCreateSubcategory,
}: HomePageProps) {
  const today = getTodayIso();
  const isToday = selectedDate === today;
  const [y, m, d] = selectedDate.split('-').map(Number);
  const selectedDateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<EntityId | ''>('');
  const [subcategoryId, setSubcategoryId] = useState<EntityId | ''>('');
  const [notes, setNotes] = useState('');

  const [showInlineCat, setShowInlineCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[6]);
  const [creatingCat, setCreatingCat] = useState(false);

  const [showInlineSub, setShowInlineSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [creatingSub, setCreatingSub] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const availableSubcategories = selectedCategory?.subcategories ?? [];

  useEffect(() => {
    if (!selectedCategory) return;
    if (
      subcategoryId !== '' &&
      !selectedCategory.subcategories.some((s) => s.id === subcategoryId)
    ) {
      setSubcategoryId('');
    }
  }, [selectedCategory, subcategoryId]);

  function handleCategoryChange(nextCategoryId: EntityId) {
    setCategoryId(nextCategoryId);
    setSubcategoryId('');
    setShowInlineSub(false);
  }

  async function handleQuickCategoryCreate() {
    if (!newCatName.trim()) {
      setError('Enter a category name.');
      return;
    }
    setError(null);
    setCreatingCat(true);
    try {
      const created = await onQuickCreateCategory({
        name: newCatName.trim(),
        color: newCatColor,
        icon: 'tag',
      });
      setCategoryId(created.id);
      setSubcategoryId(created.subcategories?.[0]?.id ?? '');
      setNewCatName('');
      setShowInlineCat(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreatingCat(false);
    }
  }

  async function handleQuickSubcategoryCreate() {
    if (!categoryId) {
      setError('Select a category first.');
      return;
    }
    if (!newSubName.trim()) {
      setError('Enter a subcategory name.');
      return;
    }
    setError(null);
    setCreatingSub(true);
    try {
      const created = await onQuickCreateSubcategory(categoryId, {
        name: newSubName.trim(),
      });
      setSubcategoryId(created.id);
      setNewSubName('');
      setShowInlineSub(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreatingSub(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim()) {
      setError('Enter an expense title.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid positive amount.');
      return;
    }
    if (!categoryId) {
      setError('Select or create a category.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSaveExpense({
        title: title.trim(),
        amount: Math.round(numericAmount * 100) / 100,
        expenseDate: selectedDate,
        categoryId,
        subcategoryId: subcategoryId === '' ? undefined : subcategoryId,
        notes: notes.trim() || undefined,
      });
      setTitle('');
      setAmount('');
      setCategoryId('');
      setSubcategoryId('');
      setNotes('');
      setShowInlineCat(false);
      setShowInlineSub(false);
      onChangeDate(today);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2200);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const todayTotal = todayExpenses.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="page-stack">
      <div className="page-toolbar">
        <p className="page-subtitle">{selectedDateLabel}</p>

        <div className="today-total-pill">
          <span className="today-total-icon">
            <Wallet size={17} />
          </span>
          <div>
            <span>
              {isToday ? 'Spent Today' : `Spent · ${formatDisplayDate(selectedDate)}`}
            </span>
            <strong>{formatCurrency(todayTotal)}</strong>
          </div>
        </div>
      </div>

      <div className="home-grid">
        {/* Quick Add Expense Form */}
        <section className="card home-add-card">
          <div className="card-header home-add-header">
            <div>
              <h3 className="card-title">Add Expense</h3>
              <p className="card-subtitle home-date-subtitle">
                <span>
                  {isToday ? `Today (${selectedDate})` : selectedDate}
                </span>
                {!isToday && (
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => onChangeDate(today)}
                  >
                    Today
                  </button>
                )}
              </p>
            </div>

            <div className="home-add-header-actions">
              {savedNotice && (
                <span className="saved-pill">
                  <Check size={13} />
                  Added
                </span>
              )}
              <label
                className={`icon-btn home-date-btn ${!isToday ? 'is-custom' : ''}`}
                title="Change expense date"
              >
                <Calendar size={18} />
                <input
                  type="date"
                  className="home-date-native-input"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) onChangeDate(e.target.value);
                  }}
                  aria-label="Select expense date"
                />
              </label>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="modal-form">
            {error && <div className="alert-error">{error}</div>}

            <div className="field-row home-title-amount">
              <label className="field">
                <span>Title</span>
                <input
                  type="text"
                  placeholder="e.g. Petrol, Lunch, Groceries"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={160}
                  required
                />
              </label>

              <label className="field">
                <span>Amount (₹)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </label>
            </div>

            <div className="field-row">
              <div className="field">
                <div className="field-label-row">
                  <span>Category</span>
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => setShowInlineCat((v) => !v)}
                  >
                    <Plus size={13} />
                    {showInlineCat ? 'Cancel' : 'New'}
                  </button>
                </div>

                <select
                  value={String(categoryId)}
                  onChange={(e) => {
                    const matched = categories.find(
                      (c) => String(c.id) === e.target.value,
                    );
                    if (matched) {
                      handleCategoryChange(matched.id);
                    } else {
                      setCategoryId('');
                      setSubcategoryId('');
                      setShowInlineSub(false);
                    }
                  }}
                  required
                >
                  <option value="">Select category</option>
                  {categories.map((cat) => (
                    <option key={String(cat.id)} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <div className="field-label-row">
                  <span>Subcategory</span>
                  {Boolean(categoryId) && (
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => setShowInlineSub((v) => !v)}
                    >
                      <Plus size={13} />
                      {showInlineSub ? 'Cancel' : 'New'}
                    </button>
                  )}
                </div>

                <select
                  value={String(subcategoryId)}
                  onChange={(e) => {
                    const matched = availableSubcategories.find(
                      (s) => String(s.id) === e.target.value,
                    );
                    setSubcategoryId(matched ? matched.id : '');
                  }}
                  disabled={!categoryId}
                >
                  <option value="">
                    {!categoryId
                      ? 'Select category first'
                      : availableSubcategories.length > 0
                        ? 'Select subcategory'
                        : 'None / General'}
                  </option>
                  {availableSubcategories.map((sub) => (
                    <option key={String(sub.id)} value={String(sub.id)}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {showInlineCat && (
              <div className="inline-category-box">
                <input
                  type="text"
                  placeholder="New category name"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  maxLength={80}
                />
                <div className="color-swatches">
                  {CATEGORY_COLORS.slice(0, 6).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`swatch ${newCatColor === c ? 'is-active' : ''}`}
                      style={{ backgroundColor: c }}
                      onClick={() => setNewCatColor(c)}
                      aria-label={`Select color ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={creatingCat}
                  onClick={handleQuickCategoryCreate}
                >
                  {creatingCat ? 'Creating...' : 'Create & Select'}
                </button>
              </div>
            )}

            {showInlineSub && (
              <div className="inline-category-box">
                <input
                  type="text"
                  placeholder={`New subcategory under ${selectedCategory?.name ?? 'category'}`}
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  maxLength={80}
                />
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={creatingSub}
                  onClick={handleQuickSubcategoryCreate}
                >
                  {creatingSub ? 'Adding...' : 'Add & Select'}
                </button>
              </div>
            )}

            <label className="field">
              <span>Notes (optional)</span>
              <input
                type="text"
                placeholder="Merchant or payment details"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={1000}
              />
            </label>

            <button
              type="submit"
              className="btn-primary home-submit-btn"
              disabled={submitting}
            >
              <Plus size={17} />
              {submitting ? 'Adding...' : 'Add Expense'}
            </button>
          </form>
        </section>

        {/* Today's Expenses Only */}
        <section className="card home-list-card">
          <div className="card-header">
            <div className="ledger-title-row">
              <h3 className="card-title">
                {isToday
                  ? "Today's Expenses"
                  : `Expenses · ${formatDisplayDate(selectedDate)}`}
              </h3>
              <span className="count-badge">{todayExpenses.length}</span>
            </div>
          </div>

          {loading && todayExpenses.length === 0 ? (
            <div className="empty-ledger">Loading expenses...</div>
          ) : todayExpenses.length === 0 ? (
            <div className="empty-ledger">
              <span className="empty-icon">
                <Receipt size={22} />
              </span>
              <p>
                {isToday
                  ? 'No expenses logged today'
                  : `No expenses on ${formatDisplayDate(selectedDate)}`}
              </p>
            </div>
          ) : (
            <ul className="today-expense-list">
              {todayExpenses.map((exp) => (
                <li key={String(exp.id)} className="today-expense-row">
                  <span
                    className="today-expense-icon"
                    style={{
                      backgroundColor: `${exp.category?.color ?? '#6366f1'}18`,
                      color: exp.category?.color ?? '#6366f1',
                    }}
                  >
                    <CategoryIcon icon={exp.category?.icon} size={17} />
                  </span>

                  <div className="today-expense-info">
                    <strong>{exp.title}</strong>
                    <div className="today-expense-tags">
                      <span>{exp.category?.name ?? 'Uncategorized'}</span>
                      {exp.subcategory && (
                        <>
                          <span className="tag-dot">·</span>
                          <span>{exp.subcategory.name}</span>
                        </>
                      )}
                    </div>
                    {exp.notes && (
                      <p className="today-expense-notes">{exp.notes}</p>
                    )}
                  </div>

                  <div className="today-expense-right">
                    <strong className="today-expense-amount">
                      {formatCurrency(exp.amount)}
                    </strong>
                    <div className="today-expense-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit expense"
                        onClick={() => onEditExpense(exp)}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Delete expense"
                        onClick={() => void onDeleteExpense(exp.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
