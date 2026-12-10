import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpenCheck, Timer } from 'lucide-react';
import { Button, Card, Input, PageHeader, Segmented, Select } from '@/components/ui';
import { useDocumentTitle, useToast } from '@/hooks';
import { useExamAvailabilityQuery, useExamTemplatesQuery, useItChaptersQuery, useLawsQuery, useStartExamMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { cx } from '@/lib/format';

const MODES = [
  { value: 'exam' as const, label: 'Шалгалт', hint: 'Зөв хариу дууссаны дараа харагдана', icon: Timer },
  { value: 'practice' as const, label: 'Дадлага', hint: 'Хариулмагц зөв эсэх, тайлбар гарна', icon: BookOpenCheck }
];

const CORE_CATEGORIES = ['law', 'history', 'intelligence_history'];
const IT_COUNTS = [15, 20, 30, 50, 100];

export default function ExamSetupPage() {
  useDocumentTitle('Шалгалт тохируулах');
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const templates = useExamTemplatesQuery();
  const [subject, setSubject] = useState<'core' | 'it'>(params.get('category') === 'it' ? 'it' : 'core');
  const itChapters = useItChaptersQuery(undefined, { skip: subject !== 'it' });
  const laws = useLawsQuery(undefined, { skip: subject !== 'core' });
  const [lawIds, setLawIds] = useState<string[]>([]);
  const [templateId, setTemplateId] = useState(params.get('template') ?? '');
  const [mode, setMode] = useState<'practice' | 'exam'>('exam');
  const [questionCount, setQuestionCount] = useState(20);
  const [duration, setDuration] = useState(30);
  const [difficulty, setDifficulty] = useState('mixed');
  const [chapterIds, setChapterIds] = useState<string[]>([]);
  const [start, { isLoading }] = useStartExamMutation();

  // ?templateSlug=it-ch-excel гэх мэтээр бүлгийн хуудаснаас шууд нээх
  const slugParam = params.get('templateSlug');
  const idParam = params.get('template');
  useEffect(() => {
    if ((!slugParam && !idParam) || !templates.data) return;
    const t = templates.data.items.find((x) => (slugParam ? x.slug === slugParam : x._id === idParam));
    if (t) {
      setTemplateId(t._id);
      setSubject(t.categories.includes('it') ? 'it' : 'core');
    }
  }, [slugParam, idParam, templates.data]);

  const visibleTemplates = useMemo(
    () => (templates.data?.items ?? []).filter((t) => (subject === 'it' ? t.categories.includes('it') : !t.categories.includes('it'))),
    [templates.data, subject]
  );
  const selected = visibleTemplates.find((t) => t._id === templateId);

  useEffect(() => {
    if (selected) {
      setQuestionCount(selected.questionCount);
      setDuration(selected.duration);
      setMode(selected.defaultMode);
    }
  }, [selected]);

  useEffect(() => {
    if (subject === 'it' && !IT_COUNTS.includes(questionCount)) setQuestionCount(20);
  }, [subject, questionCount]);

  const lawOnly = subject === 'core' && lawIds.length > 0;
  const customCategories = subject === 'it' ? ['it'] : lawOnly ? ['law'] : CORE_CATEGORIES;
  const customTopicIds = subject === 'it' ? chapterIds : lawOnly ? lawIds : [];
  const availability = useExamAvailabilityQuery(
    selected
      ? { examType: selected.examType, categories: selected.categories.join(','), topicIds: selected.topicIds.join(',') }
      : {
          categories: customCategories.join(','),
          ...(customTopicIds.length ? { topicIds: customTopicIds.join(',') } : {}),
          ...(difficulty !== 'mixed' ? { difficulty } : {})
        }
  );
  const customTitle =
    subject === 'it'
      ? `МТ холимог шалгалт · ${questionCount} асуулт`
      : lawOnly
        ? `${lawIds.length === 1 ? (laws.data?.items.find((l) => l._id === lawIds[0])?.title ?? 'Хуулийн шалгалт') : `${lawIds.length} хуулийн шалгалт`} · ${questionCount} асуулт`
        : undefined;

  const onStart = async () => {
    try {
      const body = selected
        ? { templateId: selected._id, mode }
        : {
            mode,
            questionCount,
            duration,
            examType: subject === 'it' ? ('it' as const) : lawOnly ? ('law' as const) : ('mixed' as const),
            title: customTitle,
            categories: customCategories,
            ...(customTopicIds.length ? { topicIds: customTopicIds } : {}),
            ...(difficulty !== 'mixed' ? { difficulty } : {})
          };
      const res = await start(body).unwrap();
      if (res.shortages?.length) {
        toast('info', `Зарим ангилалд дутуу: ${res.shortages.map((s) => `${s.label} ${s.available}/${s.requested}`).join(', ')}`);
      }
      nav(`/exams/session/${res.id}`);
    } catch (e) {
      toast('error', errorMessage(e));
    }
  };

  const toggleChapter = (cid: string) => setChapterIds((cur) => (cur.includes(cid) ? cur.filter((x) => x !== cid) : [...cur, cid]));

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PageHeader title="Шалгалт тохируулах" subtitle="Дадлага горимд хариу шууд харагдана. Шалгалтын горимд — зөвхөн дууссаны дараа." />
      <Card className="space-y-4">
        <Segmented
          label="Хичээл"
          value={subject}
          onChange={(v) => {
            setSubject(v);
            setTemplateId('');
          }}
          options={[
            { value: 'core', label: 'Хууль, түүх' },
            { value: 'it', label: 'Мэдээллийн технологи' }
          ]}
        />
        <Select label="Загвар" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          <option value="">Захиалгат</option>
          {visibleTemplates.map((t) => (
            <option key={t._id} value={t._id}>
              {t.title}
            </option>
          ))}
        </Select>
        {selected?.description && <p className="-mt-2 text-xs leading-relaxed text-ink-muted">{selected.description}</p>}
        {selected && !selected.isOfficialStandard && selected.categories.includes('it') && (
          <p className="-mt-2 rounded-xl bg-accent-50 p-2 text-xs text-ink">Энэ нь сургалтын дадлагын бүтэц бөгөөд албан ёсны шалгалтын бүтэц гэж баталгаажаагүй.</p>
        )}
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
            {subject === 'it' ? (
              <div>
                <p className="mb-2 text-sm font-medium">Асуултын тоо</p>
                <Segmented label="Асуултын тоо" value={questionCount} onChange={setQuestionCount} options={IT_COUNTS.map((n) => ({ value: n, label: String(n) }))} />
              </div>
            ) : (
              <Input label="Асуултын тоо" type="number" min={1} max={200} value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value) || 1)} />
            )}
            <Input label="Хугацаа (мин, 0=хязгааргүй)" type="number" min={0} max={300} value={duration} onChange={(e) => setDuration(Number(e.target.value) || 0)} />
            <Select label="Хүндийн түвшин" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="mixed">Холимог</option>
              <option value="easy">Хялбар</option>
              <option value="medium">Дунд</option>
              <option value="hard">Хүнд</option>
            </Select>
            {subject === 'it' && (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Бүлэг (сонгоогүй бол бүх бүлэг)</legend>
                <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
                  {(itChapters.data?.items ?? []).map((c) => {
                    const on = chapterIds.includes(c._id);
                    return (
                      <button
                        key={c._id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleChapter(c._id)}
                        className={cx('rounded-full border px-3 py-1.5 text-xs font-medium transition', on ? 'border-secondary bg-secondary text-white' : 'border-slate-300 bg-white text-ink')}
                      >
                        {c.number}. {c.title}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            {subject === 'core' && (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Хууль (сонгоогүй бол хууль, түүх холимог)</legend>
                <div className="flex flex-wrap gap-1.5">
                  {(laws.data?.items ?? []).map((l) => {
                    const on = lawIds.includes(l._id);
                    return (
                      <button
                        key={l._id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setLawIds((cur) => (cur.includes(l._id) ? cur.filter((x) => x !== l._id) : [...cur, l._id]))}
                        className={cx('rounded-full border px-3 py-1.5 text-xs font-medium transition', on ? 'border-secondary bg-secondary text-white' : 'border-slate-300 bg-white text-ink')}
                      >
                        {l.title}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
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
