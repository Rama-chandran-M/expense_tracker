import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import type {
  CreateIncomePayload,
  CreateIncomeSourcePayload,
  EntityId,
  Income,
  IncomeFrequency,
  IncomeSource,
} from '../types/expense';
import { getTodayIso } from '../utils/date';
import { INCOME_COLORS } from './CategoryIcon';

interface IncomeFormModalProps {
  sources: IncomeSource[];
  initialIncome?: Income | null;
  onClose: () => void;
  onSaveIncome: (
    payload: CreateIncomePayload,
    incomeId?: EntityId,
  ) => Promise<void>;
  onQuickCreateSource: (
    payload: CreateIncomeSourcePayload,
  ) => Promise<IncomeSource>;
}

const FREQUENCY_OPTIONS: Array<{ value: IncomeFrequency; label: string }> = [
  { value: 'one-time', label: 'One-time' },
  { value: 'monthly', label: 'Monthly (Recurring)' },
  { value: 'weekly', label: 'Weekly (Recurring)' },
  { value: 'yearly', label: 'Yearly (Recurring)' },
];

export function IncomeFormModal({
  sources,
  initialIncome,
  onClose,
  onSaveIncome,
  onQuickCreateSource,
}: IncomeFormModalProps) {
  const [title, setTitle] = useState(initialIncome?.title ?? '');
  const [amount, setAmount] = useState(
    initialIncome ? String(initialIncome.amount) : '',
  );
  const [incomeDate, setIncomeDate] = useState(
    initialIncome?.incomeDate ?? getTodayIso(),
  );
  const [sourceId, setSourceId] = useState<EntityId | ''>(
    initialIncome?.sourceId ?? sources[0]?.id ?? '',
  );
  const [frequency, setFrequency] = useState<IncomeFrequency>(
    initialIncome?.frequency ?? 'one-time',
  );
  const [notes, setNotes] = useState(initialIncome?.notes ?? '');

  const [showInlineSource, setShowInlineSource] = useState(
    sources.length === 0,
  );
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceColor, setNewSourceColor] = useState(INCOME_COLORS[0]);
  const [creatingSource, setCreatingSource] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleQuickSourceCreate() {
    if (!newSourceName.trim()) {
      setError('Enter an income source name first.');
      return;
    }
    setError(null);
    setCreatingSource(true);
    try {
      const created = await onQuickCreateSource({
        name: newSourceName.trim(),
        color: newSourceColor,
        icon: 'coins',
      });
      setSourceId(created.id);
      setNewSourceName('');
      setShowInlineSource(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreatingSource(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim()) {
      setError('Please enter an income title.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!sourceId) {
      setError('Please select or create an income source.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSaveIncome(
        {
          title: title.trim(),
          amount: Math.round(numericAmount * 100) / 100,
          incomeDate,
          sourceId,
          frequency,
          notes: notes.trim() || undefined,
        },
        initialIncome?.id,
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
          <h3>{initialIncome ? 'Edit Income' : 'Add Income'}</h3>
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
              placeholder="e.g. Monthly Salary, Freelance Invoice"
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
                value={incomeDate}
                onChange={(e) => setIncomeDate(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="field">
            <div className="field-label-row">
              <span>Income Source</span>
              <button
                type="button"
                className="btn-link"
                onClick={() => setShowInlineSource((v) => !v)}
              >
                <Plus size={14} />
                {showInlineSource ? 'Cancel new source' : 'New source'}
              </button>
            </div>

            <select
              value={String(sourceId)}
              onChange={(e) => {
                const matched = sources.find(
                  (s) => String(s.id) === e.target.value,
                );
                if (matched) setSourceId(matched.id);
              }}
              required
            >
              <option value="" disabled>
                Select an income source
              </option>
              {sources.map((src) => (
                <option key={String(src.id)} value={String(src.id)}>
                  {src.name}
                </option>
              ))}
            </select>

            {showInlineSource && (
              <div className="inline-category-box">
                <input
                  type="text"
                  placeholder="New income source name"
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  maxLength={80}
                />
                <div className="color-swatches">
                  {INCOME_COLORS.slice(0, 6).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`swatch ${newSourceColor === c ? 'is-active' : ''}`}
                      style={{ backgroundColor: c }}
                      onClick={() => setNewSourceColor(c)}
                      aria-label={`Select color ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={creatingSource}
                  onClick={handleQuickSourceCreate}
                >
                  {creatingSource ? 'Creating...' : 'Create & Select'}
                </button>
              </div>
            )}
          </div>

          <label className="field">
            <span>Frequency</span>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as IncomeFrequency)}
            >
              {FREQUENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Notes (optional)</span>
            <textarea
              rows={2}
              placeholder="Client, employer, bank account, or reference..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary btn-income"
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : initialIncome
                  ? 'Save Changes'
                  : 'Add Income'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
