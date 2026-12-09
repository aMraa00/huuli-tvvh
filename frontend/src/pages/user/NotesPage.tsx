import { Link } from 'react-router-dom';
import { Button, EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/ui';
import { useDocumentTitle, useToast } from '@/hooks';
import { useDeleteNoteMutation, useNotesQuery } from '@/store/api';
import { errorMessage } from '@/store/baseQuery';
import { formatDate } from '@/lib/format';

export default function NotesPage() {
  useDocumentTitle('Тэмдэглэл');
  const { data, isLoading, isError, refetch } = useNotesQuery({ limit: 50 });
  const [del] = useDeleteNoteMutation();
  const toast = useToast();

  return (
    <div>
      <PageHeader title="Тэмдэглэл" subtitle="Унших явцад хийсэн тэмдэглэлүүд." />
      {isLoading && <ListSkeleton rows={3} />}
      {isError && <ErrorState onRetry={refetch} />}
      {data && !data.items.length && <EmptyState title="Тэмдэглэл алга" />}
      <ul className="space-y-3">
        {(data?.items ?? []).map((n) => (
          <li key={n._id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <Link to={n.link} className="font-medium text-ink hover:text-secondary">
                {n.title || 'Тэмдэглэл'}
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  void del(n._id)
                    .unwrap()
                    .then(() => toast('success', 'Устгалаа'))
                    .catch((e) => toast('error', errorMessage(e)))
                }
              >
                Устгах
              </Button>
            </div>
            {n.selectedText && <blockquote className="mt-2 border-l-2 border-accent pl-3 text-sm text-ink-muted">{n.selectedText}</blockquote>}
            <p className="mt-2 text-sm">{n.noteText}</p>
            <p className="mt-2 text-xs text-ink-muted">{formatDate(n.updatedAt, true)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
