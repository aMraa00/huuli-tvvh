import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, Clock, Flame, RotateCcw, Star, Trophy, X, XCircle } from 'lucide-react';
import { Badge, Button, Card, EmptyState, LinkButton, PageHeader, Select, StatCard } from '@/components/ui';
import { QuestionMediaView } from '@/components/it/QuestionMediaView';
import { VirtualKeyboard } from '@/components/it/VirtualKeyboard';
import { useAuth, useDocumentTitle, useToast } from '@/hooks';
import { useAnswerGameMutation, useFinishGameMutation, useItChaptersQuery, useStartGameMutation, type GameAnswerResult, type GameSessionStart } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { cx, formatDuration } from '@/lib/format';
import type { AnswerValue, GameResult } from '@/types';

type Kind = 'shortcut' | 'formula' | 'icon' | 'chapter';

const KINDS: Record<Kind, { title: string; desc: string; skills?: string[] }> = {
  shortcut: { title: 'Shortcut Master', desc: 'Товчлолыг таних, виртуал гар дээр бүрдүүлэх', skills: ['shortcut', 'shortcut_keys'] },
  formula: { title: 'Formula Challenge', desc: 'Excel томьёоны үр дүн, функц, алдаа', skills: ['formula_result', 'formula_write', 'excel_function', 'excel_error', 'excel_version'] },
  icon: { title: 'Icon & Menu Quiz', desc: 'Программын дүрс, цэсний утгыг таних', skills: ['icon'] },
  chapter: { title: 'Бүлгийн тест тоглоом', desc: 'Сонгосон бүлгийн асуултууд' }
};

type Q = NonNullable<GameSessionStart['questions']>[number];

