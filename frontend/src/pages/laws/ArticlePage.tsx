import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useMemo } from 'react';
import { Badge, Button, Card, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import { useAuth, useDocumentTitle, useStudyTimer, useToast } from '@/hooks';
import { api, useLawArticleQuery, useSaveReadingProgressMutation } from '@/store/api';
import { useAppSelector } from '@/store';
import { articleLabel, cx } from '@/lib/format';
import { SpeakButton } from '@/components/SpeakButton';
import { articleSpeech, dottedNumberSpeech } from '@/lib/mnSpeech';
import { Bookmark, Minus, Plus } from 'lucide-react';
import { setReader } from '@/store/uiSlice';
import { useAppDispatch } from '@/store';

export default function ArticlePage() {
  const { slug = '', articleId = '' } = useParams();
  const { isAuthed } = useAuth();
  useStudyTimer(isAuthed);
  const toast = useToast();
  const dispatch = useAppDispatch();
  const reader = useAppSelector((s) => s.ui.reader);
  const { data, isLoading, isError, refetch } = useLawArticleQuery({ slug, articleId }, { skip: !slug || !articleId });
  const [saveProgress] = useSaveReadingProgressMutation();
  const prefetchArticle = api.usePrefetch('lawArticle');
  const navigate = useNavigate();
  const location = useLocation();
  const autoplay = (location.state as { autoplay?: boolean } | null)?.autoplay === true;
  useDocumentTitle(data ? articleLabel(data.article.articleNumber) : 'Зүйл');

  useEffect(() => {
    if (data?.next) prefetchArticle({ slug, articleId: data.next._id });
  }, [data, slug, prefetchArticle]);

  const continueToNext = () => {
    if (!data?.next) {
      navigate(location.pathname, { replace: true, state: null });
      toast('info', 'Хуулийн төгсгөл хүртэл уншиж дууслаа');
      return;
    }
    navigate(`/laws/${slug}/articles/${data.next._id}`, { state: { autoplay: true } });
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (!isAuthed || !data) return;
    void saveProgress({
      contentType: 'law',
      contentId: data.law._id,
      completedItem: data.article._id,
      lastPosition: { articleId: data.article._id, label: articleLabel(data.article.articleNumber), scrollRatio: 0 },
      totalItems: data.law.articleCount
    }).catch(() => undefined);
  }, [isAuthed, data, saveProgress]);

  const text = useMemo(() => {
    if (!data) return '';
    if (data.article.clauses?.length) {
      return data.article.clauses
        .map((c) => {
          // 3.1.1 → гуравын нэгийн нэг
          const num = c.number ? `${dottedNumberSpeech(c.number)}. ` : '';
          const body = c.text.trim().replace(/[.!?…]\s*$/, '');
          return `${num}${body}.`;
        })
        .join(' ');
    }
    return data.article.officialText;
  }, [data]);

  if (isLoading) return <ListSkeleton rows={4} />;
  if (isError || !data) return <ErrorState onRetry={refetch} />;

  const { law, article, prev, next } = data;
  const themeClass = reader.theme === 'dark' ? 'reader-dark' : reader.theme === 'sepia' ? 'reader-sepia' : 'reader-light';

  return (
    <div className="space-y-4">
      <PageHeader
        title={articleLabel(article.articleNumber)}
        subtitle={article.articleTitle || law.shortName || law.title}
        back={
          <Link to={`/laws/${slug}`} className="mb-1 inline-block text-sm text-secondary hover:underline">
            ← {law.shortName || law.title}
          </Link>
        }
        actions={
          <div className="flex flex-wrap gap-1">
            <Button
              variant="outline"
              size="sm"
              aria-label="Үсэг багасгах"
              onClick={() => dispatch(setReader({ fontSize: reader.fontSize - 1 }))}
              icon={<Minus className="h-4 w-4" />}
            />
            <span className="flex min-h-touch items-center px-2 text-sm text-ink-muted">{reader.fontSize}px</span>
            <Button
              variant="outline"
              size="sm"
              aria-label="Үсэг томруулах"
              onClick={() => dispatch(setReader({ fontSize: reader.fontSize + 1 }))}
              icon={<Plus className="h-4 w-4" />}
            />
            <SpeakButton
              key={article._id}
              text={text}
              preface={articleSpeech(article.articleNumber)}
              autoStart={autoplay}
              onFinished={continueToNext}
              onStop={() => navigate(location.pathname, { replace: true, state: null })}
            />
            {!isAuthed && (
              <Button variant="ghost" size="sm" onClick={() => toast('info', 'Хадгалахын тулд нэвтэрнэ үү')} icon={<Bookmark className="h-4 w-4" />}>
                Хадгалах
              </Button>
            )}
          </div>
        }
      />

      {article.repealed && <Badge tone="red">Хүчингүй болсон зүйл</Badge>}

      <article
        className={cx('reader rounded-2xl border border-slate-200 p-4 sm:p-6', themeClass)}
        style={{ fontSize: reader.fontSize, lineHeight: reader.lineHeight }}
      >
        {article.chapterTitle && <p className="mb-3 text-sm opacity-70">{article.chapterTitle}</p>}
        {article.clauses?.length ? (
          <div className="space-y-3">
            {article.clauses.map((c) => (
              <p key={c._id} className={cx(c.struck && 'line-through opacity-60')}>
                {c.number && <span className="mr-1 font-semibold">{c.number}.</span>}
                {c.text}
              </p>
            ))}
          </div>
        ) : (
          <div className="whitespace-pre-wrap">{article.officialText}</div>
        )}
      </article>

      {article.simplifiedStatus === 'published' && article.simplifiedExplanation && (
        <Card>
          <h2 className="font-semibold text-ink">Хялбар тайлбар</h2>
          <p className="mt-2 text-sm text-ink-muted">{article.simplifiedExplanation}</p>
        </Card>
      )}

      <nav className="flex justify-between gap-2">
        {prev ? (
          <Link className="text-sm text-secondary hover:underline" to={`/laws/${slug}/articles/${prev._id}`}>
            ← {articleLabel(prev.articleNumber)}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link className="text-sm text-secondary hover:underline" to={`/laws/${slug}/articles/${next._id}`}>
            {articleLabel(next.articleNumber)} →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
