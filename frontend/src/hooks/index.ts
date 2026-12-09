import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import { pushToast, type Toast } from '@/store/uiSlice';
import { enqueue } from '@/lib/offlineDb';
import { API_BASE } from '@/lib/config';

export function useAuth() {
  const { user, accessToken, initialized } = useAppSelector((s) => s.auth);
  return { user, token: accessToken, isAuthed: !!user && !!accessToken, isAdmin: user?.role === 'admin', initialized };
}

export function useToast() {
  const dispatch = useAppDispatch();
  return useCallback((kind: Toast['kind'], message: string) => dispatch(pushToast(kind, message)), [dispatch]);
}

export function useDebounce<T>(value: T, delay = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

/**
 * Хуудсанд идэвхтэй суралцсан хугацааг 60 секунд тутам серверт илгээнэ (зөвхөн табыг харж байх үед).
 * Офлайн үед outbox-д хадгалж, холболт сэргэхэд илгээнэ.
 */
export function useStudyTimer(enabled = true) {
  const { token } = useAuth();
  const accumulated = useRef(0);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  useEffect(() => {
    if (!enabled || !token) return;
    let last = Date.now();
    const tick = () => {
      const now = Date.now();
      if (document.visibilityState === 'visible') accumulated.current += Math.min(90, Math.round((now - last) / 1000));
      last = now;
    };
    const flush = async () => {
      tick();
      const secs = accumulated.current;
      if (secs < 15 || !tokenRef.current) return;
      accumulated.current = 0;
      if (!navigator.onLine) {
        await enqueue('activity', { studySeconds: secs });
        return;
      }
      try {
        const r = await fetch(`${API_BASE}/user/activity`, {
          method: 'POST',
          credentials: 'include',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRef.current}` },
          body: JSON.stringify({ studySeconds: Math.min(1800, secs) })
        });
        if (!r.ok && r.status !== 401) accumulated.current += secs;
      } catch {
        await enqueue('activity', { studySeconds: secs });
      }
    };
    const iv = setInterval(flush, 60_000);
    const onVis = () => (document.visibilityState === 'hidden' ? void flush() : (last = Date.now()));
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
      void flush();
    };
  }, [enabled, token]);
}

export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (!window.matchMedia) return;
    const m = window.matchMedia(query);
    const fn = () => setMatch(m.matches);
    fn();
    m.addEventListener('change', fn);
    return () => m.removeEventListener('change', fn);
  }, [query]);
  return match;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · STATE ACADEMY` : 'STATE ACADEMY';
  }, [title]);
}
