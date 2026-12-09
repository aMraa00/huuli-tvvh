import { useState } from 'react';
import { Button, Card, EmptyState, Input, LinkButton, PageHeader, Select } from '@/components/ui';
import { useDocumentTitle, useToast } from '@/hooks';
import { useAnswerGameMutation, useFinishGameMutation, useStartGameMutation, type GameSessionStart } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { cx } from '@/lib/format';

export default function FillBlankPage() {
  useDocumentTitle('Нөхөх дасгал');
  const toast = useToast();
  const [difficulty, setDifficulty] = useState('medium');
  const [mode, setMode] = useState<'choices' | 'typing'>('choices');
  const [session, setSession] = useState<GameSessionStart | null>(null);
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState(Date.now());
  const [last, setLast] = useState<{ isCorrect: boolean; explanation?: string } | null>(null);
  const [result, setResult] = useState<{ score: number; accuracy: number } | null>(null);
  const [start, startState] = useStartGameMutation();
  const [answer] = useAnswerGameMutation();
  const [finish] = useFinishGameMutation();

  const q = session?.questions?.[i];

  const begin = async () => {
    try {
      const s = await start({ gameType: 'fill_blank', difficulty, mode, category: 'mixed', count: 10 }).unwrap();
      setSession(s);
      setI(0);
      setTyped('');
      setLast(null);
      setResult(null);
      setStartedAt(Date.now());
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const submit = async (value: string) => {
    if (!session || !q) return;
    try {
      const r = await answer({ id: session.id, key: q.key, value }).unwrap();
      setLast({ isCorrect: r.isCorrect, explanation: r.explanation });
      toast(r.isCorrect ? 'success' : 'error', r.isCorrect ? 'Зөв' : 'Буруу');
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const next = async () => {
    if (!session) return;
    if (i + 1 >= (session.questions?.length ?? 0)) {
      const fin = await finish({ id: session.id, durationSec: Math.round((Date.now() - startedAt) / 1000) }).unwrap();
      setResult({ score: fin.score, accuracy: fin.accuracy });
      return;
    }
    setI((x) => x + 1);
    setTyped('');
    setLast(null);
  };

  if (result) {
    return (
      <EmptyState
        title="Дууслаа"
        description={`Оноо: ${result.score} · Нарийвчлал: ${result.accuracy}%`}
        action={
          <div className="flex gap-2">
            <Button onClick={() => void begin()}>Дахин</Button>
            <LinkButton to="/games" variant="outline">
              Буцах
            </LinkButton>
          </div>
        }
      />
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <PageHeader title="Нөхөх дасгал" subtitle="Зөв хариуг сервер шалгана." />
        <Select label="Түвшин" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          <option value="easy">Хялбар</option>
          <option value="medium">Дунд</option>
          <option value="hard">Хүнд</option>
        </Select>
        <Select label="Горим" value={mode} onChange={(e) => setMode(e.target.value as 'choices' | 'typing')}>
          <option value="choices">Сонголттой</option>
          <option value="typing">Бичих</option>
        </Select>
        <Button block loading={startState.isLoading} onClick={() => void begin()}>
          Эхлэх
        </Button>
      </div>
    );
  }

  if (!q) return <EmptyState title="Асуулт алга" action={<LinkButton to="/games">Буцах</LinkButton>} />;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Нөхөх дасгал" subtitle={`${i + 1} / ${session.questions?.length ?? 0} · ${q.topicLabel ?? ''}`} />
      <Card>
        <p className="text-base leading-relaxed">
          {q.blankContext?.before}
          <span className="mx-1 inline-block min-w-[4rem] border-b-2 border-accent px-1 font-semibold">____</span>
          {q.blankContext?.after}
        </p>
        <p className="mt-3 text-sm text-ink-muted">{q.questionText}</p>
      </Card>
      {!last && mode === 'choices' && (
        <ul className="space-y-2">
          {(q.options ?? []).map((o) => (
            <li key={o.id}>
              <button type="button" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm hover:border-secondary" onClick={() => void submit(o.text)}>
                {o.text}
              </button>
            </li>
          ))}
        </ul>
      )}
      {!last && mode === 'typing' && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(typed.trim());
          }}
        >
          <Input aria-label="Хариулт" value={typed} onChange={(e) => setTyped(e.target.value)} className="flex-1" />
          <Button type="submit">Шалгах</Button>
        </form>
      )}
      {last && (
        <Card className={cx(last.isCorrect ? 'border-green-200 bg-success-50' : 'border-red-200 bg-danger-50')}>
          <p className="font-medium">{last.isCorrect ? 'Зөв' : 'Буруу'}</p>
          {last.explanation && <p className="mt-1 text-sm">{last.explanation}</p>}
          <Button className="mt-3" onClick={() => void next()}>
            Дараах
          </Button>
        </Card>
      )}
    </div>
  );
}
