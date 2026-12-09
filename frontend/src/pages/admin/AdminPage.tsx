import { useState } from 'react';
import { Badge, Card, ErrorState, ListSkeleton, PageHeader, Tabs } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { API_BASE } from '@/lib/config';
import { useAppSelector } from '@/store';
import { useEffect } from 'react';

type Tab = 'overview' | 'laws' | 'questions' | 'users';

export default function AdminPage() {
  useDocumentTitle('Админ');
  const token = useAppSelector((s) => s.auth.accessToken);
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    const path = tab === 'overview' ? '/admin/stats' : tab === 'laws' ? '/admin/laws?limit=20' : tab === 'questions' ? '/admin/questions?limit=20' : '/admin/users?limit=20';
    void fetch(`${API_BASE}${path}`, { credentials: 'include', headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        if (!r.ok) throw new Error(((await r.json()) as { error?: { message?: string } }).error?.message ?? 'Алдаа');
        return r.json();
      })
      .then(setStats)
      .catch((e) => setError(e instanceof Error ? e.message : 'Алдаа'))
      .finally(() => setLoading(false));
  }, [tab, token]);

  return (
    <div className="space-y-4">
      <PageHeader title="Админ самбар" subtitle="CRUD, импорт, баталгаажуулалт — баталгаажаагүйг нийтлэхгүй." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'overview', label: 'Тойм' },
          { value: 'laws', label: 'Хууль' },
          { value: 'questions', label: 'Асуулт' },
          { value: 'users', label: 'Хэрэглэгч' }
        ]}
      />
      {loading && <ListSkeleton rows={3} />}
      {error && <ErrorState message={error} onRetry={() => setTab((t) => t)} />}
      {!loading && !error && tab === 'overview' && stats && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(stats).map(([k, v]) => (
            <Card key={k}>
              <p className="text-xs text-ink-muted">{k}</p>
              <p className="text-xl font-bold">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</p>
            </Card>
          ))}
        </div>
      )}
      {!loading && !error && tab !== 'overview' && stats && Array.isArray((stats as { items?: unknown[] }).items) && (
        <ul className="space-y-2">
          {((stats as { items: Record<string, unknown>[] }).items).map((row, i) => (
            <li key={String(row._id ?? i)} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{String(row.title ?? row.questionText ?? row.fullName ?? row.email ?? row._id)}</span>
                {row.status != null && <Badge tone="slate">{String(row.status)}</Badge>}
                {row.verificationStatus != null && <Badge tone="gold">{String(row.verificationStatus)}</Badge>}
                {row.role != null && <Badge tone="navy">{String(row.role)}</Badge>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
