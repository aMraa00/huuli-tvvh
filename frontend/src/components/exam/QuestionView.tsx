import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, CheckCircle2, Lightbulb, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui';
import { QuestionMediaView } from '@/components/it/QuestionMediaView';
import { PROVENANCE_LABEL, QUESTION_TYPE_LABEL, cx } from '@/lib/format';
import type { AnswerValue, ExamQuestion } from '@/types';

const LETTERS = 'АБВГДЕЖЗИК';

type Props = {
  q: ExamQuestion;
  mode: 'practice' | 'exam';
  onAnswer: (value: AnswerValue) => void;
};

/** Дадлагын горимд хариулсны дараа (сервер зөв хариуг илгээсэн үед) түгжинэ. */
function isLocked(q: ExamQuestion, mode: Props['mode']) {
  return mode === 'practice' && q.isCorrect !== undefined;
}

function sameText(a: unknown, b: string) {
  return typeof a === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function QuestionView({ q, mode, onAnswer }: Props) {
  const locked = isLocked(q, mode);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-primary-50 px-2.5 py-1 font-medium text-primary">{QUESTION_TYPE_LABEL[q.questionType] ?? q.questionType}</span>
        {q.topicLabel && <span className="truncate text-ink-muted">{q.topicLabel}</span>}
        {q.provenance && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-ink-muted" title="Асуултын гарал">
            {PROVENANCE_LABEL[q.provenance] ?? q.provenance}
          </span>
        )}
      </div>

      <h2 className="whitespace-pre-line text-[1.05rem] font-semibold leading-relaxed text-ink sm:text-lg">{q.questionText}</h2>

      <QuestionMediaView media={q.media} />

      {q.blankContext && (q.blankContext.before || q.blankContext.after) && (
        <p className="rounded-xl bg-slate-50 p-3 text-[0.95rem] leading-relaxed text-ink">
          {q.blankContext.before}
          <span className="mx-1 inline-block min-w-[3.5rem] rounded-md border-b-2 border-accent bg-accent-50 px-2 text-center font-semibold">
            {typeof q.answer === 'string' && q.answer ? q.answer : '\u00a0'}
          </span>
          {q.blankContext.after}
        </p>
      )}

      {q.hint && !locked && (
        <p className="flex gap-2 rounded-xl bg-accent-50 p-3 text-sm text-ink">
          <Lightbulb className="h-4 w-4 shrink-0 text-accent-700" aria-hidden />
          {q.hint}
        </p>
      )}

      <AnswerInput q={q} mode={mode} locked={locked} onAnswer={onAnswer} />

      {locked && <Feedback q={q} />}
    </div>
  );
}

function AnswerInput({ q, mode, locked, onAnswer }: Props & { locked: boolean }) {
  switch (q.questionType) {
    case 'single_choice':
      return (
        <ChoiceList
          options={q.options}
          isSelected={(id) => q.answer === id}
          isCorrect={(id) => (locked ? q.correctAnswer === id : undefined)}
          disabled={locked}
          onPick={(id) => onAnswer(id)}
        />
      );
    case 'multiple_choice': {
      const cur = Array.isArray(q.answer) ? (q.answer as string[]) : [];
      const correct = Array.isArray(q.correctAnswer) ? (q.correctAnswer as string[]) : [];
      return (
        <>
          <p className="-mt-2 text-xs text-ink-muted">Хэд хэдэн хариулт сонгож болно</p>
          <ChoiceList
            multi
            options={q.options}
            isSelected={(id) => cur.includes(id)}
            isCorrect={(id) => (locked ? correct.includes(id) : undefined)}
            disabled={locked}
            onPick={(id) => onAnswer(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])}
          />
        </>
      );
    }
    case 'true_false': {
      const val = q.answer === true || q.answer === 'true' ? true : q.answer === false || q.answer === 'false' ? false : undefined;
      return (
        <div className="grid grid-cols-2 gap-3">
          {([true, false] as const).map((v) => {
            const selected = val === v;
            const correct = locked ? q.correctAnswer === v : undefined;
            return (
              <button
                key={String(v)}
                type="button"
                disabled={locked}
                onClick={() => onAnswer(v)}
                aria-pressed={selected}
                className={cx(
                  'flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-2xl border-2 text-base font-semibold transition active:scale-[0.98]',
                  optionTone(selected, correct)
                )}
              >
                {v ? <Check className="h-6 w-6" aria-hidden /> : <X className="h-6 w-6" aria-hidden />}
                {v ? 'Үнэн' : 'Худал'}
              </button>
            );
          })}
        </div>
      );
    }
    case 'fill_blank':
    case 'short_answer':
      return <TextAnswer q={q} mode={mode} locked={locked} onAnswer={onAnswer} />;
    case 'ordering':
      return <OrderingAnswer q={q} mode={mode} locked={locked} onAnswer={onAnswer} />;
    case 'matching':
      return <MatchingAnswer q={q} mode={mode} locked={locked} onAnswer={onAnswer} />;
    default:
      return <p className="text-sm text-ink-muted">Энэ төрлийн асуулт дэмжигдээгүй.</p>;
  }
}