export default function ItQuizGamePage() {
  const [params] = useSearchParams();
  const topicId = params.get('topicId') ?? undefined;
  const kind: Kind = topicId ? 'chapter' : ((params.get('kind') as Kind) in KINDS ? (params.get('kind') as Kind) : 'shortcut');
  const meta = KINDS[kind];
  const title = kind === 'chapter' ? `${params.get('title') ?? 'Бүлэг'} · тоглоом` : meta.title;
  useDocumentTitle(title);
  const toast = useToast();
  const { isAuthed } = useAuth();
  const chapters = useItChaptersQuery();
  const slugById = useMemo(() => new Map((chapters.data?.items ?? []).map((c) => [c._id, c.slug])), [chapters.data]);

  const [difficulty, setDifficulty] = useState('medium');
  const [count, setCount] = useState(10);
  const [session, setSession] = useState<GameSessionStart | null>(null);
  const [i, setI] = useState(0);
  const [feedback, setFeedback] = useState<(GameAnswerResult & { given: string }) | null>(null);
  const [stats, setStats] = useState({ correct: 0, wrong: 0, streak: 0, best: 0 });
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState<GameResult | null>(null);
  const [start, startState] = useStartGameMutation();
  const [answer, answerState] = useAnswerGameMutation();
  const [finish, finishState] = useFinishGameMutation();

  useEffect(() => {
    if (!session || result) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [session, result]);

  const begin = async () => {
    try {
      const s = await start({ gameType: 'quiz', category: 'it', difficulty, count, skills: meta.skills, topicId }).unwrap();
      setSession(s);
      setI(0);
      setFeedback(null);
      setResult(null);
      setStats({ correct: 0, wrong: 0, streak: 0, best: 0 });
      setStartedAt(Date.now());
      setNow(Date.now());
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const questions = session?.questions ?? [];
  const q = questions[i];

  const submit = async (value: AnswerValue, given: string) => {
    if (!session || !q || feedback) return;
    try {
      const r = await answer({ id: session.id, key: q.key, value }).unwrap();
      setFeedback({ ...r, given });
      setStats((s) => {
        const streak = r.isCorrect ? s.streak + 1 : 0;
        return { correct: s.correct + (r.isCorrect ? 1 : 0), wrong: s.wrong + (r.isCorrect ? 0 : 1), streak, best: Math.max(s.best, streak) };
      });
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const next = async () => {
    if (!session) return;
    if (i + 1 < questions.length) {
      setI((x) => x + 1);
      setFeedback(null);
      return;
    }
    try {
      const fin = await finish({ id: session.id, durationSec: Math.round((Date.now() - startedAt) / 1000) }).unwrap();
      setResult(fin);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  // ------------------------------------------------------------ result
  if (result) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <PageHeader title={`${title} — дүн`} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Оноо" value={result.score} icon={<Trophy className="h-5 w-5" />} />
          <StatCard label="Нарийвчлал" value={`${result.accuracy}%`} hint={`${result.correctCount} зөв · ${result.incorrectCount} алдаа`} icon={<CheckCircle2 className="h-5 w-5" />} />
          <StatCard label="Дараалсан зөв" value={result.bestStreak} icon={<Flame className="h-5 w-5" />} />
          <StatCard label="Хугацаа" value={formatDuration(result.duration)} hint={isAuthed ? `+${result.earnedXP} XP` : 'XP авахын тулд нэвтэрнэ үү'} icon={<Star className="h-5 w-5" />} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={<RotateCcw className="h-4 w-4" />} loading={startState.isLoading} onClick={() => void begin()}>
            Дахин тоглох
          </Button>
          <LinkButton to="/it" variant="outline">
            IT Academy
          </LinkButton>
          <LinkButton to="/games" variant="ghost">
            Бүх тоглоом
          </LinkButton>
        </div>
        {(result.missed?.length ?? 0) > 0 && (
          <section>
            <h2 className="mb-2 font-semibold text-primary">Алдсан асуултаа давтах ({result.missed!.length})</h2>
            <ul className="space-y-2">
              {result.missed!.map((m) => {
                const slug = m.topicId ? slugById.get(String(m.topicId)) : undefined;
                const correct = m.options?.find((o) => o.id === m.correctAnswer)?.text ?? (m.correctAnswer === true ? 'Үнэн' : m.correctAnswer === false ? 'Худал' : String(m.correctAnswer ?? ''));
                return (
                  <li key={m._id}>
                    <Card className="space-y-2 text-sm">
                      <p className="whitespace-pre-line font-medium text-ink">{m.questionText}</p>
                      <QuestionMediaView media={m.media} />
                      <p>
                        Зөв хариулт: <span className="font-mono font-semibold text-success">{correct}</span>
                      </p>
                      {m.explanation && <p className="text-ink-muted">{m.explanation}</p>}
                      {slug && (
                        <Link to={`/it/${slug}`} className="inline-block text-secondary hover:underline">
                          Холбогдох хичээл: {m.topicLabel} →
                        </Link>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    );
  }

  // ------------------------------------------------------------ setup
  if (!session) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <PageHeader title={title} subtitle={`${meta.desc}. Зөв эсэхийг сервер шалгана.`} />
        <Card className="space-y-3">
          <Select label="Түвшин" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="easy">Хялбар</option>
            <option value="medium">Дунд</option>
            <option value="hard">Хүнд</option>
          </Select>
          <Select label="Асуултын тоо" value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[5, 10, 15, 20].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
          {kind === 'shortcut' && <p className="text-xs text-ink-muted">Товчлолыг дэлгэц дээрх виртуал гараар оруулна — таны компьютерын товчлолыг хаахгүй.</p>}
          <Button block size="lg" loading={startState.isLoading} onClick={() => void begin()}>
            Эхлэх
          </Button>
        </Card>
        <div className="flex flex-wrap gap-2 text-sm">
          {(Object.keys(KINDS) as Kind[])
            .filter((k) => k !== 'chapter' && k !== kind)
            .map((k) => (
              <Link key={k} to={`/games/it-quiz?kind=${k}`} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-ink hover:border-secondary">
                {KINDS[k].title}
              </Link>
            ))}
        </div>
      </div>
    );
  }

  if (!q) return <EmptyState title="Асуулт алга" action={<LinkButton to="/it">Буцах</LinkButton>} />;

  // ------------------------------------------------------------ play
  const elapsed = Math.round((now - startedAt) / 1000);
  const slug = q.topicId ? slugById.get(q.topicId) : undefined;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-primary">{title}</span>
        <span className="ml-auto inline-flex items-center gap-1 text-ink-muted">
          <Clock className="h-4 w-4" aria-hidden /> {formatDuration(elapsed)}
        </span>
        <Badge tone="green">
          <Check className="h-3 w-3" aria-hidden /> {stats.correct}
        </Badge>
        <Badge tone="red">
          <X className="h-3 w-3" aria-hidden /> {stats.wrong}
        </Badge>
        <Badge tone="gold">
          <Flame className="h-3 w-3" aria-hidden /> {stats.streak}
        </Badge>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className="h-full bg-secondary transition-all" style={{ width: `${((i + (feedback ? 1 : 0)) / questions.length) * 100}%` }} />
      </div>

      <Card className="space-y-4">
        <p className="text-xs text-ink-muted">
          {i + 1} / {questions.length} · {q.topicLabel}
        </p>
        <h2 className="whitespace-pre-line text-lg font-semibold leading-relaxed text-ink">{q.questionText}</h2>
        <QuestionMediaView media={q.media} />
        <AnswerArea q={q} disabled={!!feedback || answerState.isLoading} picked={feedback?.given} feedback={feedback} onSubmit={submit} />
      </Card>

      {feedback && (
        <Card className={cx('space-y-2', feedback.isCorrect ? 'border-success/40 bg-success-50' : 'border-danger/40 bg-danger-50')} role="status">
          <p className={cx('flex items-center gap-2 font-semibold', feedback.isCorrect ? 'text-success' : 'text-danger')}>
            {feedback.isCorrect ? <CheckCircle2 className="h-5 w-5" aria-hidden /> : <XCircle className="h-5 w-5" aria-hidden />}
            {feedback.isCorrect ? 'Зөв!' : 'Буруу'}
          </p>
          {!feedback.isCorrect && feedback.correctText && (
            <p className="text-sm text-ink">
              Зөв хариулт: <span className="font-mono font-semibold">{displayCorrect(feedback.correctText)}</span>
            </p>
          )}
          {feedback.explanation && <p className="text-sm text-ink-muted">{feedback.explanation}</p>}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button loading={finishState.isLoading} onClick={() => void next()}>
              {i + 1 < questions.length ? 'Дараах' : 'Дүн харах'}
            </Button>
            {slug && (
              <Link to={`/it/${slug}`} className="text-sm text-secondary hover:underline">
                Холбогдох хичээл →
              </Link>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

function displayCorrect(text: string) {
  if (text === 'true') return 'Үнэн';
  if (text === 'false') return 'Худал';
  return text;
}

function AnswerArea({
  q,
  disabled,
  picked,
  feedback,
  onSubmit
}: {
  q: Q;
  disabled: boolean;
  picked?: string;
  feedback: GameAnswerResult | null;
  onSubmit: (value: AnswerValue, given: string) => void;
}) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setText('');
  }, [q.key]);

  if (q.questionType === 'true_false') {
    return (
      <div className="grid grid-cols-2 gap-3">
        {[true, false].map((v) => {
          const sel = picked === String(v);
          const ok = feedback ? String(feedback.correctAnswer) === String(v) : undefined;
          return (
            <button
              key={String(v)}
              type="button"
              disabled={disabled}
              onClick={() => onSubmit(v, String(v))}
              className={cx('min-h-[64px] rounded-2xl border-2 font-semibold transition', tone(sel, ok))}
            >
              {v ? 'Үнэн' : 'Худал'}
            </button>
          );
        })}
      </div>
    );
  }

  if (q.questionType === 'single_choice') {
    return (
      <ul className="space-y-2">
        {(q.options ?? []).map((o, n) => {
          const sel = picked === o.id;
          const ok = feedback ? feedback.correctAnswer === o.id : undefined;
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSubmit(o.id, o.id)}
                className={cx('flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left text-sm transition', tone(sel, ok))}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-ink-muted">{'ABCD'[n]}</span>
                <span className={cx(q.skill?.startsWith('formula') || q.skill === 'shortcut' ? 'font-mono' : '')}>{o.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  if (q.skill === 'shortcut_keys') return <VirtualKeyboard disabled={disabled} onSubmit={(combo) => onSubmit(combo, combo)} />;

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit(text.trim(), text.trim());
      }}
    >
      <input
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled}
        placeholder={q.skill === 'formula_write' ? '=SUM(A1:A3)' : 'Хариулт'}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        className={cx('min-h-[52px] flex-1 rounded-2xl border-2 border-slate-200 bg-white px-4 text-base text-ink focus:border-secondary focus:outline-none', q.skill?.startsWith('formula') && 'font-mono')}
        aria-label="Хариулт"
      />
      <Button type="submit" disabled={disabled || !text.trim()} className="min-h-[52px] rounded-2xl">
        Шалгах
      </Button>
    </form>
  );
}

function tone(selected: boolean, correct: boolean | undefined) {
  if (correct === true) return 'border-success bg-success-50 text-ink';
  if (correct === false && selected) return 'border-danger bg-danger-50 text-ink';
  if (selected) return 'border-secondary bg-secondary-50 text-ink';
  return 'border-slate-200 bg-white text-ink hover:border-secondary/50';
}
