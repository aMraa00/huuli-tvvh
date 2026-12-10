import { Link } from 'react-router-dom';
import { ChevronRight, Clock, ListChecks, Plus, Target } from 'lucide-react';
import { Badge, ErrorState, LinkButton, ListSkeleton, PageHeader } from '@/components/ui';
import { useAuth, useDocumentTitle } from '@/hooks';
import { useExamAttemptsQuery, useExamTemplatesQuery } from '@/store/api';
import { cx, formatDate, pct } from '@/lib/format';

const EXAM_TYPE_LABEL: Record<string, string> = {
  law: 'Хууль',
  history: 'Түүх',
  intelligence_history: 'Тагнуулын түүх',
  it: 'МТ',
  mixed: 'Холимог',
  benchmark: 'Жишиг',
  daily: 'Өдрийн',
  mistakes: 'Алдаа',
  adaptive: 'Дасан зохицох'
};

export default function ExamsPage() {
  useDocumentTitle('Шалгалт');
  const { isAuthed } = useAuth();
  const templates = useExamTemplatesQuery();
  const attempts = useExamAttemptsQuery({ limit: 10 }, { skip: !isAuthed });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Шалгалт"
        subtitle="Оноог зөвхөн сервер тооцно. Хариулт бүр шууд хадгалагдах тул гарсан ч үргэлжлүүлж болно."
        actions={
          <LinkButton to="/exams/setup" icon={<Plus className="h-4 w-4" />}>
            Шинэ шалгалт
          </LinkButton>
        }
      />

      {templates.isLoading && <ListSkeleton rows={2} />}
      {templates.isError && <ErrorState onRetry={templates.refetch} />}
      {[
        { title: 'Хууль, түүх', items: (templates.data?.items ?? []).filter((t) => !t.categories.includes('it')) },
        { title: 'Мэдээллийн технологи', items: (templates.data?.items ?? []).filter((t) => t.categories.includes('it') && !t.slug.startsWith('it-ch-')) }
      ].map((group) =>
        group.items.length ? (
      <section key={group.title}>
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="font-semibold text-primary">{group.title}</h2>
          {group.title !== 'Хууль, түүх' && (
            <Link to="/it" className="text-sm text-secondary hover:underline">
              Бүлэг тус бүрийн шалгалт →
            </Link>
          )}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {group.items.map((t) => (
            <li key={t._id}>
              <Link
                to={`/exams/setup?template=${t._id}`}
                className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-secondary/50 active:scale-[0.99]"
              >
                <div className="mb-2 flex flex-wrap gap-1">
                  <Badge tone="navy">{EXAM_TYPE_LABEL[t.examType] ?? t.examType}</Badge>
                  {t.isOfficialStandard ? <Badge tone="gold">Албан стандарт</Badge> : <Badge tone="slate">Дотоод жишиг</Badge>}
                </div>
                <h3 className="font-semibold text-ink">{t.title}</h3>
                {t.description && <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{t.description}</p>}
                <div className="mt-auto flex items-center gap-3 pt-3 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <ListChecks className="h-3.5 w-3.5" aria-hidden />
                    {t.questionCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden />
                    {t.duration ? `${t.duration} мин` : 'Хугацаагүй'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Target className="h-3.5 w-3.5" aria-hidden />
                    {t.passingScore}%
                  </span>
                  <ChevronRight className="ml-auto h-4 w-4 text-secondary transition group-hover:translate-x-0.5" aria-hidden />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
        ) : null
      )}

      {isAuthed && (
        <section>
          <h2 className="mb-3 font-semibold text-primary">Өмнөх оролдлогууд</h2>
          {attempts.isLoading && <ListSkeleton rows={2} />}
          {attempts.isSuccess && (attempts.data?.items ?? []).length === 0 && <p className="text-sm text-ink-muted">Оролдлого хараахан алга.</p>}
          <ul className="space-y-2">
            {(attempts.data?.items ?? []).map((a) => {
              const done = a.status !== 'in_progress';
              const p = a.percentage ?? 0;
              return (
                <li key={a.id || a._id}>
                  <Link
                    to={done ? `/exams/results/${a.id || a._id}` : `/exams/session/${a.id || a._id}`}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-secondary/40 active:scale-[0.99]"
                  >
                    <span
                      className={cx(
                        'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold',
                        !done ? 'bg-accent-50 text-accent-700' : a.passed ? 'bg-success-50 text-success' : 'bg-danger-50 text-danger'
                      )}
                    >
                      {done ? pct(p) : '…'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{a.title}</span>
                      <span className="block text-xs text-ink-muted">
                        {done ? `${formatDate(a.submittedAt, true)} · ${a.passed ? 'Тэнцсэн' : 'Тэнцээгүй'}` : 'Дуусаагүй — үргэлжлүүлэх'}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
