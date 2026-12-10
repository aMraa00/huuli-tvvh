import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, ErrorState, LinkButton, ListSkeleton, PageHeader, ProgressBar } from '@/components/ui';
import { useAuth, useDocumentTitle, useToast } from '@/hooks';
import { useFlashcardsQuery, useReviewFlashcardMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { enqueue } from '@/lib/offlineDb';
import { CATEGORY_LABEL } from '@/lib/format';

type Rating = 'again' | 'hard' | 'good' | 'easy';

export default function FlashcardsPage() {
  useDocumentTitle('Флаш карт');
  const { isAuthed } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const category = params.get('category') ?? undefined;
  const topicId = params.get('topicId') ?? undefined;
  const { data, isLoading, isError, refetch } = useFlashcardsQuery({ mode: isAuthed ? 'due' : 'new', limit: 30, category, topicId });
  const [review] = useReviewFlashcardMutation();
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);

  const cards = data?.cards ?? [];
  const card = cards[i];
  const total = cards.length;
  const progress = total ? ((done) / total) * 100 : 0;

  const ratings = useMemo(
    () =>
      [
        { v: 'again' as Rating, label: 'Дахин', variant: 'danger' as const },
        { v: 'hard' as Rating, label: 'Хэцүү', variant: 'outline' as const },
        { v: 'good' as Rating, label: 'Сайн', variant: 'secondary' as const },
        { v: 'easy' as Rating, label: 'Амар', variant: 'primary' as const }
      ] as const,
    []
  );

  const rate = async (rating: Rating) => {
    if (!card) return;
    try {
      if (!isAuthed) {
        toast('info', 'Явц хадгалахын тулд нэвтэрнэ үү. Дараагийн карт руу шилжинэ.');
      } else if (!navigator.onLine) {
        await enqueue('flashcard_review', { flashcardId: card._id, rating, reviewedAt: new Date().toISOString() });
        toast('info', 'Офлайн хадгаллаа — холбогдоход синк хийнэ.');
      } else {
        await review({ id: card._id, rating }).unwrap();
      }
      setDone((d) => d + 1);
      setFlipped(false);
      if (i + 1 >= total) setI(total);
      else setI((x) => x + 1);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError) return <ErrorState onRetry={refetch} />;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader
        title="Флаш карт"
        subtitle={isAuthed ? `Хүлээгдэж буй: ${data?.dueCount ?? 0} · Шинэ: ${data?.newCount ?? 0}` : 'Зочин горим — явц хадгалагдахгүй'}
      />
      <ProgressBar value={progress} label="Явц" />
      {!total && <EmptyState title="Карт алга" description="Одоогоор давтлага хийх карт байхгүй." action={<LinkButton to="/games">Буцах</LinkButton>} />}
      {card && i < total && (
        <>
          <button type="button" className="w-full text-left" onClick={() => setFlipped((f) => !f)} aria-pressed={flipped}>
            <Card className="min-h-[220px]">
              <p className="text-xs text-ink-muted">
                {CATEGORY_LABEL[card.category]} · {card.topicLabel}
              </p>
              <p className="mt-4 text-lg font-semibold text-ink">{flipped ? card.back : card.front}</p>
              {flipped && card.explanation && <p className="mt-3 text-sm text-ink-muted">{card.explanation}</p>}
              <p className="mt-6 text-xs text-ink-muted">{flipped ? 'Урд тал руу эргүүлэх' : 'Ар талыг харах — товшино уу'}</p>
            </Card>
          </button>
          {flipped && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ratings.map((r) => (
                <Button key={r.v} variant={r.variant} onClick={() => void rate(r.v)}>
                  {r.label}
                </Button>
              ))}
            </div>
          )}
          <p className="text-center text-sm text-ink-muted">
            {i + 1} / {total}
          </p>
        </>
      )}
      {total > 0 && i >= total && (
        <EmptyState title="Дууслаа" description={`${done} карт давтагдлаа.`} action={<LinkButton to="/games">Тоглоом руу</LinkButton>} />
      )}
    </div>
  );
}
