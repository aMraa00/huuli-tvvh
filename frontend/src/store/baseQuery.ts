import { fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { API_BASE } from '@/lib/config';
import { getGuestKey } from '@/lib/guest';
import { resolveOffline } from '@/lib/offlineResolver';
import type { AuthResponse } from '@/types';
import { clearSession, CSRF_FALLBACK, setSession } from './authSlice';

interface MinimalState {
  auth: { accessToken: string | null };
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE,
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as MinimalState).auth.accessToken;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    else headers.set('X-Guest-Key', getGuestKey());
    return headers;
  }
});

export function readCsrf(): string {
  const m = document.cookie.match(/(?:^|;\s*)sa_csrf=([^;]+)/);
  if (m) return decodeURIComponent(m[1]);
  try {
    return localStorage.getItem(CSRF_FALLBACK) ?? '';
  } catch {
    return '';
  }
}

let refreshing: Promise<AuthResponse | null> | null = null;

/** Refresh token-оор шинэ access token авна. Зэрэг олон хүсэлт ирвэл нэг л удаа илгээнэ. */
export function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshing) {
    refreshing = fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': readCsrf() } })
      .then(async (r) => (r.ok ? ((await r.json()) as AuthResponse) : null))
      .catch(() => null)
      .finally(() => {
        setTimeout(() => {
          refreshing = null;
        }, 0);
      });
  }
  return refreshing;
}

export const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  let result = await rawBaseQuery(args, api, extra);
  const hadToken = !!(api.getState() as MinimalState).auth.accessToken;
  if (result.error?.status === 401 && hadToken) {
    const session = await refreshSession();
    if (session) {
      api.dispatch(setSession(session));
      result = await rawBaseQuery(args, api, extra);
    } else {
      api.dispatch(clearSession());
    }
  }
  // Сүлжээгүй үед уншлагын хүсэлтийг офлайн багцаас хариулна.
  if (result.error?.status === 'FETCH_ERROR') {
    const method = typeof args === 'string' ? 'GET' : (args.method ?? 'GET').toUpperCase();
    if (method === 'GET') {
      const url = typeof args === 'string' ? args : args.url;
      const params = typeof args === 'string' ? undefined : (args.params as Record<string, unknown> | undefined);
      const offline = await resolveOffline(url, params);
      if (offline !== undefined) return { data: offline };
    }
  }
  return result;
};

/** RTK Query алдааг хэрэглэгчид ойлгомжтой мессеж болгоно. */
export function errorMessage(err: unknown, fallback = 'Алдаа гарлаа. Дахин оролдоно уу.'): string {
  if (!err || typeof err !== 'object') return fallback;
  const e = err as { status?: unknown; data?: { error?: { message?: string; details?: unknown }; message?: string } };
  if (e.status === 'FETCH_ERROR') return 'Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгана уу.';
  if (e.status === 429) return 'Хэт олон хүсэлт илгээлээ. Түр хүлээгээд дахин оролдоно уу.';
  const msg = e.data?.error?.message ?? e.data?.message;
  const details = e.data?.error?.details;
  if (msg && Array.isArray(details) && details.length) {
    const parts = details
      .slice(0, 3)
      .map((d) => (typeof d === 'string' ? d : d && typeof d === 'object' && 'message' in d ? String((d as { message: unknown }).message) : ''))
      .filter(Boolean);
    if (parts.length) return `${msg}: ${parts.join('; ')}`;
  }
  return msg ?? fallback;
}
