import { useEffect, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import type {
  Category,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateSubcategoryPayload,
  EntityId,
  Expense,
  Subcategory,
} from '../types/expense';
import { getTodayIso } from '../utils/date';
import { CATEGORY_COLORS } from './CategoryIcon';

interface ExpenseFormModalProps {
  categories: Category[];
  initialExpense?: Expense | null;
  onClose: () => void;
  onSaveExpense: (
    payload: CreateExpensePayload,
    expenseId?: EntityId,
  ) => Promise<void>;
  onQuickCreateCategory: (payload: CreateCategoryPayload) => Promise<Category>;
  onQuickCreateSubcategory: (
    categoryId: EntityId,
    payload: CreateSubcategoryPayload,
  ) => Promise<Subcategory>;
}

export function ExpenseFormModal({
  categories,
  initialExpense,
  onClose,
  onSaveExpense,
  onQuickCreateCategory,
  onQuickCreateSubcategory,
}: ExpenseFormModalProps) {
  const [title, setTitle] = useState(initialExpense?.title ?? '');
  const [amount, setAmount] = useState(
    initialExpense ? String(initialExpense.amount) : '',
  );
  const [expenseDate, setExpenseDate] = useState(
    initialExpense?.expenseDate ?? getTodayIso(),
  );
  const [categoryId, setCategoryId] = useState<EntityId | ''>(
    initialExpense?.categoryId ?? categories[0]?.id ?? '',
  );
  const [subcategoryId, setSubcategoryId] = useState<EntityId | ''>(
    initialExpense?.subcategoryId ??
      categories[0]?.subcategories?.[0]?.id ??
      '',
  );
  const [notes, setNotes] = useState(initialExpense?.notes ?? '');

  const [showInlineCat, setShowInlineCat] = useState(categories.length === 0);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[6]);
  const [creatingCat, setCreatingCat] = useState(false);

  const [showInlineSub, setShowInlineSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [creatingSub, setCreatingSub] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const availableSubcategories = selectedCategory?.subcategories ?? [];

  useEffect(() => {
    if (!selectedCategory) return;
    if (
      subcategoryId !== '' &&
      !selectedCategory.subcategories.some((s) => s.id === subcategoryId)
    ) {
      setSubcategoryId(selectedCategory.subcategories[0]?.id ?? '');
    }
  }, [selectedCategory, subcategoryId]);

  function handleCategoryChange(nextCategoryId: EntityId) {
    setCategoryId(nextCategoryId);
    const nextCat = categories.find((c) => c.id === nextCategoryId);
    setSubcategoryId(nextCat?.subcategories?.[0]?.id ?? '');
    setShowInlineSub(false);
  }

  async function handleQuickCategoryCreate() {
    if (!newCatName.trim()) {
      setError('Enter a category name first.');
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
      setError('Enter a subcategory name first.');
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
      setError('Please enter an expense title.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!categoryId) {
      setError('Please select or create a category.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSaveExpense(
        {
          title: title.trim(),
          amount: Math.round(numericAmount * 100) / 100,
          expenseDate,
          categoryId,
          subcategoryId:
            subcategoryId === ''
              ? initialExpense
                ? null
                : undefined
              : subcategoryId,
          notes: notes.trim() || undefined,
        },
        initialExpense?.id,
      );
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-panel">
        <div className="modal-header">
          <h3>{initialExpense ? 'Edit Expense' : 'Add New Expense'}</h3>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <div className="alert-error">{error}</div>}

          <label className="field">
            <span>Title</span>
            <input
              type="text"
              placeholder="e.g. Petrol refill, Evening snacks, Movie ticket"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              required
              autoFocus
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>Amount (₹)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span>Date</span>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="field">
            <div className="field-label-row">
              <span>Category</span>
              <button
                type="button"
                className="btn-link"
                onClick={() => setShowInlineCat((v) => !v)}
              >
                <Plus size={14} />
                {showInlineCat ? 'Cancel new category' : 'New category'}
              </button>
            </div>

            <select
              value={String(categoryId)}
              onChange={(e) => {
                const matched = categories.find(
                  (c) => String(c.id) === e.target.value,
                );
                if (matched) handleCategoryChange(matched.id);
              }}
              required
            >
              <option value="" disabled>
                Select a category
              </option>
              {categories.map((cat) => (
                <option key={String(cat.id)} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>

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
                  <Plus size={14} />
                  {showInlineSub
                    ? 'Cancel new subcategory'
                    : 'New subcategory'}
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
                {availableSubcategories.length > 0
                  ? 'None / General'
                  : 'No subcategories yet'}
              </option>
              {availableSubcategories.map((sub) => (
                <option key={String(sub.id)} value={String(sub.id)}>
                  {sub.name}
                </option>
              ))}
            </select>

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
          </div>

          <label className="field">
            <span>Notes (optional)</span>
            <textarea
              rows={2}
              placeholder="Merchant, payment method, or details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting
                ? 'Saving...'
                : initialExpense
                  ? 'Save Changes'
                  : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
