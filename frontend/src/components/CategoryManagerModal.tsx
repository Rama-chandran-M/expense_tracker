import { useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  Category,
  CreateCategoryPayload,
  CreateSubcategoryPayload,
  EntityId,
  Subcategory,
} from '../types/expense';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CategoryIcon,
} from './CategoryIcon';

interface CategoryManagerModalProps {
  categories: Category[];
  onClose: () => void;
  onCreateCategory: (payload: CreateCategoryPayload) => Promise<Category>;
  onDeleteCategory: (id: EntityId) => Promise<void>;
  onCreateSubcategory: (
    categoryId: EntityId,
    payload: CreateSubcategoryPayload,
  ) => Promise<Subcategory>;
  onDeleteSubcategory: (
    categoryId: EntityId,
    subcategoryId: EntityId,
  ) => Promise<void>;
}

export function CategoryManagerModal({
  categories,
  onClose,
  onCreateCategory,
  onDeleteCategory,
  onCreateSubcategory,
  onDeleteSubcategory,
}: CategoryManagerModalProps) {
  const [name, setName] = useState('');
  const [subcategoriesInput, setSubcategoriesInput] = useState('');
  const [color, setColor] = useState(CATEGORY_COLORS[6]);
  const [icon, setIcon] = useState<string>('tag');
  const [submitting, setSubmitting] = useState(false);

  const [subDrafts, setSubDrafts] = useState<Record<string, string>>({});
  const [addingSubFor, setAddingSubFor] = useState<EntityId | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Category name is required.');
      return;
    }
    const parsedSubs = subcategoriesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setError(null);
    setSubmitting(true);
    try {
      await onCreateCategory({
        name: name.trim(),
        color,
        icon,
        subcategories: parsedSubs.length > 0 ? parsedSubs : undefined,
      });
      setName('');
      setSubcategoriesInput('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: EntityId) {
    setError(null);
    try {
      await onDeleteCategory(id);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleAddSubcategory(categoryId: EntityId) {
    const key = String(categoryId);
    const draft = (subDrafts[key] ?? '').trim();
    if (!draft) {
      setError('Enter a subcategory name.');
      return;
    }
    setError(null);
    setAddingSubFor(categoryId);
    try {
      await onCreateSubcategory(categoryId, { name: draft });
      setSubDrafts((prev) => ({ ...prev, [key]: '' }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAddingSubFor(null);
    }
  }

  async function handleDeleteSubcategory(
    categoryId: EntityId,
    subcategoryId: EntityId,
  ) {
    setError(null);
    try {
      await onDeleteSubcategory(categoryId, subcategoryId);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-panel modal-panel-wide">
        <div className="modal-header">
          <h3>Manage Categories & Subcategories</h3>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleCreate} className="modal-form">
          {error && <div className="alert-error">{error}</div>}

          <div className="field-row">
            <label className="field">
              <span>New Category Name</span>
              <input
                type="text"
                placeholder="e.g. Bike, Subscriptions, Travel"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                required
                autoFocus
              />
            </label>

            <label className="field">
              <span>Initial Subcategories (optional)</span>
              <input
                type="text"
                placeholder="e.g. Petrol, Insurance, Others"
                value={subcategoriesInput}
                onChange={(e) => setSubcategoriesInput(e.target.value)}
              />
            </label>
          </div>

          <div className="field">
            <span>Color</span>
            <div className="color-swatches">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`swatch ${color === c ? 'is-active' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <span>Icon</span>
            <div className="icon-picker">
              {CATEGORY_ICONS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`icon-choice ${icon === item.key ? 'is-active' : ''}`}
                  onClick={() => setIcon(item.key)}
                  title={item.label}
                >
                  <CategoryIcon icon={item.key} size={16} />
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create Category'}
          </button>
        </form>

        <div className="category-existing">
          <h4>Categories & Subcategories ({categories.length})</h4>
          <div className="category-cards-list">
            {categories.map((cat) => (
              <div key={cat.id} className="category-manage-card">
                <div className="category-manage-top">
                  <span className="category-chip-info">
                    <span
                      className="cat-dot"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon icon={cat.icon} size={13} />
                    </span>
                    <span>{cat.name}</span>
                    {cat.isDefault && <span className="default-tag">Default</span>}
                  </span>
                  {!cat.isDefault && (
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => handleDelete(cat.id)}
                      title="Delete category (only if unused)"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <div className="subcat-pills">
                  {(cat.subcategories ?? []).length === 0 ? (
                    <span className="subcat-empty">No subcategories yet</span>
                  ) : (
                    cat.subcategories.map((sub) => (
                      <span key={sub.id} className="subcat-chip">
                        <span>{sub.name}</span>
                        {!sub.isDefault && (
                          <button
                            type="button"
                            className="subcat-remove"
                            onClick={() =>
                              handleDeleteSubcategory(cat.id, sub.id)
                            }
                            title={`Delete ${sub.name} (only if unused)`}
                            aria-label={`Delete ${sub.name}`}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </span>
                    ))
                  )}
                </div>

                <div className="subcat-add-row">
                  <input
                    type="text"
                    placeholder={`Add subcategory to ${cat.name}...`}
                    value={subDrafts[String(cat.id)] ?? ''}
                    onChange={(e) =>
                      setSubDrafts((prev) => ({
                        ...prev,
                        [String(cat.id)]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleAddSubcategory(cat.id);
                      }
                    }}
                    maxLength={80}
                  />
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled={addingSubFor === cat.id}
                    onClick={() => void handleAddSubcategory(cat.id)}
                  >
                    <Plus size={13} />
                    {addingSubFor === cat.id ? 'Adding...' : 'Add'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
