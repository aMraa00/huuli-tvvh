import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, Circle, Info, RotateCcw } from 'lucide-react';
import { Button, Card, PageHeader, ProgressBar } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { cx } from '@/lib/format';

export interface LabTask {
  id: string;
  text: string;
  done: boolean;
  hint?: string;
}

export function LabShell({
  title,
  subtitle,
  chapter,
  tasks,
  onReset,
  children
}: {
  title: string;
  subtitle: string;
  chapter?: { slug: string; label: string };
  tasks?: LabTask[];
  onReset?: () => void;
  children: ReactNode;
}) {
  useDocumentTitle(title);
  const done = tasks?.filter((t) => t.done).length ?? 0;
  return (
    <div className="space-y-4">
      <PageHeader
        back={
          <Link to="/it" className="mb-1 inline-flex items-center gap-1 text-sm text-secondary hover:underline">
            <ChevronLeft className="h-4 w-4" aria-hidden /> IT Academy
          </Link>
        }
        title={title}
        subtitle={subtitle}
        actions={
          onReset && (
            <Button variant="outline" size="sm" icon={<RotateCcw className="h-4 w-4" />} onClick={onReset}>
              Эхнээс нь
            </Button>
          )
        }
      />
      <p className="flex gap-2 rounded-xl bg-slate-100 p-3 text-xs text-ink-muted">
        <Info className="h-4 w-4 shrink-0" aria-hidden />
        Хялбаршуулсан сургалтын хэрэгсэл: бодит программын бүх боломжийг агуулахгүй. Бүх өгөгдөл зохиомол бөгөөд зөвхөн энэ хөтөчид хадгалагдана.
      </p>
      <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0">{children}</div>
        {tasks && (
          <Card className="h-fit space-y-3 lg:sticky lg:top-4">
            <div>
              <p className="font-semibold text-primary">Даалгавар</p>
              <p className="text-xs text-ink-muted">
                {done}/{tasks.length} гүйцэтгэсэн
              </p>
              <ProgressBar className="mt-1" value={(done / Math.max(1, tasks.length)) * 100} label="Даалгаврын явц" tone={done === tasks.length ? 'success' : 'primary'} />
            </div>
            <ol className="space-y-2">
              {tasks.map((t) => (
                <li key={t.id} className={cx('flex gap-2 text-sm', t.done ? 'text-success' : 'text-ink')}>
                  {t.done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-hidden />}
                  <span>
                    {t.text}
                    {!t.done && t.hint && <span className="block text-xs text-ink-muted">{t.hint}</span>}
                    <span className="sr-only">{t.done ? ' — гүйцэтгэсэн' : ' — хийгээгүй'}</span>
                  </span>
                </li>
              ))}
            </ol>
            {done === tasks.length && <p className="rounded-xl bg-success-50 p-2 text-sm font-medium text-success">Бүх даалгаврыг гүйцэтгэлээ!</p>}
            {chapter && (
              <Link to={`/it/${chapter.slug}`} className="block text-sm text-secondary hover:underline">
                Холбогдох хичээл: {chapter.label} →
              </Link>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

/** localStorage-д хадгалагдах симуляторын төлөв. */
export function loadLab<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`sa_lab:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function saveLab<T>(key: string, value: T) {
  try {
    localStorage.setItem(`sa_lab:${key}`, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}
