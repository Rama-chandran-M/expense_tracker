import type { CategoryBreakdownItem, EntityId } from '../types/expense';
import { formatCurrency } from '../utils/date';
import { CategoryIcon } from './CategoryIcon';

interface CategoryBreakdownProps {
  items: CategoryBreakdownItem[];
  selectedCategoryId?: EntityId;
  selectedSubcategoryId?: EntityId;
  onSelectCategory: (categoryId?: EntityId, subcategoryId?: EntityId) => void;
}

export function CategoryBreakdown({
  items,
  selectedCategoryId,
  selectedSubcategoryId,
  onSelectCategory,
}: CategoryBreakdownProps) {
  return (
    <section className="card breakdown-card">
      <div className="card-header">
        <div>
          <h2 className="card-title">By Category & Subcategory</h2>
          <p className="card-subtitle">
            Click a category or subcategory to filter
          </p>
        </div>
        {selectedCategoryId !== undefined && (
          <button
            type="button"
            className="btn-link"
            onClick={() => onSelectCategory(undefined, undefined)}
          >
            Clear filter
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="empty-breakdown">
          No category spending in this period.
        </div>
      ) : (
        <div className="breakdown-list">
          {items.map((item) => {
            const isSelected =
              selectedCategoryId === item.categoryId &&
              selectedSubcategoryId === undefined;
            return (
              <div
                key={item.categoryId}
                className={`breakdown-item ${
                  selectedCategoryId === item.categoryId ? 'is-selected' : ''
                }`}
              >
                <button
                  type="button"
                  className="breakdown-main-btn"
                  onClick={() =>
                    onSelectCategory(
                      isSelected ? undefined : item.categoryId,
                      undefined,
                    )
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
                      <span>{item.categoryName}</span>
                      <span className="breakdown-count">({item.count})</span>
                    </span>
                    <span className="breakdown-amount">
                      {formatCurrency(item.total)}{' '}
                      <span className="breakdown-pct">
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

                {item.subcategories.length > 0 && (
                  <div className="breakdown-sublist">
                    {item.subcategories.map((sub) => {
                      const isSubSelected =
                        selectedCategoryId === item.categoryId &&
                        selectedSubcategoryId !== undefined &&
                        selectedSubcategoryId === sub.subcategoryId;
                      return (
                        <button
                          key={sub.subcategoryId ?? 'general'}
                          type="button"
                          className={`breakdown-subchip ${
                            isSubSelected ? 'is-selected' : ''
                          }`}
                          disabled={sub.subcategoryId === null}
                          onClick={() => {
                            if (sub.subcategoryId === null) return;
                            onSelectCategory(
                              item.categoryId,
                              isSubSelected ? undefined : sub.subcategoryId,
                            );
                          }}
                        >
                          <span>{sub.subcategoryName}</span>
                          <strong>{formatCurrency(sub.total)}</strong>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
