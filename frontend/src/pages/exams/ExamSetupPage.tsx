import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpenCheck, Timer } from 'lucide-react';
import { Button, Card, Input, PageHeader, Select } from '@/components/ui';
import { useDocumentTitle, useToast } from '@/hooks';
import { useExamAvailabilityQuery, useExamTemplatesQuery, useStartExamMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { cx } from '@/lib/format';

const MODES = [
  { value: 'exam' as const, label: 'Шалгалт', hint: 'Зөв хариу дууссаны дараа харагдана', icon: Timer },
  { value: 'practice' as const, label: 'Дадлага', hint: 'Хариулмагц зөв эсэх, тайлбар гарна', icon: BookOpenCheck }
];

export default function ExamSetupPage() {
  useDocumentTitle('Шалгалт тохируулах');
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const templates = useExamTemplatesQuery();
  const [templateId, setTemplateId] = useState(params.get('template') ?? '');
  const [mode, setMode] = useState<'practice' | 'exam'>('exam');
  const [questionCount, setQuestionCount] = useState(20);
  const [duration, setDuration] = useState(30);
  const [start, { isLoading }] = useStartExamMutation();

  const selected = templates.data?.items.find((t) => t._id === templateId);
  useEffect(() => {
    if (selected) {
      setQuestionCount(selected.questionCount);
      setDuration(selected.duration);
      setMode(selected.defaultMode);
    }
  }, [selected]);

  const availability = useExamAvailabilityQuery(
    selected
      ? { examType: selected.examType, categories: selected.categories.join(','), topicIds: selected.topicIds.join(',') }
      : { categories: 'law,history,intelligence_history' },
    { skip: false }
  );

  const onStart = async () => {
    try {
      const body = selected
        ? { templateId: selected._id, mode }
        : { mode, questionCount, duration, examType: 'mixed' as const, categories: ['law', 'history', 'intelligence_history'] as string[] };
      const res = await start(body).unwrap();
      if (res.shortages?.length) {
        toast('info', `Зарим ангилалд дутуу: ${res.shortages.map((s) => `${s.label} ${s.available}/${s.requested}`).join(', ')}`);
      }
      nav(`/exams/session/${res.id}`);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PageHeader title="Шалгалт тохируулах" subtitle="Дадлага горимд хариу шууд харагдана. Шалгалтын горимд — зөвхөн дууссаны дараа." />
      <Card className="space-y-4">
        <Select label="Загвар" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          <option value="">Захиалгат</option>
          {(templates.data?.items ?? []).map((t) => (
            <option key={t._id} value={t._id}>
              {t.title}
            </option>
          ))}
        </Select>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Горим</legend>
          <div className="grid grid-cols-2 gap-2">
            {MODES.map((m) => {
              const Icon = m.icon;
              const on = mode === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setMode(m.value)}
                  className={cx(
                    'flex flex-col items-start gap-1 rounded-2xl border-2 p-3 text-left transition active:scale-[0.98]',
                    on ? 'border-secondary bg-secondary-50' : 'border-slate-200 bg-white'
                  )}
                >
                  <Icon className={cx('h-5 w-5', on ? 'text-secondary' : 'text-ink-muted')} aria-hidden />
                  <span className="font-semibold text-ink">{m.label}</span>
                  <span className="text-xs leading-snug text-ink-muted">{m.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        {!selected && (
          <>
            <Input label="Асуултын тоо" type="number" min={1} max={200} value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value) || 1)} />
            <Input label="Хугацаа (мин, 0=хязгааргүй)" type="number" min={0} max={300} value={duration} onChange={(e) => setDuration(Number(e.target.value) || 0)} />
          </>
        )}
        <p className="text-sm text-ink-muted">
          Боломжтой асуулт: {availability.data?.available ?? '…'}
          {selected && (
            <>
              {' '}
              · Загвар: {selected.questionCount} асуулт / {selected.duration} мин / тэнцэх {selected.passingScore}%
            </>
          )}
        </p>
        <Button block size="lg" className="rounded-2xl" loading={isLoading} onClick={() => void onStart()} disabled={(availability.data?.available ?? 0) < 1 && availability.isSuccess}>
          Эхлэх
        </Button>
      </Card>
    </div>
  );
}
