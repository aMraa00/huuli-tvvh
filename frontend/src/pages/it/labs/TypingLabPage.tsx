import { useEffect, useRef, useState } from 'react';
import { Button, Card, Segmented, StatCard } from '@/components/ui';
import { cx } from '@/lib/format';
import { LabShell, loadLab, saveLab, type LabTask } from './LabShell';

type Lang = 'mn' | 'en';
const KEY = 'typing';

const TEXTS: Record<Lang, string[]> = {
  mn: [
    'Компьютер нь мэдээллийг оруулах, боловсруулах, хадгалах, гаргах үндсэн үйлдлийг гүйцэтгэдэг электрон төхөөрөмж юм.',
    'Файлаа тогтмол нөөцөлж, нууц үгээ хэнд ч хэлэхгүй байх нь цахим аюулгүй байдлын энгийн боловч чухал дүрэм.',
    'Хүснэгтэд томьёо бичихдээ тэнцүү тэмдгээр эхэлж, нүдний хаягийг зөв заасан эсэхээ заавал шалгана.',
    'Албан бичгийг илгээхийн өмнө хүлээн авагчийн хаяг, гарчиг, хавсралтаа дахин нягталж үзээрэй.'
  ],
  en: [
    'A computer accepts input, processes data, stores information and produces output for the user.',
    'Always lock your screen when you leave your desk and never share your password with anyone.',
    'Use clear file names and organize your documents into folders so that you can find them quickly.',
    'Before sending an email, check the recipients, the subject line and the attachments carefully.'
  ]
};

interface Best {
  wpm: number;
  accuracy: number;
}
interface Saved {
  best: Partial<Record<Lang, Best>>;
  finished: Lang[];
}

