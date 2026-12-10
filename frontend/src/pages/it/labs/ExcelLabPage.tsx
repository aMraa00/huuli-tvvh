import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui';
import { Matrix, SUPPORTED_FUNCTIONS, Workbook, evaluateFormula, isErr, parseRef, refName } from '@/lib/formula';
import { cx } from '@/lib/format';
import { LabShell, loadLab, saveLab, type LabTask } from './LabShell';

const ROWS = 12;
const COLS = 6;
const KEY = 'excel';

const SAMPLE: Record<string, string> = {
  A1: 'Нэр', B1: 'Хэлтэс', C1: 'Цалин (мян.₮)', D1: 'Оноо',
  A2: 'Сараа', B2: 'Санхүү', C2: '1800', D2: '92',
  A3: 'Бат', B3: 'Хүний нөөц', C3: '1500', D3: '75',
  A4: 'Номин', B4: 'Санхүү', C4: '2100', D4: '88',
  A5: 'Тэмүүлэн', B5: 'IT', C5: '2400', D5: '64',
  A6: 'Ану', B6: 'IT', C6: '1950', D6: '81'
};

const TASKS: { id: string; ref: string; text: string; hint: string; expected: string }[] = [
  { id: 'sum', ref: 'C7', text: 'C7 нүдэнд нийт цалинг тооцоол', hint: 'SUM функц, C2:C6 муж', expected: '=SUM(C2:C6)' },
  { id: 'avg', ref: 'D7', text: 'D7 нүдэнд дундаж оноог тооцоол', hint: 'AVERAGE функц', expected: '=AVERAGE(D2:D6)' },
  { id: 'if', ref: 'E2', text: 'E2: Сараагийн оноо 80-аас дээш бол "Сайн", үгүй бол "Дунд"', hint: '=IF(D2>=80,"Сайн","Дунд")', expected: '=IF(D2>=80,"Сайн","Дунд")' },
  { id: 'sumif', ref: 'C8', text: 'C8: зөвхөн Санхүү хэлтсийн цалингийн нийлбэр', hint: 'SUMIF(муж, нөхцөл, нийлбэрийн муж)', expected: '=SUMIF(B2:B6,"Санхүү",C2:C6)' },
  { id: 'countif', ref: 'D8', text: 'D8: 80 ба түүнээс дээш оноотой ажилтны тоо', hint: 'COUNTIF(D2:D6,">=80")', expected: '=COUNTIF(D2:D6,">=80")' },
  { id: 'vlookup', ref: 'F2', text: 'F2: Номингийн оноог нэрээр нь хайж ол', hint: 'VLOOKUP("Номин",A2:D6,4,FALSE)', expected: '=VLOOKUP("Номин",A2:D6,4,FALSE)' }
];

const colName = (c: number) => String.fromCharCode(65 + c);

