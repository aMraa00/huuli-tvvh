import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, PlayCircle } from 'lucide-react';
import { useActiveExamQuery } from '@/store/api';
import { formatDuration } from '@/lib/format';

/** Дуусаагүй шалгалт байвал аль ч хуудаснаас нэг товшилтоор үргэлжлүүлнэ. */
export function ActiveExamBanner() {
  const { data, fulfilledTimeStamp } = useActiveExamQuery(undefined, { refetchOnMountOrArgChange: true, refetchOnFocus: true });
  const a = data?.attempt;
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (a?.remainingSec == null) {
      setRemaining(null);
      return;
    }
    const end = (fulfilledTimeStamp ?? Date.now()) + a.remainingSec * 1000;
    const tick = () => setRemaining(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [a?.id, a?.remainingSec, fulfilledTimeStamp]);

  if (!a || remaining === 0) return null;
  const pct = Math.round((a.answeredCount / Math.max(1, a.questionCount)) * 100);

  return (
    <Link
      to={`/exams/session/${a.id}`}
      className="mb-4 flex items-center gap-3 rounded-2xl border border-accent/60 bg-accent-50 p-3 transition hover:border-accent active:scale-[0.99]"
    >
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-primary-900">
        <PlayCircle className="h-6 w-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-accent-700">Үргэлжилж буй {a.mode === 'practice' ? 'дадлага' : 'шалгалт'}</span>
        <span className="block truncate text-sm font-semibold text-ink">{a.title}</span>
        <span className="mt-1 flex items-center gap-2">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
          </span>
          <span className="shrink-0 text-xs text-ink-muted">
            {a.answeredCount}/{a.questionCount}
          </span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {remaining != null && (
          <span className="flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-ink">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {formatDuration(remaining)}
          </span>
        )}
        <span className="rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-white">Үргэлжлүүлэх</span>
      </span>
    </Link>
  );
}
