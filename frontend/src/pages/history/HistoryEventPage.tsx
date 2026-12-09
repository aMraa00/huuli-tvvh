import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Card, ErrorState, ExternalSource, ListSkeleton, PageHeader } from '@/components/ui';
import { SpeakButton } from '@/components/SpeakButton';
import { useDocumentTitle } from '@/hooks';
import { useHistoryEventQuery } from '@/store/api';
import { speechSentences } from '@/lib/tts';

export default function HistoryEventPage() {
  const { slug = '' } = useParams();
  const { data, isLoading, isError, refetch } = useHistoryEventQuery(slug, { skip: !slug });
  useDocumentTitle(data?.event.title ?? 'Үйл явдал');

  const speechText = useMemo(() => {
    if (!data) return '';
    const e = data.event;
    return speechSentences([
      e.title,
      e.dateLabel,
      e.summary,
      e.content,
      e.causes?.length ? ['Шалтгаан', ...e.causes] : undefined,
      e.outcomes?.length ? ['Үр дүн', ...e.outcomes] : undefined,
      e.significance
    ]);
  }, [data]);

  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError || !data) return <ErrorState onRetry={refetch} />;

  const { event, topic } = data;
  return (
    <div className="space-y-4">
      <PageHeader
        title={event.title}
        subtitle={event.dateLabel + (event.location ? ` · ${event.location}` : '')}
        back={
          topic ? (
            <Link to={`/history/${topic.slug}`} className="mb-1 inline-block text-sm text-secondary hover:underline">
              ← {topic.title}
            </Link>
          ) : (
            <Link to="/history" className="mb-1 inline-block text-sm text-secondary hover:underline">
              ← Түүх
            </Link>
          )
        }
        actions={<SpeakButton text={speechText} />}
      />
      <Card>
        <p className="text-sm leading-relaxed">{event.summary}</p>
        {event.content && <div className="prose-content mt-4 text-sm" dangerouslySetInnerHTML={{ __html: event.content }} />}
      </Card>
      {!!event.causes?.length && (
        <Card>
          <h2 className="font-semibold">Шалтгаан</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
            {event.causes.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </Card>
      )}
      {!!event.outcomes?.length && (
        <Card>
          <h2 className="font-semibold">Үр дүн</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
            {event.outcomes.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </Card>
      )}
      {!!event.people?.length && (
        <Card>
          <h2 className="font-semibold">Хүмүүс</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {event.people.map((p, i) => (
              <li key={i}>
                {p.name}
                {p.role ? ` — ${p.role}` : ''}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {!!event.sources?.length && (
        <Card>
          <h2 className="font-semibold">Эх сурвалж</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {event.sources.map((s, i) => (
              <li key={i}>
                <ExternalSource url={s.url} title={s.title} />
                {s.pageNumber && <span className="text-ink-muted"> · хуудас {s.pageNumber}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
