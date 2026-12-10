import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CloudDownload,
  Gamepad2,
  Lightbulb,
  ListChecks,
  NotebookPen,
  Scale,
  Target
} from 'lucide-react';
import { Badge, Button, Card, ErrorState, ExternalSource, ListSkeleton, Modal, PageHeader, ProgressBar, Textarea } from '@/components/ui';
import { ItIcon } from '@/components/it/ItIcon';
import { RichText } from '@/components/it/RichText';
import { SpeakButton } from '@/components/SpeakButton';
import { useAuth, useDocumentTitle, useStudyTimer, useToast } from '@/hooks';
import {
  useAddBookmarkMutation,
  useAddNoteMutation,
  useBookmarksQuery,
  useItChapterQuery,
  useItShortcutsQuery,
  useRemoveBookmarkMutation,
  useSaveReadingProgressMutation,
  useStartExamMutation
} from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { getPack, putPack } from '@/lib/offlineDb';
import { cx, formatDate } from '@/lib/format';
import type { ItChapterDetail } from '@/types';

type ReadMode = 'full' | 'short' | 'exam' | 'terms' | 'formulas' | 'shortcuts' | 'visual' | 'offline';

const MODES: { value: ReadMode; label: string }[] = [
  { value: 'full', label: 'Бүтэн' },
  { value: 'short', label: 'Товч' },
  { value: 'exam', label: 'Шалгалтын хураангуй' },
  { value: 'terms', label: 'Нэр томьёо' },
  { value: 'formulas', label: 'Томьёо' },
  { value: 'shortcuts', label: 'Товчлол' },
  { value: 'visual', label: 'Хүснэгт, алхам' },
  { value: 'offline', label: 'Офлайн' }
];

const packKey = (slug: string) => `it:chapter:${slug}`;