function optionTone(selected: boolean, correct: boolean | undefined) {
  if (correct === true) return 'border-success bg-success-50 text-ink';
  if (correct === false && selected) return 'border-danger bg-danger-50 text-ink';
  if (selected) return 'border-secondary bg-secondary-50 text-ink shadow-sm';
  return 'border-slate-200 bg-white text-ink hover:border-secondary/50';
}

function ChoiceList({
  options,
  isSelected,
  isCorrect,
  disabled,
  multi,
  onPick
}: {
  options: { id: string; text: string }[];
  isSelected: (id: string) => boolean;
  isCorrect: (id: string) => boolean | undefined;
  disabled: boolean;
  multi?: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <ul className="space-y-2.5" role={multi ? 'group' : 'radiogroup'}>
      {options.map((o, i) => {
        const selected = isSelected(o.id);
        const correct = isCorrect(o.id);
        return (
          <li key={o.id}>
            <button
              type="button"
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onPick(o.id)}
              className={cx(
                'flex min-h-[56px] w-full items-center gap-3 rounded-2xl border-2 px-3 py-2.5 text-left text-[0.95rem] leading-snug transition active:scale-[0.99]',
                optionTone(selected, correct)
              )}
            >
              <span
                className={cx(
                  'flex h-8 w-8 shrink-0 items-center justify-center text-sm font-bold',
                  multi ? 'rounded-lg' : 'rounded-full',
                  correct === true ? 'bg-success text-white' : correct === false && selected ? 'bg-danger text-white' : selected ? 'bg-secondary text-white' : 'bg-slate-100 text-ink-muted'
                )}
                aria-hidden
              >
                {correct === true ? <Check className="h-4 w-4" /> : correct === false && selected ? <X className="h-4 w-4" /> : multi && selected ? <Check className="h-4 w-4" /> : LETTERS[i] ?? i + 1}
              </span>
              <span className="flex-1">{o.text}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Шалгалтын горимд бичих зогсонгуут хадгална; дадлагад «Хариулах» товчоор. */
function useAutosave<T>(value: T, enabled: boolean, save: (v: T) => void, delay = 700) {
  const first = useRef(true);
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!enabled) return;
    const t = setTimeout(() => saveRef.current(value), delay);
    return () => clearTimeout(t);
  }, [value, enabled, delay]);
}

function TextAnswer({ q, mode, locked, onAnswer }: Props & { locked: boolean }) {
  const [text, setText] = useState(typeof q.answer === 'string' ? q.answer : '');
  const autosave = mode === 'exam';
  useAutosave(text, autosave, (v) => onAnswer(v.trim()));
  const pickedOption = q.options.find((o) => sameText(q.answer, o.text));

  return (
    <div className="space-y-3">
      {q.options.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {q.options.map((o) => {
            const selected = pickedOption?.id === o.id;
            const correct = locked ? sameText(q.correctAnswer, o.text) : undefined;
            return (
              <button
                key={o.id}
                type="button"
                disabled={locked}
                onClick={() => {
                  setText(o.text);
                  onAnswer(o.text);
                }}
                className={cx('min-h-[52px] rounded-2xl border-2 px-3 text-base font-semibold transition active:scale-[0.98]', optionTone(selected, correct))}
              >
                {o.text}
              </button>
            );
          })}
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onAnswer(text.trim());
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => autosave && text.trim() && text.trim() !== q.answer && onAnswer(text.trim())}
          disabled={locked}
          placeholder={q.options.length ? 'Эсвэл өөрөө бичих…' : 'Хариултаа бичнэ үү…'}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="done"
          className="min-h-[52px] w-full flex-1 rounded-2xl border-2 border-slate-200 bg-white px-4 text-base text-ink focus:border-secondary focus:outline-none"
          aria-label="Хариулт"
        />
        {!autosave && (
          <Button type="submit" disabled={locked || !text.trim()} className="min-h-[52px] rounded-2xl">
            Хариулах
          </Button>
        )}
      </form>
    </div>
  );
}

function OrderingAnswer({ q, mode, locked, onAnswer }: Props & { locked: boolean }) {
  const initial = Array.isArray(q.answer) && q.answer.length === q.options.length ? (q.answer as string[]) : q.options.map((o) => o.id);
  const [order, setOrder] = useState<string[]>(initial);
  const byId = new Map(q.options.map((o) => [o.id, o.text]));
  const autosave = mode === 'exam';
  useAutosave(order, autosave, onAnswer, 500);
  const correct = locked && Array.isArray(q.correctAnswer) ? (q.correctAnswer as string[]) : null;

  const move = (i: number, d: -1 | 1) =>
    setOrder((cur) => {
      const j = i + d;
      if (j < 0 || j >= cur.length) return cur;
      const next = [...cur];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <div className="space-y-3">
      <p className="-mt-2 text-xs text-ink-muted">Сумаар дээш доош зөөж зөв дараалалд оруулна уу</p>
      <ol className="space-y-2">
        {order.map((id, i) => {
          const ok = correct ? correct[i] === id : undefined;
          return (
            <li
              key={id}
              className={cx(
                'flex items-center gap-2 rounded-2xl border-2 bg-white py-1.5 pl-3 pr-1.5',
                ok === true ? 'border-success bg-success-50' : ok === false ? 'border-danger bg-danger-50' : 'border-slate-200'
              )}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary">{i + 1}</span>
              <span className="flex-1 text-[0.95rem] leading-snug text-ink">{byId.get(id)}</span>
              {!locked && (
                <span className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <button type="button" aria-label="Дээш" disabled={i === 0} onClick={() => move(i, -1)} className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-ink disabled:opacity-30">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Доош"
                    disabled={i === order.length - 1}
                    onClick={() => move(i, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-ink disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {!locked && (
        <Button variant={autosave ? 'outline' : 'primary'} block onClick={() => onAnswer(order)}>
          {autosave ? 'Энэ дарааллыг хадгалах' : 'Хариулах'}
        </Button>
      )}
    </div>
  );
}

function MatchingAnswer({ q, mode, locked, onAnswer }: Props & { locked: boolean }) {
  const left = q.left ?? [];
  const right = q.right ?? [];
  const [map, setMap] = useState<Record<string, string>>(
    q.answer && typeof q.answer === 'object' && !Array.isArray(q.answer) ? (q.answer as Record<string, string>) : {}
  );
  const autosave = mode === 'exam';
  const complete = left.length > 0 && left.every((l) => map[l.id]);
  useAutosave(map, autosave, onAnswer, 500);
  const correct = locked && q.correctAnswer && typeof q.correctAnswer === 'object' ? (q.correctAnswer as Record<string, string>) : null;
  const used = new Set(Object.values(map));

  return (
    <div className="space-y-3">
      <p className="-mt-2 text-xs text-ink-muted">Зүүн талын зүйл бүрт тохирохыг сонгоно уу</p>
      <ul className="space-y-2.5">
        {left.map((l) => {
          const ok = correct ? correct[l.id] === map[l.id] : undefined;
          return (
            <li
              key={l.id}
              className={cx(
                'rounded-2xl border-2 bg-white p-3',
                ok === true ? 'border-success bg-success-50' : ok === false ? 'border-danger bg-danger-50' : map[l.id] ? 'border-secondary/50' : 'border-slate-200'
              )}
            >
              <p className="mb-2 text-sm font-semibold text-ink">{l.text}</p>
              <select
                value={map[l.id] ?? ''}
                disabled={locked}
                onChange={(e) =>
                  setMap((cur) => {
                    const next = { ...cur };
                    if (e.target.value) next[l.id] = e.target.value;
                    else delete next[l.id];
                    return next;
                  })
                }
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-[0.95rem] text-ink focus:border-secondary focus:outline-none"
                aria-label={`${l.text} — тохирох хариулт`}
              >
                <option value="">— Сонгох —</option>
                {right.map((r) => (
                  <option key={r.id} value={r.id}>
                    {used.has(r.id) && map[l.id] !== r.id ? '✓ ' : ''}
                    {r.text}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
      {!locked && !autosave && (
        <Button block disabled={!complete} onClick={() => onAnswer(map)}>
          Хариулах
        </Button>
      )}
    </div>
  );
}

function describeCorrect(q: ExamQuestion): string {
  const c = q.correctAnswer;
  const opt = (id: unknown) => q.options.find((o) => o.id === id)?.text ?? String(id);
  switch (q.questionType) {
    case 'single_choice':
      return opt(c);
    case 'multiple_choice':
      return Array.isArray(c) ? c.map(opt).join('; ') : '';
    case 'true_false':
      return c === true ? 'Үнэн' : 'Худал';
    case 'ordering':
      return Array.isArray(c) ? c.map(opt).join(' → ') : '';
    case 'matching':
      return (q.pairs ?? []).map((p) => `${p.left} — ${p.right}`).join('; ');
    default:
      return c == null ? '' : String(c);
  }
}

function Feedback({ q }: { q: ExamQuestion }) {
  const ok = q.isCorrect;
  const correctText = describeCorrect(q);
  return (
    <div className={cx('rounded-2xl border-2 p-4', ok ? 'border-success/40 bg-success-50' : 'border-danger/40 bg-danger-50')} role="status">
      <p className={cx('flex items-center gap-2 font-semibold', ok ? 'text-success' : 'text-danger')}>
        {ok ? <CheckCircle2 className="h-5 w-5" aria-hidden /> : <XCircle className="h-5 w-5" aria-hidden />}
        {ok ? 'Зөв хариуллаа' : 'Буруу хариуллаа'}
      </p>
      {!ok && correctText && (
        <p className="mt-2 text-sm text-ink">
          Зөв хариулт: <span className="font-semibold">{correctText}</span>
        </p>
      )}
      {q.explanation && <p className="mt-2 text-sm leading-relaxed text-ink-muted">{q.explanation}</p>}
    </div>
  );
}
