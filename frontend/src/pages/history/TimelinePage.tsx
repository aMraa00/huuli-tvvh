import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Badge, ErrorState, ListSkeleton, PageHeader, Segmented } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { useTimelineQuery } from '@/store/api';
import { CATEGORY_LABEL } from '@/lib/format';

export default function TimelinePage() {
  useDocumentTitle('Он цагийн хэлхээс');
  const [category, setCategory] = useState<'all' | 'history' | 'intelligence_history'>('all');
  const { data, isLoading, isError, refetch } = useTimelineQuery(category === 'all' ? undefined : { category });

  return (
    <div>
      <PageHeader title="Он цагийн хэлхээс" subtitle="Баталгаажсан үйл явдлууд он дарааллаар." />
      <div className="mb-4">
        <Segmented
          label="Ангилал"
          value={category}
          onChange={setCategory}
          options={[
            { value: 'all', label: 'Бүгд' },
            { value: 'history', label: 'Түүх' },
            { value: 'intelligence_history', label: 'Тагнуулын түүх' }
          ]}
        />
      </div>
      {isLoading && <ListSkeleton rows={5} />}
      {isError && <ErrorState onRetry={refetch} />}
      {data && (
        <ol className="relative space-y-0 border-l-2 border-primary-100 pl-4">
          {data.items.map((e) => (
            <li key={e._id} className="relative pb-6">
              <span className="absolute -left-[1.35rem] top-1.5 h-3 w-3 rounded-full border-2 border-secondary bg-white" aria-hidden />
              <Link to={`/history/events/${e.slug}`} className="block rounded-xl hover:bg-white">
                <p className="text-xs font-semibold text-secondary">{e.dateLabel}</p>
                <h2 className="font-semibold text-ink">{e.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{e.summary}</p>
                <Badge className="mt-2" tone="slate">
                  {CATEGORY_LABEL[e.category]}
                </Badge>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
