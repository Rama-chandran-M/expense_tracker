import type {
  CategoryBreakdownItem,
  Expense,
  ExpenseSummary,
  FilterPeriod,
  Income,
  IncomeSourceBreakdownItem,
  IncomeSummary,
  TimelinePoint,
} from '../types/expense';

export function getBucketKey(
  dateStr: string,
  granularity: FilterPeriod,
): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (granularity === 'day') {
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (granularity === 'week') {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const day = dt.getUTCDay(); // 0=Sun, 1=Mon...6=Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    dt.setUTCDate(dt.getUTCDate() + diffToMonday);
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  }
  if (granularity === 'year') {
    return String(y);
  }
  // 'month' or 'all' -> monthly bucket
  return `${y}-${String(m).padStart(2, '0')}`;
}

function formatBucketLabel(
  bucketKey: string,
  granularity: FilterPeriod,
): string {
  if (granularity === 'year') {
    return bucketKey;
  }
  if (granularity === 'month' || granularity === 'all') {
    const [y, m] = bucketKey.split('-').map(Number);
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      year: '2-digit',
    }).format(new Date(y, m - 1, 1));
  }
  // 'day' or 'week' (bucketKey is YYYY-MM-DD, week start Monday for 'week')
  const [y, m, d] = bucketKey.split('-').map(Number);
  const formatted = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(new Date(y, m - 1, d));
  return granularity === 'week' ? `Wk ${formatted}` : formatted;
}

export function buildSeriesTimeline(
  entries: Array<{ date: string; amount: number }>,
  granularity: FilterPeriod,
): TimelinePoint[] {
  const map = new Map<string, TimelinePoint>();
  for (const entry of entries) {
    const key = getBucketKey(entry.date, granularity);
    const existing = map.get(key) ?? {
      key,
      label: formatBucketLabel(key, granularity),
      total: 0,
      count: 0,
    };
    existing.total += entry.amount;
    existing.count += 1;
    map.set(key, existing);
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function buildExpenseSummary(
  expenses: Expense[],
  label: string,
  timeline: TimelinePoint[],
): ExpenseSummary {
  const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
  const expenseCount = expenses.length;
  const averageExpense = expenseCount > 0 ? totalAmount / expenseCount : 0;

  const catMap = new Map<
    string,
    {
      categoryId: Expense['categoryId'];
      categoryName: string;
      color: string;
      icon: string;
      total: number;
      count: number;
      subs: Map<
        string,
        {
          subcategoryId: Expense['subcategoryId'];
          subcategoryName: string;
          total: number;
          count: number;
        }
      >;
    }
  >();

  for (const exp of expenses) {
    const catKey = String(exp.categoryId);
    let cat = catMap.get(catKey);
    if (!cat) {
      cat = {
        categoryId: exp.categoryId,
        categoryName: exp.category?.name ?? 'Uncategorized',
        color: exp.category?.color ?? '#6366f1',
        icon: exp.category?.icon ?? 'tag',
        total: 0,
        count: 0,
        subs: new Map(),
      };
      catMap.set(catKey, cat);
    }
    cat.total += exp.amount;
    cat.count += 1;

    const subKey =
      exp.subcategoryId !== null ? String(exp.subcategoryId) : 'general';
    let sub = cat.subs.get(subKey);
    if (!sub) {
      sub = {
        subcategoryId: exp.subcategoryId,
        subcategoryName: exp.subcategory?.name ?? 'General',
        total: 0,
        count: 0,
      };
      cat.subs.set(subKey, sub);
    }
    sub.total += exp.amount;
    sub.count += 1;
  }

  const byCategory: CategoryBreakdownItem[] = [...catMap.values()]
    .map((cat) => ({
      categoryId: cat.categoryId,
      categoryName: cat.categoryName,
      color: cat.color,
      icon: cat.icon,
      total: cat.total,
      count: cat.count,
      percentage: totalAmount > 0 ? (cat.total / totalAmount) * 100 : 0,
      subcategories: [...cat.subs.values()].sort((a, b) => b.total - a.total),
    }))
    .sort((a, b) => b.total - a.total);

  return {
    period: 'year',
    range: {
      startDate: '',
      endDate: '',
      label,
    },
    totalAmount,
    expenseCount,
    averageExpense,
    previousPeriodTotal: 0,
    byCategory,
    timeline,
  };
}

export function buildIncomeSummary(
  incomes: Income[],
  label: string,
  timeline: TimelinePoint[],
): IncomeSummary {
  const totalAmount = incomes.reduce((sum, i) => sum + i.amount, 0);
  const incomeCount = incomes.length;
  const averageIncome = incomeCount > 0 ? totalAmount / incomeCount : 0;
  const recurringTotal = incomes
    .filter((i) => i.frequency !== 'one-time')
    .reduce((sum, i) => sum + i.amount, 0);
  const oneTimeTotal = totalAmount - recurringTotal;

  const srcMap = new Map<string, Omit<IncomeSourceBreakdownItem, 'percentage'>>();

  for (const inc of incomes) {
    const srcKey = String(inc.sourceId);
    let src = srcMap.get(srcKey);
    if (!src) {
      src = {
        sourceId: inc.sourceId,
        sourceName: inc.source?.name ?? 'Other Income',
        color: inc.source?.color ?? '#10b981',
        icon: inc.source?.icon ?? 'coins',
        total: 0,
        count: 0,
      };
      srcMap.set(srcKey, src);
    }
    src.total += inc.amount;
    src.count += 1;
  }

  const bySource: IncomeSourceBreakdownItem[] = [...srcMap.values()]
    .map((src) => ({
      ...src,
      percentage: totalAmount > 0 ? (src.total / totalAmount) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    period: 'year',
    range: {
      startDate: '',
      endDate: '',
      label,
    },
    totalAmount,
    incomeCount,
    averageIncome,
    previousPeriodTotal: 0,
    recurringTotal,
    oneTimeTotal,
    bySource,
    timeline,
  };
}
