import { Link } from 'react-router-dom';
import { Card, ErrorState, ListSkeleton, PageHeader, ProgressBar, Badge } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { useLawsQuery } from '@/store/api';

export default function LawsPage() {
  useDocumentTitle('Хуулиуд');
  const { data, isLoading, isError, refetch } = useLawsQuery();

  return (
    <div>
      <PageHeader title="Хуулиуд" subtitle="Албан ёсны эхийг өөрчлөхгүйгээр уншина. Зөвхөн нийтлэгдсэн, баталгаажсан хувилбар." />
      {isLoading && <ListSkeleton rows={4} />}
      {isError && <ErrorState onRetry={refetch} />}
      {data && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.items.map((l) => (
            <li key={l._id}>
              <Link to={`/laws/${l.slug}`}>
                <Card className="h-full hover:border-secondary/40">
                  <div className="mb-2 flex flex-wrap gap-1">
                    <Badge tone="navy">{l.actType || 'Хууль'}</Badge>
                    {l.legalStatus === 'in_force' && <Badge tone="green">Хүчин төгөлдөр</Badge>}
                    {l.labelMismatchNote && <Badge tone="gold">Шошго зөрүүтэй</Badge>}
                  </div>
                  <h2 className="font-semibold text-ink">{l.title}</h2>
                  {l.shortName && <p className="text-sm text-ink-muted">{l.shortName}</p>}
                  <p className="mt-2 line-clamp-3 text-sm text-ink-muted">{l.description}</p>
                  <p className="mt-3 text-xs text-ink-muted">
                    {l.chapterCount} бүлэг · {l.articleCount} зүйл
                  </p>
                  {l.progress && (
                    <>
                      <ProgressBar className="mt-2" value={l.progress.progressPercentage} label="Уншсан" />
                      <p className="mt-1 text-xs text-ink-muted">{Math.round(l.progress.progressPercentage)}% уншсан</p>
                    </>
                  )}
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
