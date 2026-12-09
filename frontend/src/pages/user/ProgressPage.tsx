import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, ErrorState, ListSkeleton, PageHeader, Segmented, StatCard } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { useProgressQuery } from '@/store/api';
import { GAME_LABEL, minutesLabel, pct } from '@/lib/format';

export default function ProgressPage() {
  useDocumentTitle('Ахиц');
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const { data, isLoading, isError, refetch } = useProgressQuery(range);

  if (isLoading) return <ListSkeleton rows={5} />;
  if (isError || !data) return <ErrorState onRetry={refetch} />;

  const hasData = data.daily.some((d) => d.studyMinutes || d.completedCards || d.totalAnswers);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ахиц"
        subtitle="Зөвхөн таны бодит үйлдлээс тооцсон статистик. Хиймэл тоо байхгүй."
        actions={
          <Segmented
            label="Хугацаа"
            value={range}
            onChange={setRange}
            options={[
              { value: 7, label: '7 хоног' },
              { value: 30, label: '30 хоног' },
              { value: 90, label: '90 хоног' }
            ]}
          />
        }
      />

      {!hasData && <p className="text-sm text-ink-muted">Энэ хугацаанд үйлдэл бүртгэгдээгүй.</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Суралцсан" value={minutesLabel(data.daily.reduce((s, d) => s + d.studyMinutes, 0))} />
        <StatCard label="Карт" value={data.daily.reduce((s, d) => s + d.completedCards, 0)} />
        <StatCard label="XP" value={data.daily.reduce((s, d) => s + d.earnedXP, 0)} />
      </div>

      {hasData && (
        <Card>
          <h2 className="mb-3 font-semibold">Өдөр тутмын минут</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="studyMinutes" name="Минут" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {data.examTrend.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">Шалгалтын хандлага</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.examTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => String(v).slice(5, 10)} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="percentage" name="%" stroke="#142D4E" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {data.topicAccuracy.length > 0 && (
        <Card>
          <h2 className="mb-2 font-semibold">Сэдвийн нарийвчлал</h2>
          <ul className="space-y-2 text-sm">
            {data.topicAccuracy.map((t) => (
              <li key={t.label + t.category} className="flex justify-between gap-2">
                <span>{t.label}</span>
                <span className="text-ink-muted">
                  {pct(t.accuracy)} ({t.correct}/{t.total})
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.games.length > 0 && (
        <Card>
          <h2 className="mb-2 font-semibold">Тоглоом</h2>
          <ul className="space-y-1 text-sm">
            {data.games.map((g) => (
              <li key={g.gameType} className="flex justify-between">
                <span>{GAME_LABEL[g.gameType] ?? g.gameType}</span>
                <span className="text-ink-muted">
                  {g.count}× · {pct(g.avgAccuracy)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
