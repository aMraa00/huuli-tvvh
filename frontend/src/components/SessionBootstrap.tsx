import { useEffect, useRef } from 'react';
import { useAppDispatch } from '@/store';
import { markInitialized, SESSION_HINT, setSession, clearSession } from '@/store/authSlice';
import { refreshSession } from '@/store/baseQuery';
import { setOnline, setPendingSync, pushToast } from '@/store/uiSlice';
import { outboxCount } from '@/lib/offlineDb';
import { syncOutbox } from '@/lib/sync';
import { store } from '@/store';

/**
 * Апп ачаалахад refresh cookie-оор сессийг сэргээнэ, сүлжээний төлөвийг хянаж,
 * холболт сэргэхэд офлайн outbox-ыг сервертэй синк хийнэ.
 */
export default function SessionBootstrap() {
  const dispatch = useAppDispatch();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let hint = false;
    try {
      hint = localStorage.getItem(SESSION_HINT) === '1';
    } catch {
      /* ignore */
    }
    if (!hint) {
      dispatch(markInitialized());
      return;
    }
    refreshSession().then((s) => {
      if (s) dispatch(setSession(s));
      else if (navigator.onLine) dispatch(clearSession());
      else dispatch(markInitialized());
    });
  }, [dispatch]);

  useEffect(() => {
    const refreshCount = async () => {
      try {
        dispatch(setPendingSync(await outboxCount()));
      } catch {
        /* IndexedDB боломжгүй */
      }
    };
    const runSync = async () => {
      const token = store.getState().auth.accessToken;
      if (!token) return refreshCount();
      try {
        const r = await syncOutbox(token);
        if (r.sent > 0) dispatch(pushToast('success', `Офлайн хийсэн ${r.sent} үйлдлийг сервертэй синк хийлээ.`));
      } catch {
        /* дараагийн оролдлогоор */
      }
      void refreshCount();
    };
    const onOnline = () => {
      dispatch(setOnline(true));
      void runSync();
    };
    const onOffline = () => dispatch(setOnline(false));
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('sa:outbox', refreshCount);
    void refreshCount();
    const unsub = store.subscribe(
      (() => {
        let prev = store.getState().auth.accessToken;
        return () => {
          const cur = store.getState().auth.accessToken;
          if (cur && !prev) void runSync();
          prev = cur;
        };
      })()
    );
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('sa:outbox', refreshCount);
      unsub();
    };
  }, [dispatch]);

  return null;
}
