import { Link, useParams } from 'react-router-dom';
import { Badge, Button, Card, ErrorState, LinkButton, ListSkeleton, PageHeader, ProgressBar } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { useExamAttemptQuery } from '@/store/api';
import { API_BASE } from '@/lib/config';
import { useAppSelector } from '@/store';
import { formatDuration, pct, QUESTION_TYPE_LABEL, cx } from '@/lib/format';

export default function ExamResultPage() {
  const { id = '' } = useParams();
  const token = useAppSelector((s) => s.auth.accessToken);
  const { data, isLoading, isError, refetch } = useExamAttemptQuery(id, { skip: !id });
  useDocumentTitle(data ? `Үр дүн: ${data.title}` : 'Үр дүн');

  if (isLoading) return <ListSkeleton rows={4} />;
  if (isError || !data) return <ErrorState onRetry={refetch} />;
  if (data.status === 'in_progress') {
    return (
      <Card>
        <p>Шалгалт үргэлжилж байна.</p>
        <LinkButton className="mt-3" to={`/exams/session/${data.id}`}>
          Үргэлжлүүлэх
        </LinkButton>
      </Card>
    );
  }

  const downloadPdf = async () => {
    const res = await fetch(`${API_BASE}/exams/attempts/${id}/pdf`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exam-${id}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={data.title}
        subtitle={data.autoSubmitted ? 'Хугацаа дууссан — автоматаар илгээгдсэн' : 'Илгээсэн'}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void downloadPdf()}>
              PDF
            </Button>
            <LinkButton to="/exams/setup" variant="primary">
              Дахин
            </LinkButton>
          </div>
        }
      />

      <Card className="text-center">
        <p className={cx('text-4xl font-bold', data.passed ? 'text-success' : 'text-danger')}>{pct(data.percentage ?? 0)}</p>
        <Badge className="mt-2" tone={data.passed ? 'green' : 'red'}>
          {data.passed ? 'Тэнцсэн' : 'Тэнцээгүй'} (босго {data.passingScore}%)
        </Badge>
        <p className="mt-3 text-sm text-ink-muted">
          {data.correctCount} зөв · {data.incorrectCount} буруу · {data.unansweredCount} хариулаагүй · {formatDuration(data.durationSec ?? 0)}
          {data.earnedXP ? ` · +${data.earnedXP} XP` : ''}
        </p>
        <ProgressBar className="mx-auto mt-4 max-w-sm" value={data.percentage ?? 0} tone={data.passed ? 'success' : 'primary'} />
      </Card>

      {!!data.topicBreakdown?.length && (
        <Card>
          <h2 className="font-semibold">Сэдвээр</h2>
          <ul className="mt-2 space-y-2">
            {data.topicBreakdown.map((t, i) => (
              <li key={i}>
                <div className="flex justify-between text-sm">
                  <span>{t.label}</span>
                  <span>
                    {t.correct}/{t.total}
                  </span>
                </div>
                <ProgressBar value={(t.correct / Math.max(1, t.total)) * 100} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold text-primary">Асуултууд</h2>
        {data.questions.map((q) => (
          <Card key={q.index} className={cx(q.isCorrect ? 'border-green-200' : 'border-red-100')}>
            <p className="text-xs text-ink-muted">
              {q.index + 1}. {QUESTION_TYPE_LABEL[q.questionType]} · {q.topicLabel}
            </p>
            <p className="mt-1 font-medium">{q.questionText}</p>
            <p className="mt-2 text-sm">
              Таны хариу: <span className="font-medium">{formatAnswer(q.answer)}</span>
            </p>
            <p className="text-sm text-success">Зөв: {formatAnswer(q.correctAnswer)}</p>
            {q.explanation && <p className="mt-2 text-sm text-ink-muted">{q.explanation}</p>}
          </Card>
        ))}
      </section>

      <Link to="/exams" className="text-sm text-secondary hover:underline">
        ← Шалгалтын жагсаалт
      </Link>
    </div>
  );
}

function formatAnswer(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Үнэн' : 'Худал';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}
