import {
  ApiError,
  type ApiErrorBody,
  type AuthTokensResponse,
  type AuthUser,
} from './types';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
  usesCookieSession,
} from './auth-storage';

export function getApiBase(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? '/platform-api/v1';
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  auth?: boolean;
  skipRefresh?: boolean;
};

let refreshPromise: Promise<boolean> | null = null;

async function parseError(res: Response): Promise<ApiError> {
  let body: ApiErrorBody = {};
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    body = { message: res.statusText };
  }
  return new ApiError(res.status, body);
}

async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!usesCookieSession() && !refreshToken) return false;

  const res = await fetch(`${getApiBase()}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: refreshToken ? JSON.stringify({ refreshToken }) : undefined,
  });

  if (!res.ok) {
    clearTokens();
    return false;
  }

  const data = (await res.json()) as AuthTokensResponse;
  if (data.accessToken && data.refreshToken) {
    setTokens(data.accessToken, data.refreshToken);
  }
  return true;
}

const REFRESH_LOCK_NAME = 'garud_auth_refresh';
const REFRESH_TIMESTAMP_KEY = 'garud_auth_refreshed_at';
const CROSS_TAB_FRESH_WINDOW_MS = 5000;

function readRecentCrossTabRefresh(sinceMs: number): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(REFRESH_TIMESTAMP_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && ts >= sinceMs && Date.now() - ts < CROSS_TAB_FRESH_WINDOW_MS;
  } catch {
    return false;
  }
}

function recordCrossTabRefresh(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REFRESH_TIMESTAMP_KEY, String(Date.now()));
  } catch {
    // Ignore storage errors (e.g. private mode quota)
  }
}

async function runCrossTabCoordinatedRefresh(): Promise<boolean> {
  const startedAt = Date.now();
  const locks =
    typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function'
      ? navigator.locks
      : null;

  if (!locks) {
    const ok = await refreshAccessToken();
    if (ok) recordCrossTabRefresh();
    return ok;
  }

  return locks.request(REFRESH_LOCK_NAME, async () => {
    // Another tab may have already rotated the refresh cookie while we waited on the lock.
    if (readRecentCrossTabRefresh(startedAt - 1000)) {
      return true;
    }
    const ok = await refreshAccessToken();
    if (ok) recordCrossTabRefresh();
    return ok;
  });
}

async function ensureRefreshed(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = runCrossTabCoordinatedRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { body, auth = false, skipRefresh = false, headers, ...rest } =
    options;

  const reqHeaders = new Headers(headers);
  if (body !== undefined && !(body instanceof FormData)) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  if (auth) {
    const token = getAccessToken();
    if (token) reqHeaders.set('Authorization', `Bearer ${token}`);
  }

  const init: RequestInit = {
    ...rest,
    credentials: usesCookieSession() ? 'include' : rest.credentials,
    headers: reqHeaders,
    body:
      body instanceof FormData
        ? body
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
  };

  let res = await fetch(`${getApiBase()}${path}`, init);

  if (res.status === 401 && auth && !skipRefresh) {
    const ok = await ensureRefreshed();
    if (ok) {
      const token = getAccessToken();
      if (token) reqHeaders.set('Authorization', `Bearer ${token}`);
      res = await fetch(`${getApiBase()}${path}`, { ...init, headers: reqHeaders });
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  if (!res.ok) {
    throw await parseError(res);
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export async function apiDownload(
  path: string,
  filename: string,
): Promise<void> {
  const token = getAccessToken();
  const headers: HeadersInit = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let res = await fetch(`${getApiBase()}${path}`, {
    headers,
    credentials: usesCookieSession() ? 'include' : 'same-origin',
  });
  if (res.status === 401) {
    const ok = await ensureRefreshed();
    if (ok) {
      const t = getAccessToken();
      if (t) headers.Authorization = `Bearer ${t}`;
      res = await fetch(`${getApiBase()}${path}`, { headers });
    }
  }
  if (!res.ok) throw await parseError(res);

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export type OtpRequestResponse = {
  sent: boolean;
  devOtpLogged?: boolean;
};

export const authApi = {
  register: (body: Record<string, unknown>) =>
    apiRequest<AuthTokensResponse>('/auth/register', {
      method: 'POST',
      body,
    }),
  login: (email: string, password: string) =>
    apiRequest<AuthTokensResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  otpRequest: (phone: string) =>
    apiRequest<OtpRequestResponse>('/auth/otp/request', {
      method: 'POST',
      body: { phone },
    }),
  otpVerify: (phone: string, code: string) =>
    apiRequest<AuthTokensResponse>('/auth/otp/verify', {
      method: 'POST',
      body: { phone, code },
    }),
  logout: () =>
    apiRequest<void>('/auth/logout', {
      method: 'POST',
      auth: true,
      body: getRefreshToken() ? { refreshToken: getRefreshToken() } : {},
    }),
  me: () => apiRequest<AuthUser>('/auth/me', { auth: true }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<AuthUser>('/auth/change-password', {
      method: 'POST',
      auth: true,
      body: { currentPassword, newPassword },
    }),
};
