import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, ErrorState, ListSkeleton, PageHeader, Segmented } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { useHistoryTopicsQuery } from '@/store/api';
import { CATEGORY_LABEL } from '@/lib/format';

export default function HistoryPage() {
  useDocumentTitle('Түүх');
  const [program, setProgram] = useState<'all' | 'core' | 'additional'>('all');
  const { data, isLoading, isError, refetch } = useHistoryTopicsQuery(program === 'all' ? undefined : { program });

  return (
    <div>
      <PageHeader title="Түүх" subtitle="Зөвхөн баталгаажсан, нийтэд нээлттэй мэдээлэл. Нууц ажиллагаа орсонгүй." />
      <div className="mb-4">
        <Segmented
          label="Хөтөлбөр"
          value={program}
          onChange={setProgram}
          options={[
            { value: 'all', label: 'Бүгд' },
            { value: 'core', label: 'Үндсэн' },
            { value: 'additional', label: 'Нэмэлт' }
          ]}
        />
      </div>
      {isLoading && <ListSkeleton rows={4} />}
      {isError && <ErrorState onRetry={refetch} />}
      {data && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.items.map((t) => (
            <li key={t._id}>
              <Link to={`/history/${t.slug}`}>
                <Card className="h-full hover:border-secondary/40">
                  <div className="mb-2 flex flex-wrap gap-1">
                    <Badge tone={t.category === 'intelligence_history' ? 'gold' : 'blue'}>{CATEGORY_LABEL[t.category]}</Badge>
                    <Badge tone="slate">{t.program === 'core' ? 'Үндсэн' : 'Нэмэлт'}</Badge>
                  </div>
                  <h2 className="font-semibold text-ink">{t.title}</h2>
                  <p className="mt-1 text-xs text-ink-muted">{t.period}</p>
                  <p className="mt-2 line-clamp-3 text-sm text-ink-muted">{t.summary}</p>
                  <p className="mt-3 text-xs text-ink-muted">{t.eventCount ?? 0} үйл явдал</p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
