import { useEffect } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store';
import { dismissToast } from '@/store/uiSlice';
import { IconButton } from '@/components/ui';
import { cx } from '@/lib/format';

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info
} as const;

export default function Toasts() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!toasts.length) return;
    const timers = toasts.map((t) =>
      window.setTimeout(() => dispatch(dismissToast(t.id)), t.kind === 'error' ? 6000 : 4000)
    );
    return () => timers.forEach(clearTimeout);
  }, [toasts, dispatch]);

  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-[60] flex flex-col items-end gap-2 px-3 sm:px-4" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div
            key={t.id}
            role="status"
            className={cx(
              'pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-xl border bg-white p-3 shadow-lg',
              t.kind === 'success' && 'border-green-200',
              t.kind === 'error' && 'border-red-200',
              t.kind === 'info' && 'border-slate-200'
            )}
          >
            <Icon
              className={cx('mt-0.5 h-5 w-5 shrink-0', t.kind === 'success' && 'text-success', t.kind === 'error' && 'text-danger', t.kind === 'info' && 'text-secondary')}
              aria-hidden
            />
            <p className="flex-1 text-sm text-ink">{t.message}</p>
            <IconButton label="Хаах" className="h-8 w-8" onClick={() => dispatch(dismissToast(t.id))}>
              <X className="h-4 w-4" />
            </IconButton>
          </div>
        );
      })}
    </div>
  );
}
