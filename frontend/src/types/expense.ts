export type ExpensePeriod = 'week' | 'month' | 'year';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface SignUpPayload {
  name: string;
  email: string;
  password: string;
}

export interface SignInPayload {
  email: string;
  password: string;
}

export interface Subcategory {
  id: number;
  name: string;
  categoryId: number;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  color: string;
  icon: string;
  subcategories: Subcategory[];
  createdAt: string;
}

export interface Expense {
  id: number;
  title: string;
  amount: number;
  expenseDate: string;
  notes: string | null;
  categoryId: number;
  category: Category;
  subcategoryId: number | null;
  subcategory: Subcategory | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubcategoryBreakdownItem {
  subcategoryId: number | null;
  subcategoryName: string;
  total: number;
  count: number;
}

export interface CategoryBreakdownItem {
  categoryId: number;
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
  categoryId: number;
  subcategoryId?: number | null;
  notes?: string;
}
