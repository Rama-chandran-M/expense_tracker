import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import type {
  AuthResponse,
  AuthUser,
  Category,
  CreateCategoryPayload,
  CreateExpensePayload,
  CreateIncomePayload,
  CreateIncomeSourcePayload,
  CreateSubcategoryPayload,
  EntityId,
  Expense,
  ExpensePeriod,
  ExpenseSummary,
  Income,
  IncomeFrequency,
  IncomeSource,
  IncomeSummary,
  SignInPayload,
  SignUpPayload,
  Subcategory,
} from '../types/expense';

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');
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

  const rawText = await response.text();
  if (!rawText) {
    throw new Error(
      `Empty response from ${API_BASE}${path} (status ${response.status}). Check VITE_API_URL and verify the backend is running.`,
    );
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new Error(
      `Invalid JSON response from ${API_BASE}${path} (status ${response.status}). Check that VITE_API_URL ends with /api.`,
    );
  }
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

  getPasskeyRegistrationOptions(): Promise<{
    challengeId: string;
    options: PublicKeyCredentialCreationOptionsJSON;
  }> {
    return request('/auth/passkey/register/options', {
      method: 'POST',
    });
  },

  verifyPasskeyRegistration(
    challengeId: string,
    response: Record<string, unknown>,
  ): Promise<{ verified: true; credentialId: string }> {
    return request('/auth/passkey/register/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId, response }),
    });
  },

  getPasskeyLoginOptions(email?: string): Promise<{
    challengeId: string;
    options: PublicKeyCredentialRequestOptionsJSON;
  }> {
    const trimmed = email?.trim();
    return request(
      '/auth/passkey/login/options',
      {
        method: 'POST',
        body: JSON.stringify(trimmed ? { email: trimmed } : {}),
      },
      { skipUnauthorizedHandler: true },
    );
  },

  verifyPasskeyLogin(
    challengeId: string,
    response: Record<string, unknown>,
  ): Promise<AuthResponse> {
    return request<AuthResponse>(
      '/auth/passkey/login/verify',
      {
        method: 'POST',
        body: JSON.stringify({ challengeId, response }),
      },
      { skipUnauthorizedHandler: true },
    );
  },

  listPasskeys(): Promise<
    Array<{
      id: string;
      credentialId: string;
      deviceType: 'singleDevice' | 'multiDevice';
      backedUp: boolean;
      transports: string[];
      createdAt: string;
    }>
  > {
    return request('/auth/passkey/credentials');
  },

  deletePasskey(id: string): Promise<{ deleted: true; id: string }> {
    return request(`/auth/passkey/credentials/${id}`, {
      method: 'DELETE',
    });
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

  getIncomeSources(): Promise<IncomeSource[]> {
    return request<IncomeSource[]>('/income-sources');
  },

  createIncomeSource(
    payload: CreateIncomeSourcePayload,
  ): Promise<IncomeSource> {
    return request<IncomeSource>('/income-sources', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteIncomeSource(
    id: EntityId,
  ): Promise<{ deleted: true; id: EntityId }> {
    return request<{ deleted: true; id: EntityId }>(`/income-sources/${id}`, {
      method: 'DELETE',
    });
  },

  getIncomes(params: {
    period?: ExpensePeriod | 'all';
    date?: string;
    sourceId?: EntityId;
    frequency?: IncomeFrequency;
    search?: string;
  }): Promise<Income[]> {
    const sp = new URLSearchParams();
    if (params.period) sp.set('period', params.period);
    if (params.date && params.period !== 'all') sp.set('date', params.date);
    if (params.sourceId !== undefined) {
      sp.set('sourceId', String(params.sourceId));
    }
    if (params.frequency) sp.set('frequency', params.frequency);
    if (params.search?.trim()) sp.set('search', params.search.trim());
    const qs = sp.toString();
    return request<Income[]>(`/incomes${qs ? `?${qs}` : ''}`);
  },

  getIncomeSummary(params: {
    period: ExpensePeriod;
    date: string;
    sourceId?: EntityId;
  }): Promise<IncomeSummary> {
    const sp = new URLSearchParams({
      period: params.period,
      date: params.date,
    });
    if (params.sourceId !== undefined) {
      sp.set('sourceId', String(params.sourceId));
    }
    return request<IncomeSummary>(`/incomes/summary?${sp.toString()}`);
  },

  createIncome(payload: CreateIncomePayload): Promise<Income> {
    return request<Income>('/incomes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateIncome(
    id: EntityId,
    payload: Partial<CreateIncomePayload>,
  ): Promise<Income> {
    return request<Income>(`/incomes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteIncome(id: EntityId): Promise<{ deleted: true; id: EntityId }> {
    return request<{ deleted: true; id: EntityId }>(`/incomes/${id}`, {
      method: 'DELETE',
    });
  },
};
