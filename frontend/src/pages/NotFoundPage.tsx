import { LinkButton, EmptyState } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';

export default function NotFoundPage() {
  useDocumentTitle('Олдсонгүй');
  return (
    <EmptyState
      title="Хуудас олдсонгүй"
      description="Таны нээсэн хаяг байхгүй эсвэл зөөсөн байж болно."
      action={<LinkButton to="/">Нүүр рүү</LinkButton>}
    />
  );
}
