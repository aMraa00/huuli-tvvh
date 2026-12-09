import { Link } from 'react-router-dom';
import { Layers, Link2, ListOrdered, TextCursorInput } from 'lucide-react';
import { Card, PageHeader } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';

const GAMES = [
  { to: '/games/flashcards', icon: Layers, title: 'Флаш карт', desc: 'SRS давталт: 10 мин · 1 · 3 · 7 · 14 · 30 хоног' },
  { to: '/games/matching', icon: Link2, title: 'Хослуулах', desc: 'Нэр томьёо / утга хослуулах' },
  { to: '/games/timeline', icon: ListOrdered, title: 'Он дараалал', desc: 'Үйл явдлыг зөв дараалалд оруулах' },
  { to: '/games/fill-blank', icon: TextCursorInput, title: 'Нөхөх дасгал', desc: 'Албан эхийн нөхөх асуулт' }
];

export default function GamesPage() {
  useDocumentTitle('Тоглоом');
  return (
    <div>
      <PageHeader title="Тоглоом" subtitle="Оноог сервер тооцно. Offline үед зөвхөн флаш карт / он дарааллыг синк хийнэ." />
      <ul className="grid gap-3 sm:grid-cols-2">
        {GAMES.map((g) => (
          <li key={g.to}>
            <Link to={g.to}>
              <Card className="h-full hover:border-secondary/40">
                <g.icon className="mb-2 h-6 w-6 text-secondary" aria-hidden />
                <h2 className="font-semibold text-ink">{g.title}</h2>
                <p className="mt-1 text-sm text-ink-muted">{g.desc}</p>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