export default function ItChapterPage() {
  const { slug = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { isAuthed } = useAuth();
  const online = useItChapterQuery(slug, { skip: !slug });
  const [cached, setCached] = useState<(ItChapterDetail & { savedAt?: string }) | null>(null);
  const [mode, setMode] = useState<ReadMode>('full');
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [saveProgress] = useSaveReadingProgressMutation();
  const [addBookmark] = useAddBookmarkMutation();
  const [removeBookmark] = useRemoveBookmarkMutation();
  const [addNote, noteState] = useAddNoteMutation();
  const [startExam, examState] = useStartExamMutation();
  useStudyTimer(isAuthed);

  useEffect(() => {
    let alive = true;
    void getPack<ItChapterDetail & { savedAt?: string }>(packKey(slug)).then((d) => alive && setCached(d ?? null));
    return () => {
      alive = false;
    };
  }, [slug]);

  const data = online.data ?? (online.isError ? cached : null);
  const ch = data?.chapter;
  useDocumentTitle(ch?.title ?? 'МТ бүлэг');

  useEffect(() => {
    setCompleted(new Set(online.data?.progress?.completedItems ?? []));
    setMode('full');
  }, [online.data?.chapter._id, online.data?.progress?.completedItems]);

  const bookmarks = useBookmarksQuery({ contentType: 'it_chapter', contentId: ch?._id ?? '' }, { skip: !isAuthed || !ch?._id });
  const bookmark = bookmarks.data?.items[0];
  const needShortcuts = mode === 'shortcuts' && !!ch?.shortcutApps?.length;
  const shortcuts = useItShortcutsQuery(undefined, { skip: !needShortcuts });
  const chapterShortcuts = useMemo(
    () => (shortcuts.data?.items ?? []).filter((s) => ch?.shortcutApps?.includes(s.app)),
    [shortcuts.data, ch?.shortcutApps]
  );

  if (online.isLoading && !cached) return <ListSkeleton rows={4} />;
  if (!data || !ch) return <ErrorState message={online.isError ? 'Бүлэг ачаалж чадсангүй. Офлайн хадгалаагүй байна.' : undefined} onRetry={online.refetch} />;

  const total = ch.sections.length;
  const pct = total ? (completed.size / total) * 100 : 0;

  const markRead = async (key: string, heading: string) => {
    if (!isAuthed) {
      toast('info', 'Уншсан явцаа хадгалахын тулд нэвтэрнэ үү');
      return;
    }
    setCompleted((cur) => new Set(cur).add(key));
    try {
      await saveProgress({ contentType: 'it', contentId: ch._id, completedItem: key, lastPosition: { label: heading } }).unwrap();
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const toggleBookmark = async () => {
    if (!isAuthed) return nav(`/login?next=/it/${slug}`);
    try {
      if (bookmark) {
        await removeBookmark(bookmark._id).unwrap();
        toast('info', 'Хадгалснаас хаслаа');
      } else {
        await addBookmark({ contentType: 'it_chapter', contentId: ch._id, title: ch.title, subtitle: `МТ · ${ch.number}-р бүлэг`, link: `/it/${slug}` }).unwrap();
        toast('success', 'Хадгаллаа');
      }
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const saveNote = async () => {
    if (!noteText.trim()) return;
    try {
      await addNote({ contentType: 'it_chapter', contentId: ch._id, title: ch.title, link: `/it/${slug}`, selectedText: '', noteText: noteText.trim(), highlightColor: 'none' }).unwrap();
      toast('success', 'Тэмдэглэл хадгалагдлаа');
      setNoteText('');
      setNoteOpen(false);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const selfCheck = async () => {
    try {
      const res = await startExam({ title: `Өөрийгөө шалгах: ${ch.title}`, examType: 'it', categories: ['it'], topicIds: [ch._id], questionCount: 10, duration: 0, mode: 'practice' }).unwrap();
      nav(`/exams/session/${res.id}`);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const saveOffline = async () => {
    if (!online.data) return;
    const savedAt = new Date().toISOString();
    await putPack(packKey(slug), { ...online.data, savedAt });
    setCached({ ...online.data, savedAt });
    toast('success', 'Офлайн уншихаар хадгаллаа');
  };

  const show = (...modes: ReadMode[]) => modes.includes(mode);
  const memorizeBlock = ch.memorize.length > 0 && (
    <Section title="Цээжлэх зүйлс" icon={<Brain className="h-5 w-5" />}>
      <ul className="grid gap-2 sm:grid-cols-2">
        {ch.memorize.map((m, i) => (
          <li key={i} className="rounded-xl border border-accent/40 bg-accent-50 px-3 py-2 text-sm text-ink">
            {m}
          </li>
        ))}
      </ul>
    </Section>
  );

  return (
    <div className="mx-auto max-w-3xl pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <PageHeader
        back={
          <Link to="/it" className="mb-1 inline-flex items-center gap-1 text-sm text-secondary hover:underline">
            <ChevronLeft className="h-4 w-4" aria-hidden /> IT Academy
          </Link>
        }
        title={`${ch.number}. ${ch.title}`}
        subtitle={ch.summary}
        actions={<SpeakButton text={[ch.title, ch.summary, ...ch.sections.map((s) => `${s.heading}. ${s.body}`)].join('\n')} />}
      />

      {online.isError && cached && (
        <p className="mb-3 rounded-xl bg-accent-50 p-3 text-sm text-ink">Офлайн хуулбар харуулж байна ({formatDate(cached.savedAt, true)}).</p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary-50 text-secondary">
          <ItIcon name={ch.icon} className="h-5 w-5" />
        </span>
        <Badge tone="navy">{data.questionCount} асуулт</Badge>
        <Badge tone="blue">{data.flashcardCount} карт</Badge>
        {ch.versionNote && <Badge tone="gold">{ch.versionNote}</Badge>}
      </div>

      {isAuthed && (
        <div className="mb-4">
          <div className="mb-1 flex justify-between text-xs text-ink-muted">
            <span>Уншсан хэсэг</span>
            <span>
              {completed.size}/{total}
            </span>
          </div>
          <ProgressBar value={pct} label="Бүлгийн уншсан хувь" tone={pct >= 100 ? 'success' : 'primary'} />
        </div>
      )}

      <div role="tablist" aria-label="Унших горим" className="no-scrollbar -mx-3 mb-4 flex gap-1.5 overflow-x-auto px-3 pb-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="tab"
            aria-selected={mode === m.value}
            onClick={() => setMode(m.value)}
            className={cx(
              'min-h-[40px] shrink-0 rounded-full border px-3 text-sm font-medium transition',
              mode === m.value ? 'border-primary bg-primary text-white' : 'border-slate-300 bg-white text-ink hover:border-secondary'
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {show('full', 'short') && ch.objectives.length > 0 && (
          <Section title="Суралцах зорилго" icon={<Target className="h-5 w-5" />}>
            <ul className="space-y-1.5">
              {ch.objectives.map((o, i) => (
                <li key={i} className="flex gap-2 text-sm text-ink">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  {o}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {show('full') &&
          ch.sections.map((s) => {
            const done = completed.has(s.key);
            return (
              <Card key={s.key} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold text-primary">{s.heading}</h2>
                  <SpeakButton text={`${s.heading}. ${s.body}`} />
                </div>
                <RichText text={s.body} />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant={done ? 'ghost' : 'outline'}
                    disabled={done}
                    icon={<CheckCircle2 className={cx('h-4 w-4', done && 'text-success')} />}
                    onClick={() => void markRead(s.key, s.heading)}
                  >
                    {done ? 'Уншсан' : 'Уншсан гэж тэмдэглэх'}
                  </Button>
                </div>
              </Card>
            );
          })}

        {show('full', 'terms') && ch.terms.length > 0 && (
          <Section title="Нэр томьёо (EN — MN)" icon={<ListChecks className="h-5 w-5" />}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3">Англи</th>
                    <th className="py-2 pr-3">Монгол</th>
                    <th className="py-2">Тайлбар</th>
                  </tr>
                </thead>
                <tbody>
                  {ch.terms.map((t, i) => (
                    <tr key={i} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3 font-medium text-ink">
                        {t.abbr && <span className="mr-1 font-mono text-secondary">{t.abbr}</span>}
                        {t.en}
                      </td>
                      <td className="py-2 pr-3 text-ink">{t.mn}</td>
                      <td className="py-2 text-ink-muted">{t.def}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        )}

        {show('full', 'visual') &&
          ch.tables.map((t, i) => (
            <Section key={`t${i}`} title={t.title}>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr>
                      {t.headers.map((h, j) => (
                        <th key={j} className="border border-slate-200 bg-slate-50 px-2 py-1.5 font-semibold text-ink">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) => (
                          <td key={k} className="border border-slate-200 px-2 py-1.5 align-top text-ink">
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          ))}

        {show('full', 'visual') &&
          ch.steps.map((s, i) => (
            <Section key={`s${i}`} title={s.title}>
              <ol className="space-y-2">
                {s.items.map((it, j) => (
                  <li key={j} className="flex gap-3 text-sm text-ink">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-white">{j + 1}</span>
                    {it}
                  </li>
                ))}
              </ol>
            </Section>
          ))}

        {show('full', 'formulas') && (ch.formulas?.length ?? 0) > 0 && (
          <Section title="Томьёо">
            <ul className="space-y-3">
              {ch.formulas!.map((f, i) => (
                <li key={i} className="rounded-xl border border-slate-200 p-3">
                  <p className="font-semibold text-ink">{f.name}</p>
                  <p className="mt-1 font-mono text-sm text-secondary">{f.syntax}</p>
                  <p className="mt-1 font-mono text-sm text-ink">{f.example}</p>
                  {f.note && <p className="mt-1 text-xs text-ink-muted">{f.note}</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}
        {mode === 'formulas' && !(ch.formulas?.length ?? 0) && <EmptyNote text="Энэ бүлэгт томьёо байхгүй." />}

        {mode === 'shortcuts' &&
          (ch.shortcutApps?.length ? (
            <Section title="Энэ бүлгийн товчлол">
              {shortcuts.isLoading ? (
                <ListSkeleton rows={2} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {chapterShortcuts.map((s) => (
                    <li key={s.id} className="flex items-start gap-3 py-2 text-sm">
                      <kbd className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs font-semibold text-ink">{s.keys}</kbd>
                      <span className="text-ink">{s.mn}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Link to="/it/reference/shortcuts" className="mt-3 inline-block text-sm text-secondary hover:underline">
                Бүх товчлол →
              </Link>
            </Section>
          ) : (
            <EmptyNote text="Энэ бүлэгт тусгай товчлол хамаарахгүй." />
          ))}

        {show('full') && ch.examples.length > 0 && (
          <Section title="Жишээ" icon={<Lightbulb className="h-5 w-5" />}>
            <ul className="space-y-2">
              {ch.examples.map((e, i) => (
                <li key={i} className="rounded-xl bg-slate-50 p-3 text-sm text-ink">
                  <RichText text={e} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {show('full', 'exam') && ch.mistakes.length > 0 && (
          <Section title="Түгээмэл алдаа" icon={<AlertTriangle className="h-5 w-5" />}>
            <ul className="space-y-1.5">
              {ch.mistakes.map((m, i) => (
                <li key={i} className="rounded-xl border border-danger/20 bg-danger-50 px-3 py-2 text-sm text-ink">
                  {m}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {show('full', 'short', 'exam') && memorizeBlock}

        {show('full', 'exam') && ch.examSummary.length > 0 && (
          <Section title="Шалгалтад зориулсан хураангуй" icon={<ClipboardCheck className="h-5 w-5" />}>
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
              {ch.examSummary.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </Section>
        )}

        {show('full') && (ch.labLinks?.length ?? 0) > 0 && (
          <Section title="Дадлага">
            <div className="flex flex-wrap gap-2">
              {ch.labLinks!.map((l) => (
                <Link key={l.to} to={l.to} className="rounded-xl border border-secondary/40 bg-secondary-50 px-3 py-2 text-sm font-medium text-secondary hover:bg-secondary/10">
                  {l.label}
                </Link>
              ))}
            </div>
          </Section>
        )}

        {show('full', 'short') && ch.conclusion && (
          <Section title="Дүгнэлт">
            <RichText text={ch.conclusion} className="text-sm" />
          </Section>
        )}

        {show('full', 'exam') && (
          <Card className="flex flex-col items-start gap-2 border-secondary/30 bg-secondary-50 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-ink">Өөрийгөө шалгах</p>
              <p className="text-sm text-ink-muted">Энэ бүлгээс 10 асуулт, хариулт бүрийн дараа тайлбар гарна.</p>
            </div>
            <Button loading={examState.isLoading} onClick={() => void selfCheck()} disabled={data.questionCount < 1}>
              Эхлэх
            </Button>
          </Card>
        )}

        {show('full') && data.laws.length > 0 && (
          <Section title="Холбогдох хууль" icon={<Scale className="h-5 w-5" />}>
            <ul className="space-y-1">
              {data.laws.map((l) => (
                <li key={l._id}>
                  <Link to={`/laws/${l.slug}`} className="text-sm text-secondary hover:underline">
                    {l.title}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {show('full', 'short', 'exam') && ch.sources.length > 0 && (
          <Section title="Эх сурвалж">
            <ul className="space-y-1.5 text-sm">
              {ch.sources.map((s, i) => (
                <li key={i}>
                  <ExternalSource url={s.url} title={`${s.publisher} — ${s.title}`} />
                  {s.accessedAt && <span className="ml-1 text-xs text-ink-muted">(хандсан: {formatDate(s.accessedAt)})</span>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {mode === 'offline' && (
          <Card className="space-y-3">
            <p className="text-sm text-ink">Энэ бүлгийг төхөөрөмждөө хадгалснаар интернэтгүй үед нээж уншина. Асуулт, тоглоом сервертэй холбогдох шаардлагатай.</p>
            <p className="text-sm text-ink-muted">{cached?.savedAt ? `Сүүлд хадгалсан: ${formatDate(cached.savedAt, true)}` : 'Одоогоор хадгалаагүй.'}</p>
            <Button icon={<CloudDownload className="h-4 w-4" />} onClick={() => void saveOffline()} disabled={!online.data}>
              {cached ? 'Шинэчилж хадгалах' : 'Офлайн хадгалах'}
            </Button>
          </Card>
        )}

        <nav className="grid grid-cols-2 gap-2 pt-2" aria-label="Бүлэг солих">
          {data.prev ? (
            <Link to={`/it/${data.prev.slug}`} className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-3 text-sm text-ink hover:border-secondary/40">
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">
                {data.prev.number}. {data.prev.title}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {data.next && (
            <Link to={`/it/${data.next.slug}`} className="flex items-center justify-end gap-1 rounded-2xl border border-slate-200 bg-white p-3 text-right text-sm text-ink hover:border-secondary/40">
              <span className="truncate">
                {data.next.number}. {data.next.title}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
            </Link>
          )}
        </nav>
      </div>

      {/* Доод үйлдлийн мөр */}
      <nav
        className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:sticky md:bottom-3 md:mt-6 md:rounded-2xl md:border md:shadow-card"
        aria-label="Бүлгийн үйлдэл"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-6 gap-1 px-2 py-1.5">
          <BarButton label="Өмнөх" disabled={!data.prev} onClick={() => data.prev && nav(`/it/${data.prev.slug}`)}>
            <ChevronLeft className="h-5 w-5" />
          </BarButton>
          <BarButton label="Цээжлэх" onClick={() => nav(`/games/flashcards?category=it&topicId=${ch._id}`)}>
            <Brain className="h-5 w-5" />
          </BarButton>
          <BarButton label="Тоглоом" onClick={() => nav(`/games/it-quiz?topicId=${ch._id}&title=${encodeURIComponent(ch.title)}`)}>
            <Gamepad2 className="h-5 w-5" />
          </BarButton>
          <BarButton label="Шалгалт" onClick={() => nav(`/exams/setup?templateSlug=it-ch-${slug}`)}>
            <ClipboardCheck className="h-5 w-5" />
          </BarButton>
          <BarButton label={bookmark ? 'Хадгалсан' : 'Хадгалах'} active={!!bookmark} onClick={() => void toggleBookmark()}>
            {bookmark ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
          </BarButton>
          <BarButton label="Тэмдэглэл" onClick={() => (isAuthed ? setNoteOpen(true) : nav(`/login?next=/it/${slug}`))}>
            <NotebookPen className="h-5 w-5" />
          </BarButton>
        </div>
      </nav>

      <Modal
        open={noteOpen}
        onClose={() => setNoteOpen(false)}
        title={`Тэмдэглэл · ${ch.title}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setNoteOpen(false)}>
              Болих
            </Button>
            <Button loading={noteState.isLoading} disabled={!noteText.trim()} onClick={() => void saveNote()}>
              Хадгалах
            </Button>
          </>
        }
      >
        <Textarea label="Тэмдэглэл" value={noteText} onChange={(e) => setNoteText(e.target.value)} maxLength={10000} rows={6} />
        <Link to="/notes" className="mt-2 inline-block text-sm text-secondary hover:underline">
          Бүх тэмдэглэл →
        </Link>
      </Modal>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-primary">
        {icon && <span className="text-secondary">{icon}</span>}
        {title}
      </h2>
      {children}
    </Card>
  );
}

function EmptyNote({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-ink-muted">{text}</p>;
}

function BarButton({ label, onClick, disabled, active, children }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition disabled:opacity-40',
        active ? 'text-accent-700' : 'text-ink hover:bg-slate-100'
      )}
    >
      {children}
      {label}
    </button>
  );
}
