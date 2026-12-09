import { Link } from 'react-router-dom';
import { BookOpen, Flame, Gamepad2, Target, Trophy } from 'lucide-react';
import { Card, ErrorState, LinkButton, ListSkeleton, PageHeader, ProgressBar, StatCard } from '@/components/ui';
import { useDocumentTitle, useStudyTimer } from '@/hooks';
import { useDashboardQuery, useRecommendationsQuery } from '@/store/api';
import { formatDuration, minutesLabel, pct } from '@/lib/format';

export default function DashboardPage() {
  useDocumentTitle('Хянах самбар');
  useStudyTimer(true);
  const dash = useDashboardQuery();
  const recs = useRecommendationsQuery();

  if (dash.isLoading) return <ListSkeleton rows={5} />;
  if (dash.isError || !dash.data) return <ErrorState onRetry={dash.refetch} />;

  const d = dash.data;
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Сайн байна уу, ${d.user.fullName}`}
        subtitle={d.hasAnyActivity ? 'Өнөөдрийн суралцах явц' : 'Эхний алхамаа хийж эхлээрэй — хууль унших эсвэл флаш карт.'}
        actions={
          d.activeExam ? (
            <LinkButton to={`/exams/session/${d.activeExam._id ?? d.activeExam.id}`} variant="accent">
              Шалгалт үргэлжлүүлэх
            </LinkButton>
          ) : undefined
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Цуваа" value={`${d.user.currentStreak} өдөр`} hint={`Хамгийн урт: ${d.user.longestStreak}`} icon={<Flame className="h-5 w-5" />} />
        <StatCard label="Өнөөдөр" value={minutesLabel(d.today.studyMinutes)} hint={`Зорилго: ${d.user.dailyGoal.minutes} мин`} icon={<Target className="h-5 w-5" />} />
        <StatCard label="XP" value={d.user.totalXP} hint={`Өнөөдөр +${d.today.earnedXP}`} icon={<Trophy className="h-5 w-5" />} />
        <StatCard label="Карт хүлээгдэж буй" value={d.dueCards} hint={`Алдаа: ${d.openMistakes}`} icon={<BookOpen className="h-5 w-5" />} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <h2 className="font-semibold text-ink">Өнөөдрийн зорилго</h2>
          <p className="mt-1 text-sm text-ink-muted">Суралцах хугацаа</p>
          <ProgressBar className="mt-2" value={Math.min(100, (d.today.studyMinutes / Math.max(1, d.user.dailyGoal.minutes)) * 100)} label="Минут" />
          <p className="mt-3 text-sm text-ink-muted">Карт</p>
          <ProgressBar
            className="mt-2"
            tone="accent"
            value={d.user.dailyGoal.cards ? Math.min(100, (d.today.completedCards / d.user.dailyGoal.cards) * 100) : 0}
            label="Карт"
          />
        </Card>
        <Card>
          <h2 className="font-semibold text-ink">7 хоног</h2>
          <ul className="mt-2 space-y-1 text-sm text-ink-muted">
            <li>Суралцсан: {minutesLabel(d.week.studyMinutes)}</li>
            <li>Карт: {d.week.completedCards}</li>
            <li>Нарийвчлал: {d.week.accuracy == null ? '—' : pct(d.week.accuracy)}</li>
            <li>Идэвхтэй өдөр: {d.week.activeDays}</li>
          </ul>
        </Card>
      </div>

      {d.continueReading.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold text-primary">Үргэлжлүүлэн унших</h2>
          <ul className="space-y-2">
            {d.continueReading.map((c) => (
              <li key={c.link}>
                <Link to={c.link} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-secondary/40">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-ink">{c.title}</span>
                    <span className="text-xs text-ink-muted">{Math.round(c.progress)}%</span>
                  </div>
                  <p className="text-sm text-ink-muted">{c.label}</p>
                  <ProgressBar className="mt-2" value={c.progress} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {d.lastExam && (
        <Card>
          <h2 className="font-semibold text-ink">Сүүлийн шалгалт</h2>
          <p className="mt-1 text-sm">
            {d.lastExam.title} — {pct(d.lastExam.percentage)} {d.lastExam.passed ? '✓ Тэнцсэн' : '✗ Тэнцээгүй'}
          </p>
          <Link to={`/exams/results/${d.lastExam._id}`} className="mt-2 inline-block text-sm text-secondary hover:underline">
            Дэлгэрэнгүй
          </Link>
        </Card>
      )}

      <section>
        <h2 className="mb-2 font-semibold text-primary">Зөвлөмж</h2>
        {recs.isLoading && <ListSkeleton rows={2} />}
        {recs.data?.items.length === 0 && <p className="text-sm text-ink-muted">Зөвлөмж хараахан алга — суралцаж эхлээрэй.</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {(recs.data?.items ?? []).map((r) => (
            <li key={r.link + r.title}>
              <Link to={r.link} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-secondary/40">
                <h3 className="font-medium text-ink">{r.title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{r.reason}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-2">
        <LinkButton to="/games/flashcards" icon={<BookOpen className="h-4 w-4" />}>
          Флаш карт
        </LinkButton>
        <LinkButton to="/games" variant="outline" icon={<Gamepad2 className="h-4 w-4" />}>
          Тоглоом
        </LinkButton>
        <LinkButton to="/exams" variant="outline">
          Шалгалт
        </LinkButton>
        <LinkButton to="/progress" variant="ghost">
          Ахиц ({formatDuration(0)})
        </LinkButton>
      </div>
    </div>
  );
}
