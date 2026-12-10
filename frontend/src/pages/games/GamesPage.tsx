import { Link } from 'react-router-dom';
import { Keyboard, Layers, Link2, ListOrdered, MousePointerClick, Sigma, TextCursorInput } from 'lucide-react';
import { Card, PageHeader } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';

const GAMES = [
  { to: '/games/flashcards', icon: Layers, title: 'Флаш карт', desc: 'SRS давталт: 10 мин · 1 · 3 · 7 · 14 · 30 хоног' },
  { to: '/games/matching', icon: Link2, title: 'Хослуулах', desc: 'Нэр томьёо / утга хослуулах' },
  { to: '/games/timeline', icon: ListOrdered, title: 'Он дараалал', desc: 'Үйл явдлыг зөв дараалалд оруулах' },
  { to: '/games/fill-blank', icon: TextCursorInput, title: 'Нөхөх дасгал', desc: 'Албан эхийн нөхөх асуулт' }
];

const IT_GAMES = [
  { to: '/games/it-quiz?kind=shortcut', icon: Keyboard, title: 'Shortcut Master', desc: 'Товчлолыг виртуал гар дээр бүрдүүлэх' },
  { to: '/games/it-quiz?kind=formula', icon: Sigma, title: 'Formula Challenge', desc: 'Excel томьёо, функц, алдааны код' },
  { to: '/games/it-quiz?kind=icon', icon: MousePointerClick, title: 'Icon & Menu Quiz', desc: 'Программын дүрс, цэсийг таних' },
  { to: '/games/matching?category=it', icon: Link2, title: 'IT Match', desc: 'IT нэр томьёо — монгол утга' }
];

export default function GamesPage() {
  useDocumentTitle('Тоглоом');
  return (
    <div>
      <PageHeader title="Тоглоом" subtitle="Оноог сервер тооцно. Offline үед зөвхөн флаш карт / он дарааллыг синк хийнэ." />
      {[
        { title: 'Хууль, түүх', items: GAMES },
        { title: 'Мэдээллийн технологи', items: IT_GAMES }
      ].map((group) => (
        <section key={group.title} className="mb-6">
          <h2 className="mb-3 font-semibold text-primary">{group.title}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {group.items.map((g) => (
              <li key={g.to}>
                <Link to={g.to}>
                  <Card className="h-full hover:border-secondary/40">
                    <g.icon className="mb-2 h-6 w-6 text-secondary" aria-hidden />
                    <h3 className="font-semibold text-ink">{g.title}</h3>
                    <p className="mt-1 text-sm text-ink-muted">{g.desc}</p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
