export type ExpensePeriod = 'week' | 'month' | 'year';
export type EntityId = string | number;

export interface AuthUser {
  id: EntityId;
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
