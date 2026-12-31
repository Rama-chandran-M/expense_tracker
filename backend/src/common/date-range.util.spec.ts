import { getPeriodRange, parseIsoDate } from './date-range.util';

describe('date-range.util', () => {
  it('computes Monday-Sunday range for week period', () => {
    const range = getPeriodRange('week', '2026-12-09');
    expect(range.startDate).toBe('2026-12-07');
    expect(range.endDate).toBe('2026-12-13');
    expect(range.buckets).toHaveLength(7);
    expect(range.buckets[0]).toEqual({ key: '2026-12-07', label: 'Mon 7' });
  });

  it('computes full month range including leap-year February', () => {
    const leap = getPeriodRange('month', '2024-02-15');
    expect(leap.startDate).toBe('2024-02-01');
    expect(leap.endDate).toBe('2024-02-29');
    expect(leap.buckets).toHaveLength(29);
  });

  it('rejects invalid calendar dates', () => {
    expect(() => parseIsoDate('2026-02-30')).toThrow('Invalid calendar date');
  });
});
