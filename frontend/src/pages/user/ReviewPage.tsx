import { Link } from 'react-router-dom';
import { Badge, Card, EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { useMistakesQuery } from '@/store/api';
import { formatDate } from '@/lib/format';

export default function ReviewPage() {
  useDocumentTitle('Давтлага');
  const { data, isLoading, isError, refetch } = useMistakesQuery({ resolved: false });

  return (
    <div>
      <PageHeader title="Давтлага" subtitle="Алдсан асуултууд. Дуусаагүй шалгалтад орсон асуултын хариу нуугдана." />
      {isLoading && <ListSkeleton rows={3} />}
      {isError && <ErrorState onRetry={refetch} />}
      {data && !data.items.length && <EmptyState title="Алдаа алга" description="Сайн байна! Шинэ алдаа бүртгэгдээгүй." />}
      <ul className="space-y-3">
        {(data?.items ?? []).map((m) => (
          <li key={m._id}>
            <Card>
              <div className="mb-2 flex flex-wrap gap-2">
                <Badge tone="red">{m.wrongCount}× алдсан</Badge>
                {m.locked && <Badge tone="gold">Шалгалтад түгжигдсэн</Badge>}
                <Badge tone="slate">{m.topicLabel}</Badge>
              </div>
              <p className="font-medium">{m.questionId?.questionText ?? 'Асуулт устсан'}</p>
              {!m.locked && m.questionId?.explanation && <p className="mt-2 text-sm text-ink-muted">{m.questionId.explanation}</p>}
              {!m.locked && m.questionId?.correctAnswer !== undefined && (
                <p className="mt-1 text-sm text-success">Зөв хариу: {String(m.questionId.correctAnswer)}</p>
              )}
              <p className="mt-2 text-xs text-ink-muted">Сүүлд: {formatDate(m.lastWrongAt, true)}</p>
              <Link to="/games/flashcards" className="mt-2 inline-block text-sm text-secondary hover:underline">
                Флаш картаар давтах
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
