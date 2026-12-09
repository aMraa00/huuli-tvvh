import { Link } from 'react-router-dom';
import { Button, EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import { useDocumentTitle, useToast } from '@/hooks';
import { useBookmarksQuery, useRemoveBookmarkMutation } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { formatDate } from '@/lib/format';

export default function BookmarksPage() {
  useDocumentTitle('Хадгалсан');
  const { data, isLoading, isError, refetch } = useBookmarksQuery();
  const [remove] = useRemoveBookmarkMutation();
  const toast = useToast();

  return (
    <div>
      <PageHeader title="Хадгалсан" subtitle="Таны тэмдэглэсэн хууль, зүйл, түүх." />
      {isLoading && <ListSkeleton rows={3} />}
      {isError && <ErrorState onRetry={refetch} />}
      {data && !data.items.length && <EmptyState title="Хадгалсан зүйл алга" />}
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {(data?.items ?? []).map((b) => (
          <li key={b._id} className="flex items-start justify-between gap-3 px-4 py-3">
            <Link to={b.link} className="min-w-0 flex-1">
              <p className="font-medium text-ink">{b.title}</p>
              {b.subtitle && <p className="text-sm text-ink-muted">{b.subtitle}</p>}
              <p className="text-xs text-ink-muted">{formatDate(b.createdAt)}</p>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void remove(b._id)
                  .unwrap()
                  .then(() => toast('success', 'Устгалаа'))
                  .catch((e) => toast('error', errorMessage(e)))
              }
            >
              Устгах
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
