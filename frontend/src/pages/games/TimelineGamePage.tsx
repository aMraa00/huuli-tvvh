import { useState } from 'react';
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button, Card, LinkButton, PageHeader, Select } from '@/components/ui';
import { useAuth, useDocumentTitle, useToast } from '@/hooks';
import { useAnswerGameMutation, useFinishGameMutation, useStartGameMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { enqueue } from '@/lib/offlineDb';
import { newClientId } from '@/lib/guest';
import { GripVertical } from 'lucide-react';

function Row({ id, title }: { id: string; title: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 ${isDragging ? 'z-10 shadow-lg' : ''}`}
    >
      <button type="button" className="touch-none text-slate-400" aria-label="Чирэх" {...attributes} {...listeners}>
        <GripVertical className="h-5 w-5" />
      </button>
      <span className="text-sm font-medium text-ink">{title}</span>
    </li>
  );
}

export default function TimelineGamePage() {
  useDocumentTitle('Он дараалал');
  const { isAuthed } = useAuth();
  const toast = useToast();
  const [difficulty, setDifficulty] = useState('medium');
  const [order, setOrder] = useState<{ key: string; title: string }[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState(Date.now());
  const [feedback, setFeedback] = useState<{ positions?: boolean[]; correctOrder?: { key: string; title: string; dateLabel: string }[] } | null>(null);
  const [start, startState] = useStartGameMutation();
  const [answer] = useAnswerGameMutation();
  const [finish] = useFinishGameMutation();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const begin = async () => {
    try {
      const s = await start({ gameType: 'timeline', difficulty, category: 'history' }).unwrap();
      setSessionId(s.id);
      setOrder(s.events ?? []);
      setStartedAt(Date.now());
      setFeedback(null);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setOrder((items) => {
      const oldIndex = items.findIndex((x) => x.key === active.id);
      const newIndex = items.findIndex((x) => x.key === over.id);
      return arrayMove(items, oldIndex, newIndex);
    });
  };

  const submit = async () => {
    const keys = order.map((o) => o.key);
    const durationSec = Math.round((Date.now() - startedAt) / 1000);
    try {
      if (!navigator.onLine && isAuthed) {
        await enqueue('timeline_game', {
          clientId: newClientId(),
          gameType: 'timeline',
          category: 'history',
          difficulty,
          durationSec,
          answers: [{ key: 'order', value: keys }]
        });
        toast('info', 'Офлайн хадгаллаа — сервер дахин шалгана.');
        setFeedback({ positions: keys.map(() => true) });
        return;
      }
      if (!sessionId) return;
      const r = await answer({ id: sessionId, key: 'order', value: keys }).unwrap();
      setFeedback(r);
      await finish({ id: sessionId, durationSec }).unwrap();
      toast(r.isCorrect ? 'success' : 'info', r.isCorrect ? 'Бүрэн зөв!' : `Зөв байрлал: ${r.correctPositions}/${keys.length}`);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  if (!sessionId && !feedback) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <PageHeader title="Он дараалал" subtitle="Үйл явдлыг эртнээс хойш чирж байрлуулна." />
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
    <div className="mx-auto max-w-lg space-y-4">
      <PageHeader title="Он дараалал" subtitle="Эрт → Хожуу" />
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order.map((o) => o.key)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {order.map((o, idx) => (
              <div key={o.key}>
                <Row id={o.key} title={o.title} />
                {feedback?.positions && (
                  <p className={`px-2 text-xs ${feedback.positions[idx] ? 'text-success' : 'text-danger'}`}>
                    {feedback.positions[idx] ? 'Зөв' : 'Буруу'}
                    {feedback.correctOrder?.[idx] ? ` · Зөв: ${feedback.correctOrder[idx].title} (${feedback.correctOrder[idx].dateLabel})` : ''}
                  </p>
                )}
              </div>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {!feedback ? (
        <Button block onClick={() => void submit()}>
          Шалгах
        </Button>
      ) : (
        <div className="flex gap-2">
          <Button
            onClick={() => {
              setSessionId(null);
              setFeedback(null);
              void begin();
            }}
          >
            Дахин
          </Button>
          <LinkButton to="/games" variant="outline">
            Буцах
          </LinkButton>
        </div>
      )}
      {feedback && !feedback.positions?.every(Boolean) && (
        <Card>
          <h2 className="font-semibold">Зөв дараалал</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {(feedback.correctOrder ?? []).map((c) => (
              <li key={c.key}>
                {c.title} <span className="text-ink-muted">({c.dateLabel})</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
