import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, Input, ListSkeleton, PageHeader, Button } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { useSearchQuery } from '@/store/api';

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const qParam = params.get('q') ?? '';
  const [q, setQ] = useState(qParam);
  useDocumentTitle(qParam ? `Хайлт: ${qParam}` : 'Хайлт');
  const { data, isFetching, isError, refetch } = useSearchQuery({ q: qParam }, { skip: !qParam.trim() });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const t = q.trim();
    setParams(t ? { q: t } : {});
  };

  return (
    <div>
      <PageHeader title="Хайлт" subtitle="Хууль, зүйл, түүх, нэр томьёо нэг дор." />
      <form onSubmit={onSubmit} className="mb-4 flex gap-2" role="search">
        <Input aria-label="Хайлтын үг" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Жишээ: 8 дугаар зүйл" className="flex-1" />
        <Button type="submit">Хайх</Button>
      </form>
      {!qParam && <EmptyState title="Хайх үгээ оруулна уу" description="Хамгийн багадаа 1 тэмдэгт." />}
      {qParam && isFetching && <ListSkeleton rows={3} />}
      {qParam && isError && <ErrorState onRetry={refetch} />}
      {data && data.total === 0 && <EmptyState title="Үр дүн олдсонгүй" description={`«${data.q}»-тай таарах мэдээлэл алга.`} />}
      {data && data.total > 0 && (
        <div className="space-y-6">
          <p className="text-sm text-ink-muted">{data.total} илэрц</p>
          {(
            [
              ['Хууль', data.results.laws],
              ['Зүйл', data.results.articles],
              ['Сэдэв', data.results.historyTopics],
              ['Үйл явдал', data.results.historyEvents],
              ['Нэр томьёо', data.results.glossary]
            ] as const
          ).map(([label, items]) =>
            items.length ? (
              <section key={label}>
                <h2 className="mb-2 font-semibold text-primary">{label}</h2>
                <ul className="space-y-2">
                  {items.map((item) => (
                    <li key={item.id}>
                      <Link to={item.link} className="block rounded-xl border border-slate-200 bg-white p-3 hover:border-secondary/40">
                        <p className="font-medium text-ink">{'title' in item ? item.title : 'term' in item ? item.term : 'articleNumber' in item ? `${item.articleNumber}. ${item.articleTitle}` : ''}</p>
                        {'snippet' in item && item.snippet && <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{item.snippet}</p>}
                        {'definition' in item && <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{item.definition}</p>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null
          )}
        </div>
      )}
    </div>
  );
}
