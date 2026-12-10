export type ExpensePeriod = 'week' | 'month' | 'year';

export interface TimelineBucket {
  key: string;
  label: string;
}

export interface PeriodRangeResult {
  period: ExpensePeriod;
  startDate: string;
  endDate: string;
  previousStartDate: string;
  previousEndDate: string;
  label: string;
  buckets: TimelineBucket[];
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseIsoDate(dateStr?: string): Date {
  if (!dateStr) {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid ISO date format: ${dateStr}. Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${dateStr}`);
  }
  return dt;
}

function toIso(dt: Date): string {
  return formatIsoDate(
    dt.getUTCFullYear(),
    dt.getUTCMonth() + 1,
    dt.getUTCDate(),
  );
}

function addUtcDays(dt: Date, days: number): Date {
  const copy = new Date(dt.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function daysInUtcMonth(year: number, monthIndexZeroBased: number): number {
  return new Date(Date.UTC(year, monthIndexZeroBased + 1, 0)).getUTCDate();
}

export function getPeriodRange(
  period: ExpensePeriod,
  dateStr?: string,
): PeriodRangeResult {
  const ref = parseIsoDate(dateStr);
  const year = ref.getUTCFullYear();
  const month = ref.getUTCMonth();

  if (period === 'week') {
    // Convert Sunday (0) .. Saturday (6) into Monday (0) .. Sunday (6)
    const weekdayOffset = (ref.getUTCDay() + 6) % 7;
    const start = addUtcDays(ref, -weekdayOffset);
    const end = addUtcDays(start, 6);
    const prevStart = addUtcDays(start, -7);
    const prevEnd = addUtcDays(end, -7);

    const buckets: TimelineBucket[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addUtcDays(start, i);
      buckets.push({
        key: toIso(day),
        label: `${WEEKDAY_SHORT[i]} ${day.getUTCDate()}`,
      });
    }

    const startMonth = MONTH_SHORT[start.getUTCMonth()];
    const endMonth = MONTH_SHORT[end.getUTCMonth()];
    const label =
      start.getUTCFullYear() !== end.getUTCFullYear()
        ? `${startMonth} ${start.getUTCDate()}, ${start.getUTCFullYear()} – ${endMonth} ${end.getUTCDate()}, ${end.getUTCFullYear()}`
        : start.getUTCMonth() === end.getUTCMonth()
          ? `${startMonth} ${start.getUTCDate()} – ${end.getUTCDate()}, ${end.getUTCFullYear()}`
          : `${startMonth} ${start.getUTCDate()} – ${endMonth} ${end.getUTCDate()}, ${end.getUTCFullYear()}`;

    return {
      period,
      startDate: toIso(start),
      endDate: toIso(end),
      previousStartDate: toIso(prevStart),
      previousEndDate: toIso(prevEnd),
      label,
      buckets,
    };
  }

  if (period === 'month') {
    const totalDays = daysInUtcMonth(year, month);
    const start = new Date(Date.UTC(year, month, 1));
    const end = new Date(Date.UTC(year, month, totalDays));

    const prevMonthYear = month === 0 ? year - 1 : year;
    const prevMonthIdx = month === 0 ? 11 : month - 1;
    const prevTotalDays = daysInUtcMonth(prevMonthYear, prevMonthIdx);
    const prevStart = new Date(Date.UTC(prevMonthYear, prevMonthIdx, 1));
    const prevEnd = new Date(Date.UTC(prevMonthYear, prevMonthIdx, prevTotalDays));

    const buckets: TimelineBucket[] = [];
    for (let d = 1; d <= totalDays; d++) {
      buckets.push({
        key: formatIsoDate(year, month + 1, d),
        label: String(d),
      });
    }

    return {
      period,
      startDate: toIso(start),
      endDate: toIso(end),
      previousStartDate: toIso(prevStart),
      previousEndDate: toIso(prevEnd),
      label: `${MONTH_LONG[month]} ${year}`,
      buckets,
    };
  }

  // year
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year, 11, 31));
  const prevStart = new Date(Date.UTC(year - 1, 0, 1));
  const prevEnd = new Date(Date.UTC(year - 1, 11, 31));

  const buckets: TimelineBucket[] = MONTH_SHORT.map((mLabel, idx) => ({
    key: `${year}-${pad2(idx + 1)}`,
    label: mLabel,
  }));

  return {
    period,
    startDate: toIso(start),
    endDate: toIso(end),
    previousStartDate: toIso(prevStart),
    previousEndDate: toIso(prevEnd),
    label: String(year),
    buckets,
  };
}
