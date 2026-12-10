import { getPeriodRange, parseIsoDate } from './date-range.util';

describe('date-range.util', () => {
  it('computes Monday-Sunday range for week period', () => {
    // 2026-12-09 is a Wednesday
    const range = getPeriodRange('week', '2026-12-09');
    expect(range.startDate).toBe('2026-12-07');
    expect(range.endDate).toBe('2026-12-13');
    expect(range.previousStartDate).toBe('2026-11-30');
    expect(range.previousEndDate).toBe('2026-12-06');
    expect(range.buckets).toHaveLength(7);
    expect(range.buckets[0]).toEqual({ key: '2026-12-07', label: 'Mon 7' });
    expect(range.buckets[6]).toEqual({ key: '2026-12-13', label: 'Sun 13' });
  });

  it('computes full month range including leap-year February', () => {
    const leap = getPeriodRange('month', '2024-02-15');
    expect(leap.startDate).toBe('2024-02-01');
    expect(leap.endDate).toBe('2024-02-29');
    expect(leap.previousStartDate).toBe('2024-01-01');
    expect(leap.previousEndDate).toBe('2024-01-31');
    expect(leap.buckets).toHaveLength(29);
    expect(leap.label).toBe('February 2024');
  });

  it('computes 12 monthly buckets for year period', () => {
    const yearRange = getPeriodRange('year', '2026-12-09');
    expect(yearRange.startDate).toBe('2026-01-01');
    expect(yearRange.endDate).toBe('2026-12-31');
    expect(yearRange.previousStartDate).toBe('2025-01-01');
    expect(yearRange.previousEndDate).toBe('2025-12-31');
    expect(yearRange.buckets).toHaveLength(12);
    expect(yearRange.buckets[0]).toEqual({ key: '2026-01', label: 'Jan' });
    expect(yearRange.buckets[11]).toEqual({ key: '2026-12', label: 'Dec' });
  });

  it('rejects invalid calendar dates', () => {
    expect(() => parseIsoDate('2026-02-30')).toThrow('Invalid calendar date');
    expect(() => parseIsoDate('not-a-date')).toThrow('Invalid ISO date format');
  });
});