export function ExcelLabPage() {
  const [cells, setCells] = useState<Record<string, string>>(() => loadLab(KEY, SAMPLE));
  const [sel, setSel] = useState('A1');
  const [draft, setDraft] = useState(cells.A1 ?? '');
  const barRef = useRef<HTMLInputElement>(null);

  useEffect(() => saveLab(KEY, cells), [cells]);
  const wb = useMemo(() => new Workbook(cells), [cells]);

  const select = (ref: string, focus = true) => {
    setSel(ref);
    setDraft(cells[ref] ?? '');
    if (focus) requestAnimationFrame(() => barRef.current?.focus());
  };

  const commit = (move?: 'down' | 'right') => {
    setCells((prev) => {
      const next = { ...prev };
      if (draft.trim() === '') delete next[sel];
      else next[sel] = draft;
      return next;
    });
    const p = parseRef(sel);
    if (!p || !move) return;
    const r = move === 'down' ? Math.min(ROWS - 1, p.r + 1) : p.r;
    const c = move === 'right' ? Math.min(COLS - 1, p.c + 1) : p.c;
    const ref = refName(r, c);
    setSel(ref);
    setDraft(cells[ref] ?? '');
  };

  const tasks: LabTask[] = TASKS.map((t) => {
    const raw = cells[t.ref] ?? '';
    const got = wb.result(t.ref);
    const want = evaluateFormula(t.expected, wb.sheet).display;
    return { id: t.id, text: t.text, hint: t.hint, done: raw.trim().startsWith('=') && !isErr(got.value) && got.display === want };
  });

  const selResult = wb.result(sel);
  const selIsFormula = (cells[sel] ?? '').trim().startsWith('=');

  return (
    <LabShell
      title="Excel симулятор"
      subtitle="Нүд, томьёо, функцийг дадлагажуулах хялбаршуулсан хүснэгт"
      chapter={{ slug: 'excel', label: 'Microsoft Excel' }}
      tasks={tasks}
      onReset={() => {
        setCells(SAMPLE);
        setSel('A1');
        setDraft(SAMPLE.A1);
      }}
    >
      <Card className="space-y-3 p-3">
        <div className="flex items-center gap-2">
          <span className="w-14 shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-center font-mono text-sm" aria-label="Сонгосон нүд">
            {sel}
          </span>
          <span className="font-mono text-sm italic text-ink-muted" aria-hidden>
            fx
          </span>
          <input
            ref={barRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit('down');
              } else if (e.key === 'Tab') {
                e.preventDefault();
                commit('right');
              } else if (e.key === 'Escape') {
                setDraft(cells[sel] ?? '');
              }
            }}
            onBlur={() => {
              if ((cells[sel] ?? '') !== draft) commit();
            }}
            aria-label={`${sel} нүдний утга эсвэл томьёо`}
            placeholder="Утга эсвэл =томьёо бичээд Enter дарна"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-secondary focus:outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="border-collapse text-sm" role="grid" aria-label="Ажлын хуудас">
            <thead>
              <tr>
                <th className="w-10 border border-slate-200 bg-slate-100" />
                {Array.from({ length: COLS }, (_, c) => (
                  <th key={c} scope="col" className={cx('min-w-[6.5rem] border border-slate-200 bg-slate-100 px-2 py-1 font-medium text-ink-muted', parseRef(sel)?.c === c && 'bg-secondary-100 text-secondary')}>
                    {colName(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: ROWS }, (_, r) => (
                <tr key={r}>
                  <th scope="row" className={cx('border border-slate-200 bg-slate-100 px-2 text-xs font-medium text-ink-muted', parseRef(sel)?.r === r && 'bg-secondary-100 text-secondary')}>
                    {r + 1}
                  </th>
                  {Array.from({ length: COLS }, (_, c) => {
                    const ref = refName(r, c);
                    const res = wb.result(ref);
                    const err = isErr(res.value);
                    const num = typeof res.value === 'number';
                    const text = res.value instanceof Matrix ? `${res.display.split('; ')[0]} {…}` : res.display;
                    return (
                      <td key={c} className="border border-slate-200 p-0">
                        <button
                          type="button"
                          onClick={() => select(ref)}
                          aria-label={`${ref}: ${res.display || 'хоосон'}`}
                          className={cx(
                            'block h-8 w-full truncate px-2 text-left',
                            num && 'text-right',
                            err && 'text-danger',
                            r === 0 && 'font-semibold',
                            ref === sel ? 'outline outline-2 -outline-offset-2 outline-success' : 'hover:bg-slate-50'
                          )}
                        >
                          {text}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl bg-slate-50 p-3 text-sm" aria-live="polite">
          <p>
            <span className="font-mono font-semibold">{sel}</span>
            {selIsFormula ? (
              <>
                {' '}
                = <span className={cx('font-semibold', isErr(selResult.value) && 'text-danger')}>{selResult.display || '(хоосон)'}</span>
              </>
            ) : (
              <span className="text-ink-muted"> — {cells[sel] ? 'утга' : 'хоосон нүд'}</span>
            )}
          </p>
          {isErr(selResult.value) && <p className="mt-1 text-danger">{selResult.value.message}</p>}
          {selResult.value instanceof Matrix && (
            <p className="mt-1 text-ink-muted">
              Массив үр дүн ({selResult.value.rows}×{selResult.value.cols}): {selResult.display}. Бодит Excel-д энэ нь хөрш нүднүүдэд «spill» болж гардаг; симулятор зөвхөн жагсаалтаар харуулна.
            </p>
          )}
        </div>
      </Card>

      <details className="mt-3 rounded-2xl border border-slate-200 bg-white p-3 text-sm">
        <summary className="cursor-pointer font-medium text-primary">Симуляторын дэмждэг функцууд ({SUPPORTED_FUNCTIONS.length})</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUPPORTED_FUNCTIONS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setDraft(`=${f}(`);
                barRef.current?.focus();
              }}
              className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs hover:bg-secondary-50 hover:text-secondary"
            >
              {f}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          Жагсаалтад байхгүй бодит Excel функц (жишээ нь TEXT, OFFSET) бичвэл «#UNSUPPORTED» гэж харуулна — зохиомол үр дүн гаргахгүй. Дэлгэрэнгүй:{' '}
          <Link to="/it/reference/excel" className="text-secondary hover:underline">
            Excel функцийн лавлах
          </Link>
        </p>
      </details>
    </LabShell>
  );
}
