import type { EntityId, IncomeSourceBreakdownItem } from '../types/expense';
import { formatCurrency } from '../utils/date';
import { CategoryIcon } from './CategoryIcon';

interface IncomeSourceBreakdownProps {
  items: IncomeSourceBreakdownItem[];
  selectedSourceId?: EntityId;
  onSelectSource: (sourceId?: EntityId) => void;
}

export function IncomeSourceBreakdown({
  items,
  selectedSourceId,
  onSelectSource,
}: IncomeSourceBreakdownProps) {
  return (
    <section className="card breakdown-card">
      <div className="card-header">
        <div className="ledger-title-row">
          <h2 className="card-title">Income Sources</h2>
          <span className="count-badge is-income">{items.length}</span>
        </div>
        {selectedSourceId !== undefined && (
          <button
            type="button"
            className="btn-link"
            onClick={() => onSelectSource(undefined)}
          >
            Clear
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="empty-breakdown">No income yet.</div>
      ) : (
        <div className="breakdown-list">
          {items.map((item) => {
            const isSelected = selectedSourceId === item.sourceId;
            return (
              <div
                key={String(item.sourceId)}
                className={`breakdown-item is-income ${isSelected ? 'is-selected' : ''}`}
              >
                <button
                  type="button"
                  className="breakdown-main-btn"
                  onClick={() =>
                    onSelectSource(isSelected ? undefined : item.sourceId)
                  }
                >
                  <div className="breakdown-row">
                    <span className="breakdown-name">
                      <span
                        className="cat-dot"
                        style={{ backgroundColor: item.color }}
                      >
                        <CategoryIcon icon={item.icon} size={13} />
                      </span>
                      <span>{item.sourceName}</span>
                      <span className="breakdown-count">({item.count})</span>
                    </span>
                    <span className="breakdown-amount">
                      {formatCurrency(item.total)}
                      <span className="breakdown-pct-pill is-income">
                        {item.percentage.toFixed(0)}%
                      </span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(item.percentage, 100)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
