import { useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import type {
  CreateIncomeSourcePayload,
  EntityId,
  IncomeSource,
} from '../types/expense';
import { CategoryIcon, INCOME_COLORS, INCOME_ICONS } from './CategoryIcon';

interface IncomeSourceManagerModalProps {
  sources: IncomeSource[];
  onClose: () => void;
  onCreateSource: (
    payload: CreateIncomeSourcePayload,
  ) => Promise<IncomeSource>;
  onDeleteSource: (id: EntityId) => Promise<void>;
}

export function IncomeSourceManagerModal({
  sources,
  onClose,
  onCreateSource,
  onDeleteSource,
}: IncomeSourceManagerModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(INCOME_COLORS[0]);
  const [icon, setIcon] = useState<string>('coins');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Income source name is required.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onCreateSource({ name: name.trim(), color, icon });
      setName('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: EntityId) {
    setError(null);
    try {
      await onDeleteSource(id);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-panel">
        <div className="modal-header">
          <h3>Manage Income Sources</h3>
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

          <label className="field">
            <span>New Income Source</span>
            <input
              type="text"
              placeholder="e.g. Consulting, Dividends, Side Project"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              autoFocus
            />
          </label>

          <div className="field">
            <span>Color</span>
            <div className="color-swatches">
              {INCOME_COLORS.map((c) => (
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
              {INCOME_ICONS.map((item) => (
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

          <button
            type="submit"
            className="btn-primary btn-income"
            disabled={submitting}
          >
            {submitting ? 'Creating...' : 'Create Income Source'}
          </button>
        </form>

        <div className="category-existing">
          <h4>Income Sources ({sources.length})</h4>
          <div className="category-cards-list">
            {sources.map((src) => (
              <div key={String(src.id)} className="category-manage-card">
                <div className="category-manage-top">
                  <span className="category-chip-info">
                    <span
                      className="cat-dot"
                      style={{ backgroundColor: src.color }}
                    >
                      <CategoryIcon icon={src.icon} size={13} />
                    </span>
                    <span>{src.name}</span>
                    {src.isDefault && <span className="default-tag">Default</span>}
                  </span>
                  {!src.isDefault && (
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => void handleDelete(src.id)}
                      title="Delete income source (only if unused)"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
