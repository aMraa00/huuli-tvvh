import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge, Card, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import { SpeakButton } from '@/components/SpeakButton';
import { useDocumentTitle } from '@/hooks';
import { useHistoryTopicQuery } from '@/store/api';
import { CATEGORY_LABEL } from '@/lib/format';
import { speechSentences } from '@/lib/tts';

export default function HistoryTopicPage() {
  const { slug = '' } = useParams();
  const { data, isLoading, isError, refetch } = useHistoryTopicQuery(slug, { skip: !slug });
  useDocumentTitle(data?.topic.title ?? 'Сэдэв');

  const speechText = useMemo(() => {
    if (!data) return '';
    const t = data.topic;
    return speechSentences([t.title, t.period, t.summary, ...(t.sections ?? []).flatMap((s) => [s.heading, s.body])]);
  }, [data]);

  if (isLoading) return <ListSkeleton rows={4} />;
  if (isError || !data) return <ErrorState onRetry={refetch} />;

  const { topic, events } = data;
  return (
    <div className="space-y-4">
      <PageHeader
        title={topic.title}
        subtitle={topic.period}
        back={
          <Link to="/history" className="mb-1 inline-block text-sm text-secondary hover:underline">
            ← Түүх
          </Link>
        }
        actions={<SpeakButton text={speechText} />}
      />
      <div className="flex flex-wrap gap-2">
        <Badge tone="blue">{CATEGORY_LABEL[topic.category]}</Badge>
        <Badge tone="slate">{topic.program === 'core' ? 'Үндсэн' : 'Нэмэлт'}</Badge>
      </div>
      <Card>
        <p className="text-sm leading-relaxed text-ink">{topic.summary}</p>
      </Card>
      {topic.sections?.map((s, i) => (
        <Card key={i}>
          <h2 className="font-semibold text-primary">{s.heading}</h2>
          <div className="prose-content mt-2 text-sm" dangerouslySetInnerHTML={{ __html: s.body }} />
        </Card>
      ))}
      <section>
        <h2 className="mb-2 text-lg font-bold text-primary">Үйл явдлууд</h2>
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={e._id}>
              <Link to={`/history/events/${e.slug}`} className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-secondary/40">
                <div className="flex justify-between gap-2">
                  <h3 className="font-medium text-ink">{e.title}</h3>
                  <span className="shrink-0 text-xs text-ink-muted">{e.dateLabel}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{e.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
