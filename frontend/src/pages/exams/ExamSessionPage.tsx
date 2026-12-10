import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, Clock, Eraser, Flag, LayoutGrid, Loader2, LogOut, Send } from 'lucide-react';
import { Button, ErrorState, IconButton, ListSkeleton, Modal } from '@/components/ui';
import { QuestionView } from '@/components/exam/QuestionView';
import { useDocumentTitle, useToast } from '@/hooks';
import { useExamAttemptQuery, useSaveExamAnswerMutation, useSubmitExamMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { formatDuration, cx } from '@/lib/format';
import type { AnswerValue, ExamQuestion } from '@/types';

const posKey = (id: string) => `sa_exam_pos:${id}`;
const flagKey = (id: string) => `sa_exam_flags:${id}`;

function readFlags(id: string): Set<number> {
  try {
    const raw = JSON.parse(localStorage.getItem(flagKey(id)) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.filter((n): n is number => Number.isInteger(n)) : []);
  } catch {
    return new Set();
  }
}

function isAnswered(q: ExamQuestion) {
  const a = q.answer;
  if (a === undefined || a === null || a === '') return false;
  if (Array.isArray(a)) return a.length > 0;
  if (typeof a === 'object') return Object.keys(a).length > 0;
  return true;
}

function readPos(id: string): number | null {
  try {
    const v = localStorage.getItem(posKey(id));
    return v == null ? null : Number(v);
  } catch {
    return null;
  }
}

export default function ExamSessionPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { data, isLoading, isError, refetch } = useExamAttemptQuery(id, { skip: !id, pollingInterval: 60_000, refetchOnFocus: true });
  const [saveAnswer] = useSaveExamAnswerMutation();
  const [submit, submitState] = useSubmitExamMutation();
  const [index, setIndex] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [saving, setSaving] = useState(0);
  const [flags, setFlags] = useState<Set<number>>(() => readFlags(id));
  const [clearNonce, setClearNonce] = useState(0);
  const warned = useRef(false);

  const toggleFlag = (n: number) =>
    setFlags((cur) => {
      const next = new Set(cur);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      try {
        localStorage.setItem(flagKey(id), JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  useDocumentTitle(data?.title ?? 'Шалгалт');

  // Зогссон байрлалаас, эсвэл эхний хариулаагүй асуултаас үргэлжлүүлнэ
  useEffect(() => {
    if (!data || index !== null) return;
    const saved = readPos(data.id);
    const firstOpen = data.questions.findIndex((q) => !isAnswered(q));
    const start = saved != null && saved >= 0 && saved < data.questionCount ? saved : Math.max(0, firstOpen);
    setIndex(start);
    if (data.answeredCount > 0) toast('info', `Үргэлжлүүлж байна: ${data.answeredCount}/${data.questionCount} хариулсан`);
  }, [data, index, toast]);

  useEffect(() => {
    if (index == null || !id) return;
    try {
      localStorage.setItem(posKey(id), String(index));
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0 });
  }, [index, id]);

  useEffect(() => {
    if (!data || data.status !== 'in_progress' || data.remainingSec == null) {
      setRemaining(data?.remainingSec ?? null);
      return;
    }
    const end = Date.now() + data.remainingSec * 1000;
    const tick = () => setRemaining(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [data?.id, data?.serverNow, data?.remainingSec, data?.status]);

  useEffect(() => {
    if (remaining != null && remaining <= 300 && remaining > 0 && !warned.current && (data?.timeLimitSec ?? 0) > 600) {
      warned.current = true;
      toast('info', '5 минут үлдлээ');
    }
  }, [remaining, data?.timeLimitSec, toast]);

  const finish = useCallback(() => {
    void submit(id)
      .unwrap()
      .then(() => {
        try {
          localStorage.removeItem(posKey(id));
          localStorage.removeItem(flagKey(id));
        } catch {
          /* ignore */
        }
        nav(`/exams/results/${id}`, { replace: true });
      })
      .catch((e) => toast('error', errorMessage(e)));
  }, [id, submit, nav, toast]);

  useEffect(() => {
    if (data && data.status !== 'in_progress') nav(`/exams/results/${data.id}`, { replace: true });
  }, [data, nav]);

  useEffect(() => {
    if (remaining === 0 && data?.status === 'in_progress') finish();
  }, [remaining, data?.status, finish]);

  const answered = useMemo(() => (data?.questions ?? []).map(isAnswered), [data]);
  const unanswered = answered.filter((x) => !x).length;
  const flaggedList = [...flags].filter((n) => n < (data?.questionCount ?? 0)).sort((a, b) => a - b);
  const total = data?.questionCount ?? 0;
  const i = index ?? 0;
  const q = data?.questions[i];
  const isLast = i >= total - 1;

  const go = useCallback((to: number) => setIndex(Math.min(Math.max(0, to), Math.max(0, total - 1))), [total]);

  const save = useCallback(
    async (value: AnswerValue) => {
      if (!data || !q) return;
      const at = i;
      setSaving((n) => n + 1);
      try {
        await saveAnswer({ id: data.id, index: at, value }).unwrap();
        // Шалгалтын горимд нэг сонголттой асуултыг сонгомогц дараагийнх руу шилжинэ (дараа шалгах тэмдэгтэй бол үлдэнэ)
        if (value !== null && data.mode === 'exam' && (q.questionType === 'single_choice' || q.questionType === 'true_false') && at < total - 1 && !flags.has(at)) {
          setTimeout(() => setIndex((cur) => (cur === at ? at + 1 : cur)), 280);
        }
      } catch (e) {
        toast('error', errorMessage(e));
      } finally {
        setSaving((n) => n - 1);
      }
    },
    [data, q, i, total, saveAnswer, toast, flags]
  );

  const clearAnswer = async () => {
    await save(null);
    setClearNonce((n) => n + 1);
  };

  // Гарын товч: ←/→ шилжих (бичих талбарт биш үед)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (sheet || confirm) return;
      if (e.key === 'ArrowRight') go(i + 1);
      if (e.key === 'ArrowLeft') go(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, i, sheet, confirm]);

  // Хуруугаар шударч асуулт солих
  const touch = useRef<{ x: number; y: number; skip: boolean } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.target as HTMLElement;
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, skip: !!t.closest('input, textarea, select') };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    if (!s || s.skip) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) go(dx < 0 ? i + 1 : i - 1);
  };

  if (isLoading || (data && index === null)) return <ListSkeleton rows={4} />;
  if (isError || !data) return <ErrorState onRetry={refetch} />;
  if (!q) return <ErrorState message="Асуулт олдсонгүй" />;

  const progress = (data.answeredCount / Math.max(1, total)) * 100;
  const lowTime = remaining != null && remaining < 60;

  return (
    <div className="mx-auto -mt-4 max-w-2xl pb-[calc(6rem+env(safe-area-inset-bottom))] sm:-mt-6">
      {/* Дээд мөр */}
      <header className="sticky top-0 z-30 -mx-3 border-b border-slate-200 bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur sm:-mx-4">
        <div className="flex h-14 items-center gap-1 px-1.5 sm:px-3">
          <IconButton label="Гарах (дараа үргэлжлүүлнэ)" onClick={() => {
            toast('info', data.timeLimitSec ? 'Хариултууд хадгалагдсан. Хугацаа үргэлжлэн тоологдоно — хүссэн үедээ үргэлжлүүлээрэй.' : 'Хариултууд хадгалагдсан. Хүссэн үедээ үргэлжлүүлээрэй.');
            nav('/exams');
          }}>
            <LogOut className="h-5 w-5 rotate-180" />
          </IconButton>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{data.title}</p>
            <p className="flex items-center gap-1 text-xs text-ink-muted">
              {data.mode === 'practice' ? 'Дадлага' : 'Шалгалт'} · {data.answeredCount}/{total}
              <span className="ml-1 inline-flex items-center gap-0.5" aria-live="polite">
                {saving > 0 ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> хадгалж байна
                  </>
                ) : data.answeredCount > 0 ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden /> хадгалагдсан
                  </>
                ) : null}
              </span>
            </p>
          </div>
          {remaining != null && (
            <span
              className={cx(
                'flex items-center gap-1 rounded-full px-3 py-1.5 font-mono text-sm font-bold tabular-nums',
                lowTime ? 'animate-pulse bg-danger-50 text-danger' : 'bg-primary-50 text-primary'
              )}
              aria-label="Үлдсэн хугацаа"
            >
              <Clock className="h-4 w-4" aria-hidden />
              {formatDuration(remaining)}
            </span>
          )}
          <IconButton label="Асуултын самбар" onClick={() => setSheet(true)}>
            <LayoutGrid className="h-5 w-5" />
          </IconButton>
        </div>
        <div className="h-1 w-full bg-slate-200">
          <div className="h-full bg-gradient-to-r from-secondary to-accent transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      </header>

      {/* Асуулт */}
      <section className="pt-4" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-sm font-medium text-ink-muted">
            Асуулт <span className="text-2xl font-bold text-primary">{i + 1}</span>
            <span className="text-ink-muted">/{total}</span>
          </p>
          <div className="flex items-center gap-1.5">
            {answered[i] && data.mode === 'exam' && <span className="text-xs font-medium text-success">✓ Хариулсан</span>}
            <button
              type="button"
              onClick={() => toggleFlag(i)}
              aria-pressed={flags.has(i)}
              className={cx(
                'inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3 text-xs font-semibold transition',
                flags.has(i) ? 'border-accent bg-accent text-primary-900' : 'border-slate-300 bg-white text-ink-muted hover:border-accent'
              )}
            >
              <Flag className="h-3.5 w-3.5" aria-hidden />
              {flags.has(i) ? 'Тэмдэглэсэн' : 'Дараа шалгах'}
            </button>
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-card sm:p-6">
          <QuestionView key={`${q.index}:${clearNonce}`} q={q} mode={data.mode} onAnswer={(v) => void save(v)} />
          {data.mode === 'exam' && answered[i] && (
            <div className="mt-4 flex justify-end">
              <Button variant="ghost" size="sm" icon={<Eraser className="h-4 w-4" />} onClick={() => void clearAnswer()}>
                Хариулт арилгах
              </Button>
            </div>
          )}
        </div>
        <p className="mt-3 text-center text-xs text-ink-muted sm:hidden">← шударч асуулт солино →</p>
      </section>

      {/* Доод товчны мөр */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-2xl gap-2 px-3 py-2.5">
          <Button variant="outline" size="lg" className="rounded-2xl px-4" disabled={i === 0} onClick={() => go(i - 1)} aria-label="Өмнөх асуулт">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          {isLast ? (
            <Button size="lg" className="flex-1 rounded-2xl" variant="accent" onClick={() => setConfirm(true)} icon={<Send className="h-4 w-4" />}>
              Дуусгах
            </Button>
          ) : (
            <Button size="lg" className="flex-1 rounded-2xl" onClick={() => go(i + 1)}>
              Дараах <ChevronRight className="h-5 w-5" />
            </Button>
          )}
          {!isLast && (
            <Button variant="outline" size="lg" className="rounded-2xl px-4" onClick={() => setConfirm(true)} aria-label="Шалгалт дуусгах">
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
      </nav>

      {/* Асуултын самбар */}
      <Modal open={sheet} onClose={() => setSheet(false)} title={`Асуултууд · ${data.answeredCount}/${total} хариулсан`}>
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-ink-muted">
          <Legend className="bg-slate-200" label={`Хариулаагүй (${unanswered})`} />
          <Legend className="bg-secondary" label={`Хариулсан (${data.answeredCount})`} />
          <Legend className="bg-accent" label={`Дараа шалгах (${flaggedList.length})`} />
          <Legend className="border-2 border-primary bg-white" label="Одоогийн" />
          {data.mode === 'practice' && (
            <>
              <Legend className="bg-success" label="Зөв" />
              <Legend className="bg-danger" label="Буруу" />
            </>
          )}
        </div>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
          {data.questions.map((x, n) => {
            const flagged = flags.has(n);
            const tone =
              data.mode === 'practice' && x.isCorrect !== undefined
                ? x.isCorrect
                  ? 'bg-success text-white'
                  : 'bg-danger text-white'
                : flagged
                  ? 'bg-accent text-primary-900'
                  : answered[n]
                    ? 'bg-secondary text-white'
                    : 'bg-slate-200 text-ink';
            const status = [answered[n] ? 'хариулсан' : 'хариулаагүй', flagged && 'дараа шалгах', n === i && 'одоогийн'].filter(Boolean).join(', ');
            return (
              <button
                key={n}
                type="button"
                onClick={() => {
                  go(n);
                  setSheet(false);
                }}
                className={cx(
                  'relative aspect-square rounded-xl text-sm font-semibold transition active:scale-95',
                  tone,
                  n === i && 'outline outline-[3px] outline-offset-2 outline-primary'
                )}
                aria-label={`Асуулт ${n + 1}: ${status}`}
                aria-current={n === i ? 'step' : undefined}
              >
                {n + 1}
                {flagged && answered[n] && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-secondary" aria-hidden />}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {flaggedList.length > 0 && (
            <Button
              variant="outline"
              className="flex-1"
              icon={<Flag className="h-4 w-4" />}
              onClick={() => {
                go(flaggedList.find((n) => n > i) ?? flaggedList[0]);
                setSheet(false);
              }}
            >
              Тэмдэглэсэн рүү ({flaggedList.length})
            </Button>
          )}
          {unanswered > 0 && (
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                go(answered.findIndex((x) => !x));
                setSheet(false);
              }}
            >
              Хариулаагүй рүү ({unanswered})
            </Button>
          )}
          <Button
            className="flex-1"
            variant="accent"
            onClick={() => {
              setSheet(false);
              setConfirm(true);
            }}
          >
            Дуусгах
          </Button>
        </div>
      </Modal>

      {/* Дуусгах баталгаажуулалт */}
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Шалгалтаа дуусгах уу?"
        footer={
          <>
            {unanswered > 0 && (
              <Button
                variant="outline"
                onClick={() => {
                  setConfirm(false);
                  go(answered.findIndex((x) => !x));
                }}
              >
                Хариулаагүй рүү
              </Button>
            )}
            <Button variant="accent" loading={submitState.isLoading} onClick={finish} icon={<Send className="h-4 w-4" />}>
              Дуусгах
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-secondary-50 p-3">
            <p className="text-2xl font-bold text-secondary">{data.answeredCount}</p>
            <p className="text-xs text-ink-muted">Хариулсан</p>
          </div>
          <div className={cx('rounded-2xl p-3', unanswered ? 'bg-danger-50' : 'bg-success-50')}>
            <p className={cx('text-2xl font-bold', unanswered ? 'text-danger' : 'text-success')}>{unanswered}</p>
            <p className="text-xs text-ink-muted">Хариулаагүй</p>
          </div>
          <div className="rounded-2xl bg-accent-50 p-3">
            <p className="text-2xl font-bold text-accent-700">{flaggedList.length}</p>
            <p className="text-xs text-ink-muted">Дараа шалгах</p>
          </div>
        </div>
        {flaggedList.length > 0 && (
          <p className="mt-3 text-sm text-ink">
            Тэмдэглэсэн асуулт: {flaggedList.map((n) => n + 1).join(', ')}
          </p>
        )}
        <p className="mt-3 text-sm text-ink-muted">Дуусгасны дараа хариултаа засах боломжгүй.</p>
      </Modal>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cx('h-4 w-4 rounded-md', className)} aria-hidden />
      {label}
    </span>
  );
}
