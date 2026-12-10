import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Copy, Play, Plus, Trash2, X } from 'lucide-react';
import { Button, Card, Input, Select, Textarea } from '@/components/ui';
import { cx } from '@/lib/format';
import { LabShell, loadLab, saveLab, type LabTask } from './LabShell';

type Layout = 'title' | 'content' | 'section' | 'blank';
type Transition = 'none' | 'fade' | 'push';

interface Slide {
  id: string;
  layout: Layout;
  title: string;
  body: string;
  notes: string;
  transition: Transition;
}

interface Deck {
  slides: Slide[];
  theme: keyof typeof THEMES;
  seq: number;
  presented: boolean;
}

const KEY = 'powerpoint';

const THEMES = {
  office: { label: 'Office (цагаан)', bg: 'bg-white', title: 'text-slate-900', body: 'text-slate-700', accent: 'bg-slate-300' },
  navy: { label: 'Хөх', bg: 'bg-[#142D4E]', title: 'text-white', body: 'text-blue-100', accent: 'bg-[#D4AF37]' },
  green: { label: 'Ногоон', bg: 'bg-emerald-50', title: 'text-emerald-900', body: 'text-emerald-800', accent: 'bg-emerald-500' },
  sunset: { label: 'Улбар', bg: 'bg-gradient-to-br from-orange-100 to-rose-100', title: 'text-rose-900', body: 'text-rose-800', accent: 'bg-rose-400' }
} as const;

const LAYOUT_LABEL: Record<Layout, string> = { title: 'Гарчгийн слайд', content: 'Гарчиг ба агуулга', section: 'Хэсгийн толгой', blank: 'Хоосон' };
const TRANSITION_LABEL: Record<Transition, string> = { none: 'Шилжилтгүй', fade: 'Бүдгэрэх (Fade)', push: 'Түлхэх (Push)' };

const INITIAL: Deck = {
  seq: 3,
  theme: 'office',
  presented: false,
  slides: [
    { id: 's1', layout: 'title', title: 'Гарчиг нэмэхийн тулд дарна уу', body: 'Дэд гарчиг', notes: '', transition: 'none' },
    { id: 's2', layout: 'content', title: 'Агуулга', body: '', notes: '', transition: 'none' }
  ]
};

const PLACEHOLDER_TITLE = 'Гарчиг нэмэхийн тулд дарна уу';

