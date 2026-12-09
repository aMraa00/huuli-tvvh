import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ExternalSource, Badge, Card, ErrorState, ListSkeleton, PageHeader, ProgressBar } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { useLawQuery } from '@/store/api';
import { articleLabel, chapterLabel, formatDate } from '@/lib/format';
import { useMemo } from 'react';

export default function LawReaderPage() {
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const highlight = params.get('article');
  const { data, isLoading, isError, refetch } = useLawQuery(slug, { skip: !slug });
  useDocumentTitle(data?.law.title ?? 'Хууль');

  const chapters = useMemo(() => {
    type Toc = NonNullable<typeof data>['toc'];
    if (!data) return [] as { key: string; title: string; articles: Toc }[];
    const map = new Map<string, { key: string; title: string; articles: Toc }>();
    for (const a of data.toc) {
      const key = a.chapterNumber || '0';
      if (!map.has(key)) map.set(key, { key, title: a.chapterTitle || chapterLabel(key), articles: [] });
      map.get(key)!.articles.push(a);
    }
    return [...map.values()];
  }, [data]);

  if (isLoading) return <ListSkeleton rows={5} />;
  if (isError || !data) return <ErrorState onRetry={refetch} />;

  const { law, version, toc, progress } = data;

  return (
    <div className="space-y-4">
      <PageHeader
        title={law.title}
        subtitle={law.officialName}
        back={
          <Link to="/laws" className="mb-1 inline-block text-sm text-secondary hover:underline">
            ← Хуулиуд
          </Link>
        }
      />

      <Card className="space-y-2 text-sm">
        <div className="flex flex-wrap gap-2">
          {law.legalStatus === 'in_force' && <Badge tone="green">Хүчин төгөлдөр</Badge>}
          {version && <Badge tone="slate">Хувилбар {version.versionNumber}</Badge>}
        </div>
        {law.description && <p className="text-ink-muted">{law.description}</p>}
        <p>
          Эх сурвалж: <ExternalSource url={law.sourceUrl} title={law.sourceUrl} />
        </p>
        {law.enactedDate && <p className="text-ink-muted">Батлагдсан: {formatDate(law.enactedDate)}</p>}
        {law.labelMismatchNote && <p className="rounded-lg bg-accent-50 p-2 text-accent-700">{law.labelMismatchNote}</p>}
        {progress && (
          <div>
            <ProgressBar value={progress.progressPercentage} label="Уншсан" />
            <p className="mt-1 text-xs text-ink-muted">{Math.round(progress.progressPercentage)}% · {toc.length} зүйл</p>
          </div>
        )}
      </Card>

      <section>
        <h2 className="mb-2 text-lg font-bold text-primary">Агуулга</h2>
        <div className="space-y-4">
          {chapters.map((ch) => (
            <div key={ch.key}>
              <h3 className="mb-2 font-semibold text-ink">{ch.title || chapterLabel(ch.key)}</h3>
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {ch.articles.map((a) => (
                  <li key={a._id}>
                    <Link
                      to={`/laws/${slug}/articles/${a._id}`}
                      className={`flex min-h-touch items-start justify-between gap-3 px-4 py-3 hover:bg-slate-50 ${highlight === a._id ? 'bg-accent-50' : ''}`}
                    >
                      <span>
                        <span className="font-medium text-ink">{articleLabel(a.articleNumber)}</span>
                        {a.articleTitle && <span className="mt-0.5 block text-sm text-ink-muted">{a.articleTitle}</span>}
                      </span>
                      {a.repealed && <Badge tone="red">Хүчингүй</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
