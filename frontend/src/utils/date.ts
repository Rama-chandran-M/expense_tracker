import type { ExpensePeriod } from '../types/expense';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftPeriodDate(
  dateStr: string,
  period: ExpensePeriod,
  direction: -1 | 1,
): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));

  if (period === 'week') {
    dt.setUTCDate(dt.getUTCDate() + direction * 7);
  } else if (period === 'month') {
    const targetMonth = dt.getUTCMonth() + direction;
    const targetDate = new Date(Date.UTC(dt.getUTCFullYear(), targetMonth, 1));
    const maxDays = new Date(
      Date.UTC(
        targetDate.getUTCFullYear(),
        targetDate.getUTCMonth() + 1,
        0,
      ),
    ).getUTCDate();
    targetDate.setUTCDate(Math.min(d, maxDays));
    return formatUtcDate(targetDate);
  } else {
    const targetYear = dt.getUTCFullYear() + direction;
    const maxDays = new Date(Date.UTC(targetYear, m, 0)).getUTCDate();
    return formatUtcDate(
      new Date(Date.UTC(targetYear, m - 1, Math.min(d, maxDays))),
    );
  }

  return formatUtcDate(dt);
}

export function shiftFilterDate(
  dateStr: string,
  period: 'day' | ExpensePeriod,
  direction: -1 | 1,
): string {
  if (period === 'day') {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + direction);
    return formatUtcDate(dt);
  }
  return shiftPeriodDate(dateStr, period, direction);
}

function formatUtcDate(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}