function SlideView({ slide, theme, big }: { slide: Slide; theme: Deck['theme']; big?: boolean }) {
  const t = THEMES[theme];
  const lines = slide.body.split('\n').filter((l) => l.trim());
  return (
    <div className={cx('relative flex aspect-video w-full flex-col overflow-hidden rounded-lg border border-slate-200', t.bg, big ? 'p-[5%]' : 'p-[6%]')}>
      {slide.layout === 'title' && (
        <div className="m-auto text-center">
          <p className={cx('font-bold', t.title, big ? 'text-[4.5vmin]' : 'text-[clamp(0.5rem,2.4vw,1.75rem)]')}>{slide.title}</p>
          <div className={cx('mx-auto my-[2%] h-1 w-1/4 rounded', t.accent)} />
          <p className={cx(t.body, big ? 'text-[2.6vmin]' : 'text-[clamp(0.4rem,1.3vw,1rem)]')}>{slide.body}</p>
        </div>
      )}
      {slide.layout === 'section' && (
        <div className="my-auto">
          <div className={cx('mb-[2%] h-1 w-1/6 rounded', t.accent)} />
          <p className={cx('font-bold', t.title, big ? 'text-[4vmin]' : 'text-[clamp(0.5rem,2.2vw,1.6rem)]')}>{slide.title}</p>
        </div>
      )}
      {slide.layout === 'content' && (
        <>
          <p className={cx('font-bold', t.title, big ? 'text-[3.6vmin]' : 'text-[clamp(0.45rem,1.9vw,1.4rem)]')}>{slide.title}</p>
          <ul className={cx('mt-[3%] list-disc space-y-[1%] pl-[5%]', t.body, big ? 'text-[2.6vmin]' : 'text-[clamp(0.35rem,1.2vw,0.95rem)]')}>
            {lines.map((l, i) => (
              <li key={i}>{l.replace(/^[-•]\s*/, '')}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function PowerPointLabPage() {
  const [deck, setDeck] = useState<Deck>(() => loadLab(KEY, INITIAL));
  const [cur, setCur] = useState(0);
  const [show, setShow] = useState<number | null>(null);
  const showRef = useRef<HTMLDivElement>(null);

  useEffect(() => saveLab(KEY, deck), [deck]);
  useEffect(() => {
    if (show !== null) showRef.current?.focus();
  }, [show]);

  const slide = deck.slides[Math.min(cur, deck.slides.length - 1)];
  const update = (patch: Partial<Slide>) => setDeck((d) => ({ ...d, slides: d.slides.map((s) => (s.id === slide.id ? { ...s, ...patch } : s)) }));

  const add = (layout: Layout) => {
    setDeck((d) => {
      const s: Slide = { id: `s${d.seq}`, layout, title: layout === 'blank' ? '' : 'Шинэ слайд', body: '', notes: '', transition: 'none' };
      const slides = [...d.slides];
      slides.splice(cur + 1, 0, s);
      return { ...d, seq: d.seq + 1, slides };
    });
    setCur((c) => c + 1);
  };

  const duplicate = () => {
    setDeck((d) => {
      const slides = [...d.slides];
      slides.splice(cur + 1, 0, { ...slide, id: `s${d.seq}` });
      return { ...d, seq: d.seq + 1, slides };
    });
    setCur((c) => c + 1);
  };

  const remove = () => {
    if (deck.slides.length <= 1) return;
    setDeck((d) => ({ ...d, slides: d.slides.filter((s) => s.id !== slide.id) }));
    setCur((c) => Math.max(0, c - 1));
  };

  const move = (dir: -1 | 1) => {
    const to = cur + dir;
    if (to < 0 || to >= deck.slides.length) return;
    setDeck((d) => {
      const slides = [...d.slides];
      [slides[cur], slides[to]] = [slides[to], slides[cur]];
      return { ...d, slides };
    });
    setCur(to);
  };

  const startShow = (from: number) => {
    setShow(from);
    setDeck((d) => ({ ...d, presented: true }));
  };

  const first = deck.slides[0];
  const last = deck.slides[deck.slides.length - 1];
  const tasks: LabTask[] = [
    { id: 'title', text: 'Эхний слайдад илтгэлийн гарчиг ба дэд гарчиг бич', hint: 'Жишээ: «Цахим аюулгүй байдал»', done: first?.layout === 'title' && first.title.trim() !== '' && first.title !== PLACEHOLDER_TITLE && first.body.trim() !== '' && first.body !== 'Дэд гарчиг' },
    { id: 'bullets', text: '«Гарчиг ба агуулга» слайдад 3-аас доошгүй мөр (bullet) бич', done: deck.slides.some((s) => s.layout === 'content' && s.body.split('\n').filter((l) => l.trim()).length >= 3) },
    { id: 'count', text: 'Нийт 4-өөс доошгүй слайдтай болго', done: deck.slides.length >= 4 },
    { id: 'end', text: 'Сүүлийн слайдын гарчгийг «Дүгнэлт» болго', hint: 'Слайдыг дээш/доош зөөж болно', done: deck.slides.length > 1 && /дүгнэлт/i.test(last?.title ?? '') },
    { id: 'notes', text: 'Аль нэг слайдад илтгэгчийн тэмдэглэл (Notes) бич', done: deck.slides.some((s) => s.notes.trim().length > 0) },
    { id: 'theme', text: 'Загвар (Theme)-ыг өөрчил', done: deck.theme !== 'office' },
    { id: 'transition', text: 'Аль нэг слайдад шилжилт (Transition) тохируул', done: deck.slides.some((s) => s.transition !== 'none') },
    { id: 'show', text: 'Үзүүлэн (Slide Show) горимыг эхлүүл', hint: 'Бодит PowerPoint-д F5', done: deck.presented }
  ];

  const showSlide = show !== null ? deck.slides[show] : null;

  return (
    <LabShell
      title="PowerPoint симулятор"
      subtitle="Слайд нэмэх, байршил, загвар, шилжилт, тэмдэглэл, үзүүлэн"
      chapter={{ slug: 'powerpoint', label: 'Microsoft PowerPoint' }}
      tasks={tasks}
      onReset={() => {
        setDeck(INITIAL);
        setCur(0);
      }}
    >
      <Card className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Слайдын үйлдэл">
          <Select aria-label="Шинэ слайдын байршил" value="" onChange={(e) => e.target.value && add(e.target.value as Layout)} className="w-auto">
            <option value="">+ Шинэ слайд…</option>
            {(Object.keys(LAYOUT_LABEL) as Layout[]).map((l) => (
              <option key={l} value={l}>
                {LAYOUT_LABEL[l]}
              </option>
            ))}
          </Select>
          <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={duplicate}>
            Хувилах
          </Button>
          <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={remove} disabled={deck.slides.length <= 1}>
            Устгах
          </Button>
          <Button size="sm" variant="ghost" icon={<ArrowUp className="h-4 w-4" />} onClick={() => move(-1)} disabled={cur === 0} aria-label="Слайдыг дээш зөөх" />
          <Button size="sm" variant="ghost" icon={<ArrowDown className="h-4 w-4" />} onClick={() => move(1)} disabled={cur >= deck.slides.length - 1} aria-label="Слайдыг доош зөөх" />
          <Select aria-label="Загвар" value={deck.theme} onChange={(e) => setDeck((d) => ({ ...d, theme: e.target.value as Deck['theme'] }))} className="w-auto">
            {(Object.keys(THEMES) as Deck['theme'][]).map((k) => (
              <option key={k} value={k}>
                Загвар: {THEMES[k].label}
              </option>
            ))}
          </Select>
          <div className="ml-auto flex gap-1">
            <Button size="sm" variant="outline" onClick={() => startShow(cur)}>
              Энэ слайдаас
            </Button>
            <Button size="sm" icon={<Play className="h-4 w-4" />} onClick={() => startShow(0)}>
              Эхнээс үзүүлэх
            </Button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[9rem_1fr]">
          <ol className="flex gap-2 overflow-x-auto pb-1 md:max-h-[32rem] md:flex-col md:overflow-y-auto" aria-label="Слайдын жагсаалт">
            {deck.slides.map((s, i) => (
              <li key={s.id} className="w-28 shrink-0 md:w-auto">
                <button type="button" onClick={() => setCur(i)} aria-current={i === cur} aria-label={`Слайд ${i + 1}: ${s.title || LAYOUT_LABEL[s.layout]}`} className={cx('flex w-full gap-1 rounded-lg p-1 text-left', i === cur ? 'bg-secondary-100 ring-2 ring-secondary' : 'hover:bg-slate-100')}>
                  <span className="text-xs text-ink-muted">{i + 1}</span>
                  <span className="pointer-events-none min-w-0 flex-1">
                    <SlideView slide={s} theme={deck.theme} />
                  </span>
                </button>
              </li>
            ))}
            <li className="w-28 shrink-0 md:w-auto">
              <button type="button" onClick={() => add('content')} className="flex aspect-video w-full items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-ink-muted hover:border-secondary hover:text-secondary" aria-label="Шинэ слайд нэмэх">
                <Plus className="h-5 w-5" />
              </button>
            </li>
          </ol>

          <div className="min-w-0 space-y-3">
            <SlideView slide={slide} theme={deck.theme} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Select label="Байршил (Layout)" value={slide.layout} onChange={(e) => update({ layout: e.target.value as Layout })}>
                {(Object.keys(LAYOUT_LABEL) as Layout[]).map((l) => (
                  <option key={l} value={l}>
                    {LAYOUT_LABEL[l]}
                  </option>
                ))}
              </Select>
              <Select label="Шилжилт (Transition)" value={slide.transition} onChange={(e) => update({ transition: e.target.value as Transition })}>
                {(Object.keys(TRANSITION_LABEL) as Transition[]).map((t) => (
                  <option key={t} value={t}>
                    {TRANSITION_LABEL[t]}
                  </option>
                ))}
              </Select>
            </div>
            {slide.layout !== 'blank' && <Input label="Гарчиг" value={slide.title} onChange={(e) => update({ title: e.target.value })} />}
            {(slide.layout === 'title' || slide.layout === 'content') && (
              <Textarea
                label={slide.layout === 'title' ? 'Дэд гарчиг' : 'Агуулга (мөр бүр нэг bullet)'}
                rows={slide.layout === 'title' ? 2 : 5}
                value={slide.body}
                onChange={(e) => update({ body: e.target.value })}
              />
            )}
            <Textarea label="Илтгэгчийн тэмдэглэл (Notes) — үзэгчдэд харагдахгүй" rows={2} value={slide.notes} onChange={(e) => update({ notes: e.target.value })} />
          </div>
        </div>
      </Card>

      {showSlide && show !== null && (
        <div
          ref={showRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={`Үзүүлэн, слайд ${show + 1}/${deck.slides.length}`}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShow(null);
            if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
              e.preventDefault();
              setShow((s) => (s !== null && s < deck.slides.length - 1 ? s + 1 : null));
            }
            if (e.key === 'ArrowLeft' || e.key === 'PageUp') setShow((s) => (s !== null && s > 0 ? s - 1 : s));
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black p-4 outline-none"
        >
          <div key={show} className={cx('w-full max-w-[min(100%,calc((100vh-6rem)*16/9))]', showSlide.transition === 'fade' && 'animate-[fadein_.5s_ease]', showSlide.transition === 'push' && 'animate-[pushin_.45s_ease]')}>
            <SlideView slide={showSlide} theme={deck.theme} big />
          </div>
          <div className="mt-3 flex items-center gap-3 text-sm text-white/80">
            <button type="button" aria-label="Өмнөх слайд" onClick={() => setShow((s) => (s !== null && s > 0 ? s - 1 : s))} className="rounded-full p-2 hover:bg-white/10">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span>
              {show + 1} / {deck.slides.length}
            </span>
            <button type="button" aria-label="Дараагийн слайд" onClick={() => setShow((s) => (s !== null && s < deck.slides.length - 1 ? s + 1 : null))} className="rounded-full p-2 hover:bg-white/10">
              <ChevronRight className="h-5 w-5" />
            </button>
            <button type="button" aria-label="Үзүүлэнгээс гарах (Esc)" onClick={() => setShow(null)} className="rounded-full p-2 hover:bg-white/10">
              <X className="h-5 w-5" />
            </button>
          </div>
          {showSlide.notes && <p className="mt-2 max-w-2xl text-center text-xs text-white/50">Тэмдэглэл (илтгэгчийн дэлгэцэнд): {showSlide.notes}</p>}
        </div>
      )}
    </LabShell>
  );
}
