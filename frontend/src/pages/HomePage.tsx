import { Link } from 'react-router-dom';
import { BookOpen, ClipboardCheck, Gamepad2, History, Search } from 'lucide-react';
import { LinkButton, Card, ErrorState, ListSkeleton, ProgressBar } from '@/components/ui';
import { useDocumentTitle, useAuth } from '@/hooks';
import { useLawsQuery, useHistoryTopicsQuery } from '@/store/api';
import { articleLabel, cx } from '@/lib/format';

export default function HomePage() {
  useDocumentTitle('Нүүр');
  const { isAuthed } = useAuth();
  const laws = useLawsQuery();
  const history = useHistoryTopicsQuery({ program: 'core' });

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary-600 to-primary-800 px-5 py-8 text-white sm:px-8 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/20 blur-2xl" aria-hidden />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">STATE ACADEMY</p>
        <h1 className="mt-2 max-w-xl text-2xl font-bold leading-tight sm:text-3xl">Хууль, түүх судлах · цээжлэх · шалгалтад бэлтгэх</h1>
        <p className="mt-2 max-w-lg text-sm text-slate-200">
          Зөвхөн нийтэд нээлттэй, баталгаажсан эх сурвалж. Хуулийн албан ёсны эхийг өөрчлөхгүйгээр уншина.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <LinkButton to={isAuthed ? '/dashboard' : '/register'} variant="accent">
            {isAuthed ? 'Хянах самбар' : 'Бүртгүүлэх'}
          </LinkButton>
          <LinkButton to="/laws" variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20">
            Хуулиуд
          </LinkButton>
          <LinkButton to="/search" variant="ghost" className="text-white hover:bg-white/10" icon={<Search className="h-4 w-4" />}>
            Хайх
          </LinkButton>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: '/laws', icon: BookOpen, title: 'Хууль судлах', desc: 'Албан эх, бүлэг, зүйл' },
          { to: '/history', icon: History, title: 'Түүх', desc: '1911–1992, тагнуулын түүх' },
          { to: '/games', icon: Gamepad2, title: 'Тоглоом', desc: 'Карт, хос, он дараалал' },
          { to: '/exams', icon: ClipboardCheck, title: 'Шалгалт', desc: 'Дадлага · цагтай горим' }
        ].map((x) => (
          <Link key={x.to} to={x.to} className="group">
            <Card className="h-full transition group-hover:border-secondary/40">
              <x.icon className="mb-2 h-6 w-6 text-secondary" aria-hidden />
              <h2 className="font-semibold text-ink">{x.title}</h2>
              <p className="mt-1 text-sm text-ink-muted">{x.desc}</p>
            </Card>
          </Link>
        ))}
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="text-lg font-bold text-primary">Хуулиуд</h2>
          <Link to="/laws" className="text-sm text-secondary hover:underline">
            Бүгд
          </Link>
        </div>
        {laws.isLoading && <ListSkeleton rows={3} />}
        {laws.isError && <ErrorState message="Хуулийн жагсаалт ачаалагдсангүй." onRetry={laws.refetch} />}
        {laws.data && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {laws.data.items.slice(0, 6).map((l) => (
              <li key={l._id}>
                <Link to={`/laws/${l.slug}`}>
                  <Card className="h-full hover:border-secondary/40">
                    <h3 className="font-semibold text-ink">{l.shortName || l.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{l.description || l.officialName}</p>
                    <p className="mt-2 text-xs text-ink-muted">
                      {l.chapterCount} бүлэг · {l.articleCount} зүйл
                    </p>
                    {l.progress && (
                      <ProgressBar className="mt-2" value={l.progress.progressPercentage} label="Уншсан" />
                    )}
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="text-lg font-bold text-primary">Үндсэн түүх</h2>
          <Link to="/history" className="text-sm text-secondary hover:underline">
            Бүгд
          </Link>
        </div>
        {history.isLoading && <ListSkeleton rows={2} />}
        {history.isError && <ErrorState onRetry={history.refetch} />}
        {history.data && (
          <ul className="space-y-2">
            {history.data.items.slice(0, 5).map((t) => (
              <li key={t._id}>
                <Link to={`/history/${t.slug}`} className={cx('block rounded-2xl border border-slate-200 bg-white p-4 hover:border-secondary/40')}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-ink">{t.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{t.summary}</p>
                    </div>
                    <span className="shrink-0 text-xs text-ink-muted">{t.period}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-center text-xs text-ink-muted">
        Жишээ: {articleLabel('8')} — эгшгийн зохицол автоматаар.
      </p>
    </div>
  );
}
