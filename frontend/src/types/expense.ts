export type ExpensePeriod = 'week' | 'month' | 'year';
export type FilterPeriod = 'all' | 'day' | ExpensePeriod;
export type AppPage = 'home' | 'expenses' | 'income' | 'visuals';
export type EntityId = string | number;
export type IncomeFrequency = 'one-time' | 'weekly' | 'monthly' | 'yearly';

export interface AuthUser {
  id: EntityId;
  name: string;
  username: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface SignUpPayload {
  name: string;
  username: string;
  pin: string;
}

export interface SignInPayload {
  username: string;
  pin: string;
}

export interface Subcategory {
  id: EntityId;
  name: string;
  categoryId: EntityId;
  isDefault?: boolean;
  createdAt: string;
}

export interface Category {
  id: EntityId;
  name: string;
  color: string;
  icon: string;
  isDefault?: boolean;
  subcategories: Subcategory[];
  createdAt: string;
}

export interface Expense {
  id: EntityId;
  title: string;
  amount: number;
  expenseDate: string;
  notes: string | null;
  categoryId: EntityId;
  category: Category | null;
  subcategoryId: EntityId | null;
  subcategory: Subcategory | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubcategoryBreakdownItem {
  subcategoryId: EntityId | null;
  subcategoryName: string;
  total: number;
  count: number;
}

export interface CategoryBreakdownItem {
  categoryId: EntityId;
  categoryName: string;
  color: string;
  icon: string;
  total: number;
  count: number;
  percentage: number;
  subcategories: SubcategoryBreakdownItem[];
}

export interface TimelinePoint {
  key: string;
  label: string;
  total: number;
  count: number;
}

export interface ExpenseSummary {
  period: ExpensePeriod;
  range: {
    startDate: string;
    endDate: string;
    label: string;
  };
  totalAmount: number;
  expenseCount: number;
  averageExpense: number;
  previousPeriodTotal: number;
  byCategory: CategoryBreakdownItem[];
  timeline: TimelinePoint[];
}

export interface CreateCategoryPayload {
  name: string;
  color?: string;
  icon?: string;
  subcategories?: string[];
}

export interface CreateSubcategoryPayload {
  name: string;
}

export interface CreateExpensePayload {
  title: string;
  amount: number;
  expenseDate: string;
  categoryId: EntityId;
  subcategoryId?: EntityId | null;
  notes?: string;
}

export interface IncomeSource {
  id: EntityId;
  name: string;
  color: string;
  icon: string;
  isDefault?: boolean;
  createdAt: string;
}

export interface Income {
  id: EntityId;
  title: string;
  amount: number;
  incomeDate: string;
  frequency: IncomeFrequency;
  notes: string | null;
  sourceId: EntityId;
  source: IncomeSource | null;
  createdAt: string;
  updatedAt: string;
}

export interface IncomeSourceBreakdownItem {
  sourceId: EntityId;
  sourceName: string;
  color: string;
  icon: string;
  total: number;
  count: number;
  percentage: number;
}

export interface IncomeSummary {
  period: ExpensePeriod;
  range: {
    startDate: string;
    endDate: string;
    label: string;
  };
  totalAmount: number;
  incomeCount: number;
  averageIncome: number;
  previousPeriodTotal: number;
  recurringTotal: number;
  oneTimeTotal: number;
  bySource: IncomeSourceBreakdownItem[];
  timeline: TimelinePoint[];
}

export interface CreateIncomeSourcePayload {
  name: string;
  color?: string;
  icon?: string;
}

export interface CreateIncomePayload {
  title: string;
  amount: number;
  incomeDate: string;
  sourceId: EntityId;
  frequency?: IncomeFrequency;
  notes?: string;
}
