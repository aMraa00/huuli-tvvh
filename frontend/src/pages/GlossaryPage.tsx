import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, Input, ListSkeleton, PageHeader } from '@/components/ui';
import { useDebounce, useDocumentTitle } from '@/hooks';
import { useGlossaryQuery } from '@/store/api';

export default function GlossaryPage() {
  useDocumentTitle('Нэр томьёо');
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const dq = useDebounce(q, 300);
  const { data, isLoading, isError, refetch } = useGlossaryQuery(dq ? { q: dq } : undefined);

  const groups = useMemo(() => {
    const map = new Map<string, NonNullable<typeof data>['items']>();
    for (const item of data?.items ?? []) {
      const letter = (item.term[0] ?? '#').toLocaleUpperCase('mn');
      if (!map.has(letter)) map.set(letter, []);
      map.get(letter)!.push(item);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'mn'));
  }, [data]);

  return (
    <div>
      <PageHeader title="Нэр томьёо" subtitle="Хуулийн албан эхээс авсан тодорхойлолтууд." />
      <Input
        label="Хайх"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          const next = new URLSearchParams(params);
          if (e.target.value) next.set('q', e.target.value);
          else next.delete('q');
          setParams(next, { replace: true });
        }}
        placeholder="Нэр томьёо…"
        className="mb-4"
      />
      {isLoading && <ListSkeleton rows={4} />}
      {isError && <ErrorState onRetry={refetch} />}
      {data && !data.items.length && <EmptyState title="Олдсонгүй" description="Өөр түлхүүр үгээр хайна уу." />}
      {groups.map(([letter, items]) => (
        <section key={letter} className="mb-4">
          <h2 className="mb-2 text-sm font-bold text-primary">{letter}</h2>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {items.map((g) => (
              <li key={g._id} className="px-4 py-3">
                <h3 className="font-semibold text-ink">{g.term}</h3>
                <p className="mt-1 text-sm text-ink-muted">{g.definition}</p>
                {g.lawId && typeof g.lawId === 'object' && (
                  <Link to={`/laws/${g.lawId.slug}`} className="mt-1 inline-block text-xs text-secondary hover:underline">
                    {g.lawId.title}
                    {g.articleNumber ? ` · ${g.articleNumber}-р зүйл` : ''}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
