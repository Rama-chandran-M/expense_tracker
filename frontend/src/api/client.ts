import type {
  AuthResponse,
  AuthUser,
  Category,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateSubcategoryPayload,
  EntityId,
  Expense,
  ExpensePeriod,
  ExpenseSummary,
  SignInPayload,
  SignUpPayload,
  Subcategory,
} from '../types/expense';

const API_BASE = import.meta.env.VITE_API_URL;
const TOKEN_STORAGE_KEY = 'expensepulse_token';

export class UnauthorizedError extends Error {
  constructor(message = 'Session expired. Please sign in again.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

async function request<T>(
  path: string,
  init?: RequestInit,
  options?: { skipUnauthorizedHandler?: boolean },
): Promise<T> {
  if (!API_BASE) {
    throw new Error('VITE_API_URL is not configured in frontend/.env');
  }
  const token = getAuthToken();
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as {
        message?: string | string[];
      };
      if (Array.isArray(body.message)) {
        message = body.message.join(', ');
      } else if (typeof body.message === 'string') {
        message = body.message;
      }
    } catch {
      // Ignore invalid JSON error bodies
    }

    if (response.status === 401 && !options?.skipUnauthorizedHandler) {
      setAuthToken(null);
      throw new UnauthorizedError(message);
    }

    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const api = {
  signUp(payload: SignUpPayload): Promise<AuthResponse> {
    return request<AuthResponse>(
      '/auth/signup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { skipUnauthorizedHandler: true },
    );
  },

  signIn(payload: SignInPayload): Promise<AuthResponse> {
    return request<AuthResponse>(
      '/auth/signin',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { skipUnauthorizedHandler: true },
    );
  },

  getMe(): Promise<AuthUser> {
    return request<AuthUser>('/auth/me');
  },

  getCategories(): Promise<Category[]> {
    return request<Category[]>('/categories');
  },

  createCategory(payload: CreateCategoryPayload): Promise<Category> {
    return request<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteCategory(id: EntityId): Promise<{ deleted: true; id: EntityId }> {
    return request<{ deleted: true; id: EntityId }>(`/categories/${id}`, {
      method: 'DELETE',
    });
  },

  createSubcategory(
    categoryId: EntityId,
    payload: CreateSubcategoryPayload,
  ): Promise<Subcategory> {
    return request<Subcategory>(`/categories/${categoryId}/subcategories`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteSubcategory(
    categoryId: EntityId,
    subcategoryId: EntityId,
  ): Promise<{ deleted: true; id: EntityId }> {
    return request<{ deleted: true; id: EntityId }>(
      `/categories/${categoryId}/subcategories/${subcategoryId}`,
      { method: 'DELETE' },
    );
  },

  getExpenses(params: {
    period?: ExpensePeriod | 'all';
    date?: string;
    categoryId?: EntityId;
    subcategoryId?: EntityId;
    search?: string;
  }): Promise<Expense[]> {
    const sp = new URLSearchParams();
    if (params.period) sp.set('period', params.period);
    if (params.date && params.period !== 'all') sp.set('date', params.date);
    if (params.categoryId !== undefined) {
      sp.set('categoryId', String(params.categoryId));
    }
    if (params.subcategoryId !== undefined) {
      sp.set('subcategoryId', String(params.subcategoryId));
    }
    if (params.search?.trim()) sp.set('search', params.search.trim());
    const qs = sp.toString();
    return request<Expense[]>(`/expenses${qs ? `?${qs}` : ''}`);
  },

  getSummary(params: {
    period: ExpensePeriod;
    date: string;
    categoryId?: EntityId;
    subcategoryId?: EntityId;
  }): Promise<ExpenseSummary> {
    const sp = new URLSearchParams({
      period: params.period,
      date: params.date,
    });
    if (params.categoryId !== undefined) {
      sp.set('categoryId', String(params.categoryId));
    }
    if (params.subcategoryId !== undefined) {
      sp.set('subcategoryId', String(params.subcategoryId));
    }
    return request<ExpenseSummary>(`/expenses/summary?${sp.toString()}`);
  },

  createExpense(payload: CreateExpensePayload): Promise<Expense> {
    return request<Expense>('/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateExpense(
    id: EntityId,
    payload: Partial<CreateExpensePayload>,
  ): Promise<Expense> {
    return request<Expense>(`/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteExpense(id: EntityId): Promise<{ deleted: true; id: EntityId }> {
    return request<{ deleted: true; id: EntityId }>(`/expenses/${id}`, {
      method: 'DELETE',
    });
  },
};
