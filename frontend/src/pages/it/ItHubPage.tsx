import { Link } from 'react-router-dom';
import { BookA, ClipboardCheck, FileSpreadsheet, FileType2, FolderTree, Gamepad2, Keyboard, Mail, Presentation, Sigma, Type, Zap } from 'lucide-react';
import { Card, ErrorState, ListSkeleton, PageHeader, ProgressBar } from '@/components/ui';
import { ItIcon } from '@/components/it/ItIcon';
import { useDocumentTitle } from '@/hooks';
import { useItChaptersQuery } from '@/store/api';

const REFERENCE = [
  { to: '/it/reference/shortcuts', icon: Keyboard, title: 'Товчлолын толь', desc: 'Windows, Word, Excel, PowerPoint, хөтөч' },
  { to: '/it/reference/excel', icon: Sigma, title: 'Excel функцийн толь', desc: 'Синтакс, жишээ, алдаа, хувилбарын дэмжлэг' },
  { to: '/it/reference/extensions', icon: FileType2, title: 'Файлын өргөтгөл', desc: 'Төрөл, нээх программ, аюулгүй байдлын анхааруулга' },
  { to: '/it/glossary', icon: BookA, title: 'IT нэр томьёо', desc: 'Англи — Монгол тайлбар толь' }
];

const LABS = [
  { to: '/it/labs/excel', icon: FileSpreadsheet, title: 'Excel симулятор' },
  { to: '/it/labs/word', icon: Type, title: 'Word симулятор' },
  { to: '/it/labs/explorer', icon: FolderTree, title: 'File Explorer' },
  { to: '/it/labs/powerpoint', icon: Presentation, title: 'PowerPoint' },
  { to: '/it/labs/email', icon: Mail, title: 'Цахим шуудан' },
  { to: '/it/labs/typing', icon: Keyboard, title: 'Бичих хурд' }
];

const GAMES = [
  { to: '/games/it-quiz?kind=shortcut', title: 'Shortcut Master' },
  { to: '/games/it-quiz?kind=formula', title: 'Formula Challenge' },
  { to: '/games/it-quiz?kind=icon', title: 'Icon & Menu Quiz' },
  { to: '/games/matching?category=it', title: 'IT Match' }
];

export default function ItHubPage() {
  useDocumentTitle('Компьютер ба мэдээллийн технологи');
  const { data, isLoading, isError, refetch } = useItChaptersQuery();
  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Компьютер ба мэдээллийн технологи"
        subtitle="18 бүлэг, дадлагын асуулт, лавлах сан, сургалтын симулятор. Асуултууд нь сургалтын зориулалттай — албан ёсны шалгалтын асуулт биш."
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <Link to="/exams/setup?category=it" className="rounded-2xl bg-primary p-4 text-white shadow-card transition hover:bg-primary-600">
          <ClipboardCheck className="mb-2 h-6 w-6" aria-hidden />
          <p className="font-semibold">МТ шалгалт</p>
          <p className="text-sm text-white/80">15–100 асуулт, хугацаа, түвшин сонгох</p>
        </Link>
        <Link to="/exams/setup?templateSlug=it-quick" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-secondary/50">
          <Zap className="mb-2 h-6 w-6 text-accent-700" aria-hidden />
          <p className="font-semibold text-ink">Хурдан 10/10</p>
          <p className="text-sm text-ink-muted">10 асуулт · 10 минут</p>
        </Link>
        <Link to="/exams/setup?templateSlug=it-adaptive" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-secondary/50">
          <Gamepad2 className="mb-2 h-6 w-6 text-secondary" aria-hidden />
          <p className="font-semibold text-ink">Дасан зохицох дадлага</p>
          <p className="text-sm text-ink-muted">Алдсан, сул сэдэв дээр төвлөрнө</p>
        </Link>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-primary">Бүлгүүд</h2>
        {isLoading && <ListSkeleton rows={3} />}
        {isError && <ErrorState onRetry={refetch} />}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <li key={c._id}>
              <Link to={`/it/${c.slug}`} className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-secondary/50 active:scale-[0.99]">
                <div className="mb-2 flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-50 text-secondary">
                    <ItIcon name={c.icon} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-ink-muted">{c.number}-р бүлэг</p>
                    <h3 className="font-semibold leading-tight text-ink">{c.title}</h3>
                  </div>
                </div>
                <p className="line-clamp-2 text-sm text-ink-muted">{c.summary}</p>
                <div className="mt-auto pt-3">
                  <div className="mb-1 flex justify-between text-xs text-ink-muted">
                    <span>{c.questionCount} асуулт</span>
                    {c.progress && <span>{Math.round(c.progress.progressPercentage)}% уншсан</span>}
                  </div>
                  {c.progress && <ProgressBar value={c.progress.progressPercentage} label={`${c.title} уншсан хувь`} />}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-primary">Лавлах сан</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {REFERENCE.map((r) => (
            <li key={r.to}>
              <Link to={r.to}>
                <Card className="flex h-full items-start gap-3 hover:border-secondary/40">
                  <r.icon className="h-6 w-6 shrink-0 text-secondary" aria-hidden />
                  <span>
                    <span className="block font-semibold text-ink">{r.title}</span>
                    <span className="block text-sm text-ink-muted">{r.desc}</span>
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-1 font-semibold text-primary">Сургалтын симулятор</h2>
        <p className="mb-3 text-sm text-ink-muted">Хялбаршуулсан сургалтын хэрэгсэл — бодит программын бүх боломжийг агуулахгүй. Бүх өгөгдөл зохиомол.</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {LABS.map((l) => (
            <li key={l.to}>
              <Link to={l.to} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-sm font-medium text-ink shadow-card transition hover:border-secondary/50">
                <l.icon className="h-5 w-5 shrink-0 text-secondary" aria-hidden />
                {l.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-primary">Тоглоом</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {GAMES.map((g) => (
            <li key={g.to}>
              <Link to={g.to} className="flex h-full items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 text-center text-sm font-semibold text-ink shadow-card transition hover:border-secondary/50">
                {g.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
