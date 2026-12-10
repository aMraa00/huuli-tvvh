import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, EmptyState, LinkButton, PageHeader, Select } from '@/components/ui';
import { useDocumentTitle, useToast } from '@/hooks';
import { useAnswerGameMutation, useFinishGameMutation, useStartGameMutation, type GameSessionStart } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { cx } from '@/lib/format';

export default function MatchingPage() {
  const [params] = useSearchParams();
  const isIt = params.get('category') === 'it';
  const title = isIt ? 'IT Match' : 'Хослуулах';
  useDocumentTitle(title);
  const toast = useToast();
  const [difficulty, setDifficulty] = useState('medium');
  const [session, setSession] = useState<GameSessionStart | null>(null);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<Record<string, boolean>>({});
  const [startedAt] = useState(() => Date.now());
  const [start, startState] = useStartGameMutation();
  const [answer] = useAnswerGameMutation();
  const [finish, finishState] = useFinishGameMutation();
  const [result, setResult] = useState<{ score: number; accuracy: number; correctCount: number } | null>(null);

  const begin = async () => {
    try {
      const s = await start({ gameType: 'matching', difficulty, category: isIt ? 'it' : 'mixed' }).unwrap();
      setSession(s);
      setMatched({});
      setSelectedLeft(null);
      setResult(null);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const pickRight = async (rightKey: string) => {
    if (!session || !selectedLeft || matched[selectedLeft]) return;
    try {
      const r = await answer({ id: session.id, key: selectedLeft, value: rightKey }).unwrap();
      if (r.isCorrect) {
        setMatched((m) => ({ ...m, [selectedLeft]: true }));
        toast('success', 'Зөв!');
      } else toast('error', 'Буруу хос');
      setSelectedLeft(null);
      const allDone = session.left?.every((l) => matched[l.key] || l.key === selectedLeft && r.isCorrect);
      if (allDone || (session.left && Object.keys(matched).length + (r.isCorrect ? 1 : 0) >= session.left.length)) {
        const fin = await finish({ id: session.id, durationSec: Math.round((Date.now() - startedAt) / 1000) }).unwrap();
        setResult({ score: fin.score, accuracy: fin.accuracy, correctCount: fin.correctCount });
      }
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  if (result) {
    return (
      <EmptyState
        title="Дууслаа"
        description={`Оноо: ${result.score} · Нарийвчлал: ${result.accuracy}% · Зөв: ${result.correctCount}`}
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
        <PageHeader title={title} subtitle={isIt ? 'IT нэр томьёог монгол утгатай нь хослуулна. Оноог сервер шалгана.' : 'Зүүн баруун хосыг зөв холбоно. Оноог сервер шалгана.'} />
        <Select label="Түвшин" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          <option value="easy">Хялбар</option>
          <option value="medium">Дунд</option>
          <option value="hard">Хүнд</option>
        </Select>
        <Button block loading={startState.isLoading} onClick={() => void begin()}>
          Эхлэх
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title={title} subtitle="Зүүн талаас сонгоод баруун талтай холбоно." />
      <div className="grid gap-3 sm:grid-cols-2">
        <ul className="space-y-2">
          {(session.left ?? []).map((l) => (
            <li key={l.key}>
              <button
                type="button"
                disabled={!!matched[l.key]}
                onClick={() => setSelectedLeft(l.key)}
                className={cx(
                  'w-full rounded-xl border px-3 py-3 text-left text-sm',
                  matched[l.key] ? 'border-green-300 bg-success-50 text-success' : selectedLeft === l.key ? 'border-secondary bg-secondary-50' : 'border-slate-200 bg-white'
                )}
              >
                {l.text}
              </button>
            </li>
          ))}
        </ul>
        <ul className="space-y-2">
          {(session.right ?? []).map((r) => (
            <li key={r.key + r.text}>
              <button
                type="button"
                disabled={!selectedLeft || !!matched[r.key]}
                onClick={() => void pickRight(r.key)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-left text-sm hover:border-secondary disabled:opacity-40"
              >
                {r.text}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Button
        variant="outline"
        loading={finishState.isLoading}
        onClick={async () => {
          const fin = await finish({ id: session.id, durationSec: Math.round((Date.now() - startedAt) / 1000) }).unwrap();
          setResult({ score: fin.score, accuracy: fin.accuracy, correctCount: fin.correctCount });
        }}
      >
        Дуусгах
      </Button>
    </div>
  );
}
