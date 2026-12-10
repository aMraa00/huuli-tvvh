import { useMemo, useState, type ReactNode } from 'react';
import {
  Brain,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  Landmark,
  ListChecks,
  Monitor,
  RotateCcw,
  Scale,
  ScrollText,
  Search,
  Shield,
  Shuffle,
  SlidersHorizontal,
  Trophy,
  type LucideIcon
} from 'lucide-react';
import type { ExamTemplate } from '@/types';
import { cx } from '@/lib/format';

type Tone = { icon: LucideIcon; tile: string };

function toneOf(t: ExamTemplate): Tone {
  if (t.categories.includes('it')) {
    if (t.examType === 'adaptive') return { icon: Brain, tile: 'bg-success-50 text-success' };
    if (t.examType === 'mistakes') return { icon: RotateCcw, tile: 'bg-success-50 text-success' };
    return { icon: Monitor, tile: 'bg-success-50 text-success' };
  }
  switch (t.examType) {
    case 'law':
      return { icon: /undsen/.test(t.slug) ? Landmark : Scale, tile: 'bg-primary-50 text-primary' };
    case 'history':
      return { icon: ScrollText, tile: 'bg-accent-50 text-accent-700' };
    case 'intelligence_history':
      return { icon: Shield, tile: 'bg-amber-50 text-amber-800' };
    case 'benchmark':
      return { icon: Trophy, tile: 'bg-secondary-50 text-secondary' };
    case 'daily':
      return { icon: CalendarDays, tile: 'bg-secondary-50 text-secondary' };
    case 'mistakes':
      return { icon: RotateCcw, tile: 'bg-danger-50 text-danger' };
    case 'adaptive':
      return { icon: Brain, tile: 'bg-secondary-50 text-secondary' };
    default:
      return { icon: Shuffle, tile: 'bg-slate-100 text-ink' };
  }
}

/** Гарчгийн төгсгөлийн «(50 асуулт, 50 минут)» хэсгийг хасна — тоо нь тэмдэглэгээнд харагдана. */
const cleanTitle = (title: string) => title.replace(/\s*\(\d+\s*асуулт(,\s*\d+\s*минут)?\)\s*$/i, '');

function groupsOf(items: ExamTemplate[], subject: 'core' | 'it') {
  const groups: { key: string; title: string; items: ExamTemplate[] }[] =
    subject === 'it'
      ? [
          { key: 'general', title: 'Ерөнхий шалгалт', items: [] },
          { key: 'chapters', title: 'Бүлэг тус бүрээр', items: [] }
        ]
      : [
          { key: 'general', title: 'Жишиг ба холимог', items: [] },
          { key: 'law', title: 'Хууль', items: [] },
          { key: 'history', title: 'Түүх', items: [] }
        ];
  const pick = (key: string) => groups.find((g) => g.key === key)!;
  for (const t of items) {
    if (subject === 'it') pick(t.slug.startsWith('it-ch-') ? 'chapters' : 'general').items.push(t);
    else if (t.examType === 'law') pick('law').items.push(t);
    else if (t.examType === 'history' || t.examType === 'intelligence_history') pick('history').items.push(t);
    else pick('general').items.push(t);
  }
  return groups.filter((g) => g.items.length);
}

const COLLAPSED = 6;

function Meta({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-medium text-ink-muted ring-1 ring-slate-200">
      <Icon className="h-3 w-3" aria-hidden />
      {children}
    </span>
  );
}

