// api/client.ts — Velox API client
//
// Responsibilities:
//   - Stores access/refresh tokens in localStorage.
//   - Injects "Authorization: Bearer <token>" on every protected request.
//   - Transparently refreshes the access token on 401, then retries once.
//   - Exposes strongly-typed helper functions for auth and tenant endpoints.

const BASE_URL = '/api/v1';

// ---------------------------------------------------------------------------
// Token storage
// ---------------------------------------------------------------------------

const KEYS = {
  ACCESS: 'bj_access_token',
  REFRESH: 'bj_refresh_token',
} as const;

export const TokenStore = {
  getAccess: () => localStorage.getItem(KEYS.ACCESS),
  getRefresh: () => localStorage.getItem(KEYS.REFRESH),
  setTokens: (access: string, refresh: string) => {
    localStorage.setItem(KEYS.ACCESS, access);
    localStorage.setItem(KEYS.REFRESH, refresh);
  },
  clearTokens: () => {
    localStorage.removeItem(KEYS.ACCESS);
    localStorage.removeItem(KEYS.REFRESH);
  },
  isAuthenticated: () => !!localStorage.getItem(KEYS.ACCESS),
};

// ---------------------------------------------------------------------------
// Typed request/response shapes
// ---------------------------------------------------------------------------

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ApiError {
  error?: string;
  errors?: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Core fetch wrapper
// ---------------------------------------------------------------------------

async function request<T>(path: string, options: RequestInit = {}, _retry = true): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };

  const access = TokenStore.getAccess();
  if (access) headers['Authorization'] = `Bearer ${access}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  // Transparent token refresh on 401.
  if (res.status === 401 && _retry) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request<T>(path, options, false); // retry once
    }
    // Refresh failed — clear tokens so UI falls back to login.
    TokenStore.clearTokens();

    // Notify the AuthContext to clear the React state
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth:unauthorized'));
    }

    throw new ApiClientError('Session expired. Please log in again.', 401);
  }

  if (!res.ok) {
    const body: ApiError = await res.json().catch(() => ({}));
    const message =
      body.error ?? Object.values(body.errors ?? {}).join(', ') ?? `HTTP ${res.status}`;
    throw new ApiClientError(message, res.status, body.errors);
  }

  // 204 No Content has no body.
  if (res.status === 204) return undefined as unknown as T;

  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Token refresh helper
// ---------------------------------------------------------------------------

async function tryRefresh(): Promise<boolean> {
  const refresh = TokenStore.getRefresh();
  const body =
    refresh != null && refresh !== ''
      ? JSON.stringify({ refresh_token: refresh })
      : JSON.stringify({});

  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body,
    });

    if (!res.ok) return false;

    const data: AuthResponse = await res.json();
    if (data.access_token && data.refresh_token) {
      TokenStore.setTokens(data.access_token, data.refresh_token);
    }
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Custom error class
// ---------------------------------------------------------------------------

export class ApiClientError extends Error {
  public status: number;
  public fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

// ---------------------------------------------------------------------------
// Auth endpoints
// ---------------------------------------------------------------------------

export interface SessionMe {
  user_id: string;
  email: string;
}

export const sessionApi = {
  me: (): Promise<SessionMe> => request('/auth/me'),
};

export const authApi = {
  signup: (payload: SignupPayload): Promise<AuthResponse> =>
    request('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: LoginPayload): Promise<AuthResponse> =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: async (): Promise<void> => {
    const refresh = TokenStore.getRefresh();
    if (refresh) {
      await request('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refresh }),
      }).catch(() => {
        /* best-effort */
      });
    }
    TokenStore.clearTokens();
  },
};

// ---------------------------------------------------------------------------
// Tenant endpoints
// ---------------------------------------------------------------------------

export interface Tenant {
  id: string;
  name: string;
  status: string;
  created_at: string;
}

export interface ListTenantsResponse {
  tenants: Tenant[];
  count: number;
}

export interface CreateTenantPayload {
  name: string;
  plan: 'free' | 'pro' | 'enterprise';
}

export const tenantApi = {
  listTenants: (): Promise<ListTenantsResponse> => request('/tenants'),
  createTenant: (payload: CreateTenantPayload): Promise<Tenant> =>
    request('/tenants', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteTenant: (id: string): Promise<void> =>
    request(`/tenants/${id}`, { method: 'DELETE' }),
};

// ---------------------------------------------------------------------------
// API Key endpoints
// ---------------------------------------------------------------------------

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  expires_at?: string | null;
}

export interface ListApiKeysResponse {
  api_keys: ApiKey[];
  count: number;
}

export interface CreateApiKeyResponse {
  id: string;
  name: string;
  key: string; // raw key — only shown once
  prefix: string;
  tenant_id: string;
  message: string;
}

export const apiKeyApi = {
  list: (tenantId: string): Promise<ListApiKeysResponse> =>
    request(`/tenants/${tenantId}/api-keys`),

  create: (tenantId: string, name: string, expiresInDays?: number | null): Promise<CreateApiKeyResponse> =>
    request(`/tenants/${tenantId}/api-keys`, {
      method: 'POST',
      body: JSON.stringify(
        expiresInDays != null && expiresInDays > 0
          ? { name, expires_in_days: expiresInDays }
          : { name },
      ),
    }),

  revoke: (tenantId: string, keyId: string): Promise<void> =>
    request(`/tenants/${tenantId}/api-keys/${keyId}`, { method: 'DELETE' }),
};

// ---------------------------------------------------------------------------
// Metrics endpoints
// ---------------------------------------------------------------------------

export interface LiveMetrics {
  total_ops: number;
  get_ops: number;
  set_ops: number;
  del_ops: number;
  error_ops: number;
  hit_ratio: number;
  p50_latency_us: number;
  p95_latency_us: number;
  p99_latency_us: number;
  current_memory: number;
  peak_memory: number;
  current_keys: number;
  peak_keys: number;
  bytes_in: number;
  bytes_out: number;
}

export interface MetricsHistoryRow {
  bucket: string;
  total_ops: number;
  hit_ops: number;
  miss_ops: number;
  error_ops: number;
  avg_latency_us: number;
  p95_latency_us: number;
  bytes_in: number;
  bytes_out: number;
}

export interface MetricsHistoryResponse {
  granularity: string;
  rows: MetricsHistoryRow[];
}

export type Granularity = 'hourly' | 'daily' | 'weekly';

export const metricsApi = {
  getLive: (tenantId: string): Promise<LiveMetrics> =>
    request(`/tenants/${tenantId}/metrics`),

  getHistory: (
    tenantId: string,
    granularity: Granularity = 'hourly',
    from?: string,
    to?: string,
  ): Promise<MetricsHistoryResponse> => {
    const params = new URLSearchParams({ granularity });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return request(`/tenants/${tenantId}/metrics/history?${params}`);
  },
};


// ─── Cache Browser Types ───────────────────────────────────────────────────

export interface CacheKey {
  key: string;
  ttl_ms: number;
  type: string;
}

export interface CacheKeyDetail extends CacheKey {
  value: string;
}

export interface CacheKeysResponse {
  tenant_id: string;
  pattern: string;
  count: number;
  keys: CacheKey[];
}

// ─── Cache Browser API ─────────────────────────────────────────────────────

export const cacheApi = {
  listKeys: (
    tenantId: string,
    apiKey: string,
    pattern = '*',
    limit = 200,
  ): Promise<CacheKeysResponse> => {
    const params = new URLSearchParams({ pattern, limit: String(limit) });
    return request(`/tenants/${tenantId}/cache/keys?${params}`, {
      headers: { 'X-Cache-Api-Key': apiKey },
    });
  },

  getKey: (
    tenantId: string,
    apiKey: string,
    key: string,
  ): Promise<CacheKeyDetail> => {
    return request(`/tenants/${tenantId}/cache/keys/${encodeURIComponent(key)}`, {
      headers: { 'X-Cache-Api-Key': apiKey },
    });
  },
};
