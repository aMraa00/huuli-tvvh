import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, Search } from 'lucide-react';
import { Badge, Card, ErrorState, ExternalSource, Input, ListSkeleton, PageHeader, Select } from '@/components/ui';
import { QuestionMediaView } from '@/components/it/QuestionMediaView';
import { useDebounce, useDocumentTitle } from '@/hooks';
import { useItExcelQuery, useItExtensionsQuery, useItGlossaryQuery, useItShortcutsQuery } from '@/store/api';
import { cx } from '@/lib/format';

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

function BackToIt() {
  return (
    <Link to="/it" className="mb-1 inline-flex items-center gap-1 text-sm text-secondary hover:underline">
      <ChevronLeft className="h-4 w-4" aria-hidden /> IT Academy
    </Link>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
      <Input aria-label="Хайх" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="[&_input]:pl-9" />
    </div>
  );
}

export function Kbd({ keys }: { keys: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {keys.split('+').map((k, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          {i > 0 && <span className="text-xs text-ink-muted">+</span>}
          <kbd className="min-w-[2rem] rounded-lg border border-b-2 border-slate-300 bg-slate-50 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-ink">{k}</kbd>
        </span>
      ))}
    </span>
  );
}

// ---------------------------------------------------------------- shortcuts
export function ItShortcutsPage() {
  useDocumentTitle('Товчлолын толь');
  const { data, isLoading, isError, refetch } = useItShortcutsQuery();
  const [app, setApp] = useState('');
  const [q, setQ] = useState('');
  const dq = useDebounce(norm(q), 150);
  const items = useMemo(
    () => (data?.items ?? []).filter((s) => (!app || s.app === app) && (!dq || norm(`${s.keys} ${s.mn} ${s.action}`).includes(dq))),
    [data, app, dq]
  );
  const conflicting = new Set(data?.conflicting ?? []);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={<BackToIt />} title="Товчлолын толь" subtitle="Microsoft-ын албан ёсны тусламжийн хуудсанд тулгуурласан. Хувилбар, гарын хэлнээс хамааран ялгаатай байж болно." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <SearchBox value={q} onChange={setQ} placeholder="Ctrl+C, хуулах, copy…" />
        <Select aria-label="Программ" value={app} onChange={(e) => setApp(e.target.value)} className="sm:w-48">
          <option value="">Бүх программ</option>
          {Object.entries(data?.apps ?? {}).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </Select>
      </div>
      {isLoading && <ListSkeleton rows={4} />}
      {isError && <ErrorState onRetry={refetch} />}
      <p className="mb-2 text-xs text-ink-muted">{items.length} товчлол</p>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {items.map((s) => (
          <li key={s.id} className="flex flex-col gap-1 p-3 sm:flex-row sm:items-start sm:gap-4">
            <div className="sm:w-44 sm:shrink-0">
              <Kbd keys={s.keys} />
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-ink">
                {s.mn} <span className="text-ink-muted">· {s.action}</span>
              </p>
              {s.example && <p className="mt-0.5 text-xs text-ink-muted">Жишээ: {s.example}</p>}
              {s.note && <p className="mt-0.5 text-xs text-ink-muted">{s.note}</p>}
              {conflicting.has(s.keys) && (
                <p className="mt-0.5 text-xs text-accent-700">Хөтөч дотор өөр үйлдэлтэй давхцдаг тул сургалтын тоглоомд виртуал гараар дадлагажина.</p>
              )}
            </div>
            <Badge tone="slate" className="self-start">
              {data?.apps[s.app]?.label ?? s.app}
            </Badge>
          </li>
        ))}
      </ul>
      <Card className="mt-4 space-y-1 text-sm">
        <p className="font-semibold text-ink">Эх сурвалж</p>
        {Object.values(data?.apps ?? {}).map((a) => (
          <p key={a.source.url}>
            <ExternalSource url={a.source.url} title={a.source.title} />
          </p>
        ))}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- Excel
export function ItExcelPage() {
  useDocumentTitle('Excel функцийн толь');
  const { data, isLoading, isError, refetch } = useItExcelQuery();
  const [group, setGroup] = useState('');
  const [version, setVersion] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const dq = useDebounce(norm(q), 150);
  const items = useMemo(
    () =>
      (data?.items ?? []).filter(
        (f) => (!group || f.group === group) && (!version || f.version === version) && (!dq || norm(`${f.name} ${f.purpose} ${f.syntax}`).includes(dq))
      ),
    [data, group, version, dq]
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        back={<BackToIt />}
        title="Excel функцийн толь"
        subtitle={
          <>
            Microsoft Support-ийн функцийн тайлбарт тулгуурласан. Жишээний үр дүнг{' '}
            <Link to="/it/labs/excel" className="text-secondary hover:underline">
              Excel симулятор
            </Link>
            -оор шалгана.
          </>
        }
      />
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchBox value={q} onChange={setQ} placeholder="VLOOKUP, нийлбэр, огноо…" />
        <Select aria-label="Бүлэг" value={group} onChange={(e) => setGroup(e.target.value)} className="sm:w-44">
          <option value="">Бүх бүлэг</option>
          {Object.entries(data?.groups ?? {}).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select aria-label="Хувилбар" value={version} onChange={(e) => setVersion(e.target.value)} className="sm:w-44">
          <option value="">Бүх хувилбар</option>
          {Object.entries(data?.versions ?? {}).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </div>
      {isLoading && <ListSkeleton rows={4} />}
      {isError && <ErrorState onRetry={refetch} />}
      <ul className="space-y-2">
        {items.map((f) => {
          const isOpen = open === f.name;
          return (
            <li key={f.name} className="rounded-2xl border border-slate-200 bg-white">
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : f.name)} className="flex w-full items-start gap-3 p-3 text-left">
                <span className="min-w-[6.5rem] font-mono text-sm font-bold text-primary">{f.name}</span>
                <span className="min-w-0 flex-1 text-sm text-ink">{f.purpose}</span>
                {f.version !== 'all' && <Badge tone="gold">{f.version === '365' ? '365/2021+' : `${f.version}+`}</Badge>}
              </button>
              {isOpen && (
                <div className="space-y-3 border-t border-slate-100 p-3 text-sm">
                  <p className="font-mono text-secondary">={f.syntax}</p>
                  <ul className="space-y-0.5">
                    {f.args.map((a) => (
                      <li key={a.name}>
                        <span className="font-mono text-ink">{a.name}</span> — <span className="text-ink-muted">{a.mn}</span>
                      </li>
                    ))}
                  </ul>
                  {f.example.table.length > 0 && <QuestionMediaView media={{ table: toGrid(f.example.table) }} />}
                  <p>
                    <span className="font-mono font-semibold text-ink">{f.example.formula}</span> → <span className="font-mono font-bold text-success">{f.example.result}</span>
                  </p>
                  {f.example.explain && <p className="text-ink-muted">{f.example.explain}</p>}
                  {f.volatile && <p className="text-xs text-accent-700">Үр дүн нь одоогийн огноо/цагаас хамаарч өөрчлөгдөнө.</p>}
                  {f.errors.length > 0 && (
                    <div>
                      <p className="mb-1 font-semibold text-ink">Түгээмэл алдаа</p>
                      <ul className="list-disc space-y-0.5 pl-5 text-ink-muted">
                        {f.errors.map((e, i) => (
                          <li key={i}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="text-xs text-ink-muted">Дэмжих хувилбар: {data?.versions[f.version] ?? f.version}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Card>
        <h2 className="mb-2 font-semibold text-primary">Алдааны код</h2>
        <ul className="space-y-2 text-sm">
          {(data?.errors ?? []).map((e) => (
            <li key={e.code} className="rounded-xl bg-slate-50 p-2">
              <span className="font-mono font-bold text-danger">{e.code}</span> — {e.cause}
              <p className="text-ink-muted">Засах: {e.fix}</p>
              <p className="font-mono text-xs text-ink-muted">{e.example}</p>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold text-primary">Ажлын хуудасны хэмжээ</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-ink-muted">
            <tr>
              <th className="py-1">Хувилбар</th>
              <th className="py-1">Мөр</th>
              <th className="py-1">Багана</th>
            </tr>
          </thead>
          <tbody>
            {(data?.limits ?? []).map((l) => (
              <tr key={l.version} className="border-t border-slate-100">
                <td className="py-1.5">{l.version}</td>
                <td className="py-1.5 font-mono">{l.rows}</td>
                <td className="py-1.5 font-mono">{l.columns}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs">
          <ExternalSource url="https://support.microsoft.com/en-us/office/excel-specifications-and-limits-1672b34d-7043-467e-8e27-269d656771c3" title="Microsoft Support — Excel specifications and limits" />
        </p>
      </Card>
    </div>
  );
}

function toGrid(table: (string | number)[][]): string[][] {
  const width = Math.max(...table.map((r) => r.length));
  const head = ['', ...Array.from({ length: width }, (_, i) => String.fromCharCode(65 + i))];
  return [head, ...table.map((r, i) => [String(i + 1), ...Array.from({ length: width }, (_, j) => String(r[j] ?? ''))])];
}

// ---------------------------------------------------------------- extensions
export function ItExtensionsPage() {
  useDocumentTitle('Файлын өргөтгөл');
  const { data, isLoading, isError, refetch } = useItExtensionsQuery();
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const dq = useDebounce(norm(q), 150);
  const items = useMemo(
    () => (data?.items ?? []).filter((x) => (!cat || x.category === cat) && (!dq || norm(`${x.ext} ${x.name} ${x.mn} ${x.apps}`).includes(dq))),
    [data, cat, dq]
  );
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={<BackToIt />} title="Файлын өргөтгөл" subtitle="Өргөтгөл нь файлын төрөл, нээх программыг заана. Аюултай байж болох төрлийг тэмдэглэв." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <SearchBox value={q} onChange={setQ} placeholder=".pdf, зураг, шахсан…" />
        <Select aria-label="Төрөл" value={cat} onChange={(e) => setCat(e.target.value)} className="sm:w-48">
          <option value="">Бүх төрөл</option>
          {Object.entries(data?.categories ?? {}).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </div>
      {isLoading && <ListSkeleton rows={4} />}
      {isError && <ErrorState onRetry={refetch} />}
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((x) => (
          <li key={x.ext} className={cx('rounded-2xl border bg-white p-3 text-sm', x.risk ? 'border-accent/50' : 'border-slate-200')}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-base font-bold text-primary">{x.ext}</span>
              <Badge tone="slate">{data?.categories[x.category] ?? x.category}</Badge>
            </div>
            <p className="font-medium text-ink">{x.name}</p>
            <p className="text-ink-muted">{x.mn}</p>
            <p className="mt-1 text-xs text-ink-muted">Нээх: {x.apps}</p>
            {x.risk && (
              <p className="mt-1 flex gap-1 text-xs text-accent-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {x.risk}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- glossary
export function ItGlossaryPage() {
  useDocumentTitle('IT нэр томьёо');
  const { data, isLoading, isError, refetch } = useItGlossaryQuery();
  const [q, setQ] = useState('');
  const dq = useDebounce(norm(q), 150);
  const items = useMemo(() => (data?.items ?? []).filter((t) => !dq || norm(`${t.abbr ?? ''} ${t.en} ${t.mn} ${t.def}`).includes(dq)), [data, dq]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={<BackToIt />} title="IT нэр томьёоны толь" subtitle="Бүх бүлгийн нэр томьёо нэг дор (англи — монгол)." />
      <div className="mb-4 flex">
        <SearchBox value={q} onChange={setQ} placeholder="CPU, сүлжээ, phishing…" />
      </div>
      {isLoading && <ListSkeleton rows={4} />}
      {isError && <ErrorState onRetry={refetch} />}
      <p className="mb-2 text-xs text-ink-muted">{items.length} нэр томьёо</p>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {items.map((t) => (
          <li key={`${t.abbr ?? ''}|${t.en}`} className="p-3 text-sm">
            <p className="font-semibold text-ink">
              {t.abbr && <span className="mr-1 font-mono text-secondary">{t.abbr}</span>}
              {t.en} <span className="font-normal text-ink-muted">— {t.mn}</span>
            </p>
            <p className="text-ink-muted">{t.def}</p>
            <p className="mt-1 flex flex-wrap gap-1">
              {t.chapters.map((c) => (
                <Link key={c.slug} to={`/it/${c.slug}`} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-ink-muted hover:bg-secondary-50 hover:text-secondary">
                  {c.number}. {c.title}
                </Link>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
