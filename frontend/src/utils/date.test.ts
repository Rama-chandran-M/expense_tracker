import { describe, expect, it } from 'vitest';
import { formatCurrency, shiftPeriodDate } from './date';

describe('shiftPeriodDate', () => {
  it('shifts by 7 days for week period', () => {
    expect(shiftPeriodDate('2026-12-09', 'week', -1)).toBe('2026-12-02');
    expect(shiftPeriodDate('2026-12-09', 'week', 1)).toBe('2026-12-16');
  });

  it('clamps end-of-month days when shifting months', () => {
    expect(shiftPeriodDate('2026-01-31', 'month', 1)).toBe('2026-02-28');
    expect(shiftPeriodDate('2024-01-31', 'month', 1)).toBe('2024-02-29');
  });

  it('shifts years cleanly including leap day', () => {
    expect(shiftPeriodDate('2024-02-29', 'year', 1)).toBe('2025-02-28');
    expect(shiftPeriodDate('2026-12-09', 'year', -1)).toBe('2025-12-09');
  });

  it('formats amounts in Indian Rupees', () => {
    expect(formatCurrency(1250)).toBe('₹1,250.00');
  });
});