export function TemplatePicker({
  templates,
  subject,
  value,
  onChange,
  loading
}: {
  templates: ExamTemplate[];
  subject: 'core' | 'it';
  value: string;
  onChange: (id: string) => void;
  loading?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? templates.filter((t) => `${t.title} ${t.description}`.toLowerCase().includes(q)) : templates;
  }, [templates, query]);
  const groups = useMemo(() => groupsOf(filtered, subject), [filtered, subject]);

  const card = (t: ExamTemplate) => {
    const on = value === t._id;
    const { icon: Icon, tile } = toneOf(t);
    return (
      <button
        key={t._id}
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => onChange(t._id)}
        className={cx(
          'group relative flex w-full items-start gap-3 rounded-2xl border-2 p-3 text-left transition',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary active:scale-[0.99]',
          on ? 'border-secondary bg-secondary-50 shadow-sm' : 'border-slate-200 bg-white hover:border-secondary/40 hover:shadow-sm'
        )}
      >
        <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tile)}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 pr-5">
          <span className="block text-sm font-semibold leading-snug text-ink">{cleanTitle(t.title)}</span>
          {t.description && <span className="mt-0.5 line-clamp-2 text-xs leading-snug text-ink-muted">{t.description}</span>}
          <span className="mt-2 flex flex-wrap gap-1">
            <Meta icon={ListChecks}>{t.questionCount} асуулт</Meta>
            <Meta icon={Clock}>{t.duration ? `${t.duration} мин` : 'Хугацаагүй'}</Meta>
            {t.defaultMode === 'practice' && <Meta icon={CheckCircle2}>Дадлага</Meta>}
          </span>
        </span>
        {on && <CheckCircle2 className="absolute right-3 top-3 h-5 w-5 text-secondary" aria-hidden />}
      </button>
    );
  };

  const customOn = value === '';

  return (
    <div className="space-y-4" role="radiogroup" aria-label="Шалгалтын загвар">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-semibold text-ink">Загвар сонгох</h2>
        {templates.length > 8 && (
          <label className="relative block sm:w-64">
            <span className="sr-only">Загвар хайх</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Загвар хайх…"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-secondary focus:outline-none"
            />
          </label>
        )}
      </div>

      <button
        type="button"
        role="radio"
        aria-checked={customOn}
        onClick={() => onChange('')}
        className={cx(
          'relative flex w-full items-center gap-3 rounded-2xl border-2 border-dashed p-3 text-left transition active:scale-[0.99]',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
          customOn ? 'border-secondary bg-secondary-50' : 'border-slate-300 bg-white hover:border-secondary/50'
        )}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-ink">
          <SlidersHorizontal className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 pr-5">
          <span className="block text-sm font-semibold text-ink">Захиалгат шалгалт</span>
          <span className="block text-xs text-ink-muted">
            {subject === 'it' ? 'Бүлэг, асуултын тоо, хугацаа, хүндрэлээ өөрөө сонгоно' : 'Хууль, асуултын тоо, хугацаа, хүндрэлээ өөрөө сонгоно'}
          </span>
        </span>
        {customOn && <CheckCircle2 className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-secondary" aria-hidden />}
      </button>

      {loading && (
        <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))]">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      )}

      {groups.map((g) => {
        const open = expanded[g.key] || !!query.trim();
        const shown = open ? g.items : g.items.slice(0, COLLAPSED);
        const selectedHidden = !open && g.items.slice(COLLAPSED).some((t) => t._id === value);
        return (
          <section key={g.key} aria-label={g.title}>
            <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              {g.title}
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal">{g.items.length}</span>
            </h3>
            <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))]">
              {shown.map(card)}
              {selectedHidden && g.items.filter((t) => t._id === value).map(card)}
            </div>
            {g.items.length > COLLAPSED && !query.trim() && (
              <button
                type="button"
                onClick={() => setExpanded((e) => ({ ...e, [g.key]: !open }))}
                aria-expanded={open}
                className="mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-secondary hover:bg-secondary-50"
              >
                {open ? 'Хураах' : `Бүгдийг харах (${g.items.length})`}
                <ChevronDown className={cx('h-4 w-4 transition', open && 'rotate-180')} aria-hidden />
              </button>
            )}
          </section>
        );
      })}

      {!loading && groups.length === 0 && <p className="rounded-2xl bg-slate-50 p-4 text-center text-sm text-ink-muted">Хайлтад тохирох загвар алга.</p>}
    </div>
  );
}