export function TypingLabPage() {
  const [lang, setLang] = useState<Lang>('mn');
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [errors, setErrors] = useState(0);
  const [keystrokes, setKeystrokes] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [saved, setSaved] = useState<Saved>(() => loadLab(KEY, { best: {}, finished: [] }));
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const text = TEXTS[lang][idx];
  useEffect(() => saveLab(KEY, saved), [saved]);
  useEffect(() => {
    if (start === null || end !== null) return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [start, end]);

  const reset = (nextLang = lang, nextIdx = idx) => {
    setLang(nextLang);
    setIdx(nextIdx);
    setTyped('');
    setErrors(0);
    setKeystrokes(0);
    setStart(null);
    setEnd(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const elapsedMs = start === null ? 0 : (end ?? now) - start;
  const minutes = Math.max(elapsedMs / 60000, 1 / 600);
  const correctChars = [...typed].filter((ch, i) => ch === text[i]).length;
  const cpm = start === null ? 0 : Math.round(correctChars / minutes);
  const wpm = Math.round(cpm / 5);
  const accuracy = keystrokes === 0 ? 100 : Math.max(0, Math.round(((keystrokes - errors) / keystrokes) * 100));

  const onChange = (value: string) => {
    if (end !== null) return;
    if (value.length > text.length) value = value.slice(0, text.length);
    const t0 = start ?? Date.now();
    if (start === null) setStart(t0);
    if (value.length > typed.length) {
      const added = value.slice(typed.length);
      setKeystrokes((k) => k + added.length);
      setErrors((e) => e + [...added].filter((ch, i) => ch !== text[typed.length + i]).length);
    }
    setTyped(value);
    if (value === text) {
      const t1 = Date.now();
      setEnd(t1);
      setNow(t1);
      const mins = (t1 - t0) / 60000;
      const finalWpm = Math.round(text.length / 5 / Math.max(mins, 1 / 600));
      const total = keystrokes + Math.max(0, value.length - typed.length);
      const finalAcc = total === 0 ? 100 : Math.round(((total - errors) / total) * 100);
      setSaved((s) => {
        const prev = s.best[lang];
        return {
          finished: [...new Set([...s.finished, lang])],
          best: { ...s.best, [lang]: !prev || finalWpm > prev.wpm ? { wpm: finalWpm, accuracy: Math.max(finalAcc, prev?.accuracy ?? 0) } : { ...prev, accuracy: Math.max(prev.accuracy, finalAcc) } }
        };
      });
    }
  };

  const tasks: LabTask[] = [
    { id: 'mn', text: 'Монгол эх бичвэрийг бүрэн бич', hint: 'Компьютерийн гарын байршлыг кирилл болгоно (Windows: Win+Space)', done: saved.finished.includes('mn') },
    { id: 'en', text: 'Англи эх бичвэрийг бүрэн бич', done: saved.finished.includes('en') },
    { id: 'acc', text: '95%-иас доошгүй нарийвчлалтай бичвэр дуусга', done: Object.values(saved.best).some((b) => (b?.accuracy ?? 0) >= 95) },
    { id: 'wpm', text: 'Минутад 25-аас доошгүй үг (WPM) бич', done: Object.values(saved.best).some((b) => (b?.wpm ?? 0) >= 25) }
  ];

  return (
    <LabShell title="Хурдан бичих дасгал" subtitle="Монгол, англи бичвэрээр WPM, CPM, нарийвчлалаа хэмж" chapter={{ slug: 'computer-basics', label: 'Компьютерын үндэс' }} tasks={tasks}>
      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented
            label="Хэл"
            value={lang}
            onChange={(v) => reset(v, 0)}
            options={[
              { value: 'mn', label: 'Монгол' },
              { value: 'en', label: 'English' }
            ]}
          />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => reset()}>
              Дахин эхлэх
            </Button>
            <Button size="sm" variant="ghost" onClick={() => reset(lang, (idx + 1) % TEXTS[lang].length)}>
              Өөр бичвэр
            </Button>
          </div>
        </div>

        <p className="select-none rounded-xl bg-slate-50 p-4 font-mono text-lg leading-relaxed" aria-label={`Бичих бичвэр: ${text}`}>
          {[...text].map((ch, i) => {
            const t = typed[i];
            return (
              <span
                key={i}
                aria-hidden
                className={cx(
                  t === undefined ? 'text-ink-muted' : t === ch ? 'text-success' : 'rounded-sm bg-danger-50 text-danger',
                  i === typed.length && end === null && 'border-b-2 border-secondary'
                )}
              >
                {ch}
              </span>
            );
          })}
        </p>

        <textarea
          ref={inputRef}
          value={typed}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          disabled={end !== null}
          rows={3}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          aria-label="Энд бичнэ үү"
          placeholder={start === null ? 'Бичиж эхлэхэд хугацаа автоматаар эхэлнэ…' : ''}
          className="w-full rounded-xl border border-slate-300 p-3 font-mono text-base focus:border-secondary focus:outline-none disabled:bg-slate-50"
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-live="polite">
          <StatCard label="WPM (үг/мин)" value={wpm} />
          <StatCard label="CPM (тэмдэгт/мин)" value={cpm} />
          <StatCard label="Нарийвчлал" value={`${accuracy}%`} />
          <StatCard label="Хугацаа" value={`${Math.floor(elapsedMs / 1000)} сек`} hint={`Алдаа: ${errors}`} />
        </div>

        {end !== null && (
          <p role="status" className="rounded-xl bg-success-50 p-3 text-sm">
            Дууслаа! {wpm} WPM, {accuracy}% нарийвчлал.{' '}
            <button type="button" className="font-medium text-secondary hover:underline" onClick={() => reset(lang, (idx + 1) % TEXTS[lang].length)}>
              Дараагийн бичвэр →
            </button>
          </p>
        )}

        <p className="text-xs text-ink-muted">
          WPM = (зөв тэмдэгт ÷ 5) ÷ минут. Нарийвчлал нь засварласан ч гэсэн анх буруу дарсан товчийг тооцно. Хуулж буулгах боломжгүй.
          {saved.best[lang] && ` Таны шилдэг (${lang === 'mn' ? 'монгол' : 'англи'}): ${saved.best[lang]!.wpm} WPM, ${saved.best[lang]!.accuracy}%.`}
        </p>
      </Card>
    </LabShell>
  );
}
