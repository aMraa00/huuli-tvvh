/**
 * Албан ёсны хуулийн эх болон эх сурвалжтай түүхэн үйл явдлаас асуулт, карт механикаар үүсгэнэ.
 * Агуулга зохиохгүй: асуулт бүрийн зөв хариулт нь эх бичвэрээс шууд авсан утга байна.
 * Төөрөгдүүлэгч (буруу) сонголтууд нь мөн ижил эх сурвалжийн өөр хэсгээс авсан утга
 * эсвэл (тоон дасгалд) өөрчилсөн тоо бөгөөд үүнийг "сонголт" гэж л харуулна.
 */
import { Types } from 'mongoose';
import { Flashcard, HistoryEvent, HistoryTopic, Law, LawArticle, LawVersion, Question } from '../models/index.js';
import { articleLabel, chapterLabel, dat, gen } from '../utils/mn.js';
import { normalizeText } from '../utils/text.js';

type Difficulty = 'easy' | 'medium' | 'hard';

export interface GenQuestion {
  dedupeKey: string;
  generator: string;
  category: 'law' | 'history' | 'intelligence_history';
  topicType: 'law' | 'history_topic';
  topicId: Types.ObjectId;
  topicLabel: string;
  questionType: 'single_choice' | 'true_false' | 'fill_blank' | 'ordering' | 'matching';
  questionText: string;
  options?: { id: string; text: string; meta?: string }[];
  pairs?: { id: string; left: string; right: string }[];
  correctAnswer: unknown;
  acceptedAnswers?: string[];
  blankContext?: { before: string; after: string };
  hint?: string;
  explanation: string;
  difficulty: Difficulty;
  sourceReference: Record<string, unknown>;
  lawVersionId?: Types.ObjectId;
  tags?: string[];
}

export interface GenFlashcard {
  dedupeKey: string;
  generator: string;
  category: 'law' | 'history' | 'intelligence_history';
  topicType: 'law' | 'history_topic';
  topicId: Types.ObjectId;
  topicLabel: string;
  front: string;
  back: string;
  explanation?: string;
  difficulty: Difficulty;
  sourceReference: Record<string, unknown>;
  lawVersionId?: Types.ObjectId;
}

// ---------- тогтвортой санамсаргүй тоо ----------
export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seededShuffle<T>(arr: T[], seed: string): T[] {
  const r = rng(seed);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Зөв хариулт + давтагдахгүй төөрөгдүүлэгчээс сонголт үүсгэнэ. */
function makeChoices(correct: string, pool: string[], seed: string, n = 4) {
  const norm = normalizeText(correct);
  const seen = new Set([norm]);
  const distractors: string[] = [];
  for (const p of seededShuffle(pool, `${seed}:pool`)) {
    const k = normalizeText(p);
    if (!p || seen.has(k)) continue;
    seen.add(k);
    distractors.push(p);
    if (distractors.length >= n - 1) break;
  }
  if (distractors.length < Math.min(2, n - 1)) return null;
  const all = seededShuffle([correct, ...distractors], `${seed}:order`);
  const options = all.map((text, i) => ({ id: String.fromCharCode(97 + i), text }));
  const correctId = options.find((o) => o.text === correct)!.id;
  return { options, correctId };
}
function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i + size <= arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
const isUsableClause = (t: string) =>
  t.length >= 40 && t.length <= 260 && !/:\s*$/u.test(t) && !/хүчингүй болсонд тооц|^\/|хасагдсан/u.test(t);

// =====================================================================
// Хууль
// =====================================================================
interface LawCtx {
  law: { _id: Types.ObjectId; title: string; shortName?: string | null; officialName?: string | null; slug: string; sourceUrl: string };
  versionId: Types.ObjectId;
  articles: {
    _id: Types.ObjectId;
    articleNumber: string;
    articleTitle: string;
    chapterNumber: string;
    chapterTitle: string;
    clauses: { number: string; text: string; kind: string }[];
    terms: { term: string; definition: string; clauseNumber: string }[];
  }[];
}

const NUM_UNIT_RE =
  /(^|[^\d.\/])(\d{1,4})(\s+)(нас|насны|насанд|жил|жилийн|жилээр|жилд|сар|сарын|сараар|хоног|хоногийн|хоногт|хоногоор|өдөр|өдрийн|өдөрт|өдрөөр|цаг|цагийн|цагт|гишүүн|гишүүнтэй|гишүүний|хувь|хувиар|хувийг|хувиас|удаа|хүн|хүнээс)(?=[\s,.;:)]|$)/gu;

export function buildLawContent(ctx: LawCtx, allLawNames: { id: string; name: string }[], otherLawTitles: Set<string>) {
  const { law, versionId, articles } = ctx;
  const lawName = law.title;
  const qs: GenQuestion[] = [];
  const fcs: GenFlashcard[] = [];
  const base = {
    category: 'law' as const,
    topicType: 'law' as const,
    topicId: law._id,
    topicLabel: law.shortName || law.title,
    lawVersionId: versionId
  };
  const ref = (a?: LawCtx['articles'][number], clauseNumber?: string) => ({
    title: law.officialName || law.title,
    url: law.sourceUrl,
    lawId: law._id,
    lawVersionId: versionId,
    articleId: a?._id,
    articleNumber: a?.articleNumber,
    clauseNumber
  });
  const key = (gen: string, ...parts: string[]) => `law:${law.slug}:${gen}:${parts.join(':')}`;

  const titled = articles.filter((a) => a.articleTitle && a.articleTitle.length <= 160);
  const titleCount = new Map<string, number>();
  for (const a of titled) titleCount.set(normalizeText(a.articleTitle), (titleCount.get(normalizeText(a.articleTitle)) ?? 0) + 1);
  const uniqueTitled = titled.filter((a) => titleCount.get(normalizeText(a.articleTitle)) === 1);
  const numberPool = articles.map((a) => articleLabel(a.articleNumber));
  const titlePool = uniqueTitled.map((a) => a.articleTitle);

  for (const a of uniqueTitled) {
    const label = articleLabel(a.articleNumber);
    // L1: гарчиг → дугаар
    const c1 = makeChoices(label, numberPool, key('title-number', a.articleNumber));
    if (c1)
      qs.push({
        ...base,
        dedupeKey: key('title-number', a.articleNumber),
        generator: 'auto:law:title-number',
        questionType: 'single_choice',
        questionText: `${lawName}: «${a.articleTitle}» гэсэн гарчигтай зүйл хэддүгээр зүйл вэ?`,
        options: c1.options,
        correctAnswer: c1.correctId,
        explanation: `${gen(lawName)} ${label} нь «${a.articleTitle}» гэсэн гарчигтай.`,
        difficulty: 'hard',
        sourceReference: ref(a)
      });
    // L2: дугаар → гарчиг
    const c2 = makeChoices(a.articleTitle, titlePool, key('number-title', a.articleNumber));
    if (c2)
      qs.push({
        ...base,
        dedupeKey: key('number-title', a.articleNumber),
        generator: 'auto:law:number-title',
        questionType: 'single_choice',
        questionText: `${gen(lawName)} ${label}ийн гарчиг аль нь вэ?`,
        options: c2.options,
        correctAnswer: c2.correctId,
        explanation: `${label}: «${a.articleTitle}».`,
        difficulty: 'medium',
        sourceReference: ref(a)
      });
    // L8: үнэн/худал
    const others = uniqueTitled.filter((o) => o.articleNumber !== a.articleNumber);
    if (others.length) {
      const r = rng(key('tf', a.articleNumber));
      const truthful = r() < 0.5;
      const shown = truthful ? a.articleTitle : others[Math.floor(r() * others.length)].articleTitle;
      qs.push({
        ...base,
        dedupeKey: key('tf', a.articleNumber),
        generator: 'auto:law:true-false',
        questionType: 'true_false',
        questionText: `${gen(lawName)} ${label} нь «${shown}» гэсэн гарчигтай.`,
        correctAnswer: truthful,
        explanation: `${label}ийн гарчиг: «${a.articleTitle}».`,
        difficulty: 'easy',
        sourceReference: ref(a)
      });
    }
    // L11: аль хуульд
    if (!otherLawTitles.has(normalizeText(a.articleTitle)) && allLawNames.length >= 3) {
      const c = makeChoices(lawName, allLawNames.map((l) => l.name), key('which-law', a.articleNumber));
      if (c)
        qs.push({
          ...base,
          dedupeKey: key('which-law', a.articleNumber),
          generator: 'auto:law:which-law',
          questionType: 'single_choice',
          questionText: `«${a.articleTitle}» гэсэн гарчигтай зүйл аль хуульд байдаг вэ?`,
          options: c.options,
          correctAnswer: c.correctId,
          explanation: `Энэ нь ${gen(lawName)} ${label} юм.`,
          difficulty: 'easy',
          sourceReference: ref(a)
        });
    }
    // F1: карт — дугаар → гарчиг
    fcs.push({
      ...base,
      dedupeKey: key('fc-number-title', a.articleNumber),
      generator: 'auto:law:fc-number-title',
      front: `${lawName}\n${label} — ямар гарчигтай вэ?`,
      back: a.articleTitle,
      explanation: a.chapterTitle ? `${a.chapterNumber ? chapterLabel(a.chapterNumber) + ' — ' : ''}${a.chapterTitle}` : '',
      difficulty: 'medium',
      sourceReference: ref(a)
    });
  }

  // L3: зүйл → бүлэг
  const chapters = [...new Map(articles.filter((a) => a.chapterTitle).map((a) => [a.chapterTitle, a.chapterNumber])).entries()];
  if (chapters.length >= 3) {
    const chapterNames = chapters.map(([t, n]) => (n ? `${chapterLabel(n)}. ${t}` : t));
    for (const a of articles) {
      if (!a.chapterTitle) continue;
      const correct = a.chapterNumber ? `${chapterLabel(a.chapterNumber)}. ${a.chapterTitle}` : a.chapterTitle;
      const c = makeChoices(correct, chapterNames, key('chapter', a.articleNumber));
      if (!c) continue;
      const label = articleLabel(a.articleNumber);
      qs.push({
        ...base,
        dedupeKey: key('chapter', a.articleNumber),
        generator: 'auto:law:article-chapter',
        questionType: 'single_choice',
        questionText: `${gen(lawName)} ${label}${a.articleTitle ? ` («${a.articleTitle}»)` : ''} аль бүлэгт багтдаг вэ?`,
        options: c.options,
        correctAnswer: c.correctId,
        explanation: `Хариулт: ${correct}.`,
        difficulty: 'easy',
        sourceReference: ref(a)
      });
    }
    // L10: бүлгийн дараалал
    const chapterItems = chapters.map(([t, n], i) => ({ id: `c${i}`, text: n ? `${chapterLabel(n)}. ${t}` : t, plain: t }));
    for (const [w, diff] of [
      [4, 'easy'],
      [6, 'medium']
    ] as const) {
      if (chapterItems.length < w) continue;
      for (let start = 0; start + w <= chapterItems.length; start += w) {
        const slice = chapterItems.slice(start, start + w);
        qs.push({
          ...base,
          dedupeKey: key('chapter-order', String(w), String(start)),
          generator: 'auto:law:chapter-order',
          questionType: 'ordering',
          questionText: `${gen(lawName)} дараах бүлгүүдийг хуульд байгаа дарааллаар нь байрлуулна уу.`,
          options: slice.map((s) => ({ id: s.id, text: s.plain })),
          correctAnswer: slice.map((s) => s.id),
          explanation: slice.map((s) => s.text).join(' → '),
          difficulty: diff,
          sourceReference: ref()
        });
      }
    }
  }

  // L4: заалт → зүйл; L7: тоон нөхөх; F3: заалтын карт
  const clauseCount = new Map<string, number>();
  for (const a of articles) for (const c of a.clauses) clauseCount.set(normalizeText(c.text), (clauseCount.get(normalizeText(c.text)) ?? 0) + 1);
  const numberedByUnit = new Map<string, Set<string>>();
  const numericCandidates: { a: LawCtx['articles'][number]; c: LawCtx['articles'][number]['clauses'][number]; num: string; unit: string; idx: number; len: number }[] = [];
  for (const a of articles) {
    for (const c of a.clauses) {
      if (c.kind === 'amendment_note') continue;
      const matches = [...c.text.matchAll(NUM_UNIT_RE)];
      for (const m of matches) {
        const set = numberedByUnit.get(m[4]) ?? new Set<string>();
        set.add(m[2]);
        numberedByUnit.set(m[4], set);
      }
      if (matches.length === 1 && c.text.length <= 400) {
        const m = matches[0];
        numericCandidates.push({ a, c, num: m[2], unit: m[4], idx: (m.index ?? 0) + m[1].length, len: m[2].length });
      }
    }
  }
  for (const a of articles) {
    const label = articleLabel(a.articleNumber);
    let used = 0;
    for (const c of a.clauses) {
      if (used >= 2) break;
      if (c.kind === 'amendment_note' || !isUsableClause(c.text) || clauseCount.get(normalizeText(c.text)) !== 1) continue;
      const ch = makeChoices(label, numberPool, key('clause-article', a.articleNumber, c.number || String(used)));
      if (!ch) continue;
      used++;
      qs.push({
        ...base,
        dedupeKey: key('clause-article', a.articleNumber, c.number || String(used)),
        generator: 'auto:law:clause-article',
        questionType: 'single_choice',
        questionText: `Дараах заалт ${gen(lawName)} хэддүгээр зүйлд байдаг вэ?\n\n«${c.text}»`,
        options: ch.options,
        correctAnswer: ch.correctId,
        explanation: `Энэ нь ${label}${c.number ? `ийн ${c.number} дахь заалт` : ''}${a.articleTitle ? ` («${a.articleTitle}»)` : ''}.`,
        difficulty: 'hard',
        sourceReference: ref(a, c.number)
      });
    }
    // F3: зүйлийн эхний заалт
    const first = a.clauses.find((c) => c.kind !== 'amendment_note' && c.text.length >= 20 && c.text.length <= 320);
    if (first) {
      fcs.push({
        ...base,
        dedupeKey: key('fc-clause', a.articleNumber, first.number || '0'),
        generator: 'auto:law:fc-clause',
        front: `${lawName}\n${label}${first.number ? `, ${first.number} заалт` : ''}${a.articleTitle ? `\n«${a.articleTitle}»` : ''}`,
        back: `${first.number ? `${first.number}${first.number.endsWith('/') ? '' : '.'} ` : ''}${first.text}`,
        difficulty: 'hard',
        sourceReference: ref(a, first.number)
      });
    }
  }
  for (const cand of numericCandidates) {
    const { a, c, num, unit } = cand;
    const before = c.text.slice(0, cand.idx);
    const after = c.text.slice(cand.idx + cand.len);
    const n = Number(num);
    const pool = [...(numberedByUnit.get(unit) ?? [])].filter((x) => x !== num);
    for (const d of [n + 1, n - 1, n * 2, n + 5, n - 5, n + 10]) if (d > 0 && d !== n) pool.push(String(d));
    const ch = makeChoices(num, pool, key('num-blank', a.articleNumber, c.number || '0'));
    const label = articleLabel(a.articleNumber);
    qs.push({
      ...base,
      dedupeKey: key('num-blank', a.articleNumber, c.number || '0'),
      generator: 'auto:law:numeric-blank',
      questionType: 'fill_blank',
      questionText: `${gen(lawName)} ${label}${c.number ? `, ${c.number}` : ''}: хоосон зайг нөхнө үү.`,
      blankContext: { before, after },
      options: ch?.options,
      correctAnswer: num,
      acceptedAnswers: [num],
      hint: `Тоо (${unit})`,
      explanation: `Албан эх: «${c.text}»`,
      difficulty: 'hard',
      sourceReference: ref(a, c.number)
    });
  }

  // Нэр томьёо: L5, L6, F2, matching
  const terms = articles.flatMap((a) => a.terms.map((t) => ({ ...t, a }))).filter((t) => t.term && t.definition && t.definition.length <= 320);
  const termSeen = new Set<string>();
  const uniqTerms = terms.filter((t) => {
    const k = normalizeText(t.term);
    if (termSeen.has(k)) return false;
    termSeen.add(k);
    return true;
  });
  const defPool = uniqTerms.map((t) => t.definition);
  const termPool = uniqTerms.map((t) => t.term);
  for (const t of uniqTerms) {
    const label = articleLabel(t.a.articleNumber);
    const c = makeChoices(t.definition, defPool, key('term-def', t.term));
    if (c)
      qs.push({
        ...base,
        dedupeKey: key('term-def', normalizeText(t.term)),
        generator: 'auto:law:term-definition',
        questionType: 'single_choice',
        questionText: `${dat(lawName)} «${t.term}» гэж юуг хэлсэн бэ?`,
        options: c.options,
        correctAnswer: c.correctId,
        explanation: `${label}, ${t.clauseNumber}: «${t.term}» гэж ${t.definition}`,
        difficulty: 'medium',
        sourceReference: ref(t.a, t.clauseNumber)
      });
    const tc = makeChoices(t.term, termPool, key('term-blank', t.term));
    qs.push({
      ...base,
      dedupeKey: key('term-blank', normalizeText(t.term)),
      generator: 'auto:law:term-blank',
      questionType: 'fill_blank',
      questionText: `${gen(lawName)} ${label}, ${t.clauseNumber}: ямар нэр томьёог тодорхойлсон бэ?`,
      blankContext: { before: '«', after: `» гэж ${t.definition}` },
      options: tc?.options,
      correctAnswer: t.term,
      acceptedAnswers: [t.term],
      hint: `Эхний үсэг: «${t.term.charAt(0).toLocaleUpperCase('mn')}»`,
      explanation: `${t.clauseNumber}: «${t.term}» гэж ${t.definition}`,
      difficulty: 'medium',
      sourceReference: ref(t.a, t.clauseNumber)
    });
    fcs.push({
      ...base,
      dedupeKey: key('fc-term', normalizeText(t.term)),
      generator: 'auto:law:fc-term',
      front: `«${t.term}»\n(${lawName})`,
      back: t.definition,
      explanation: `${label}, ${t.clauseNumber}`,
      difficulty: 'medium',
      sourceReference: ref(t.a, t.clauseNumber)
    });
  }

  // L9: хослуулах — зүйлийн дугаар ↔ гарчиг, нэр томьёо ↔ тодорхойлолт
  for (const [i, group] of chunk(uniqueTitled, 5).entries()) {
    qs.push({
      ...base,
      dedupeKey: key('match-titles', String(i)),
      generator: 'auto:law:match-titles',
      questionType: 'matching',
      questionText: `${lawName}: зүйлийн дугаарыг гарчигтай нь хослуулна уу.`,
      pairs: group.map((a, j) => ({ id: `p${j}`, left: articleLabel(a.articleNumber), right: a.articleTitle })),
      correctAnswer: Object.fromEntries(group.map((_, j) => [`p${j}`, `p${j}`])),
      explanation: group.map((a) => `${articleLabel(a.articleNumber)} — ${a.articleTitle}`).join('; '),
      difficulty: 'medium',
      sourceReference: ref()
    });
  }
  const shortTerms = uniqTerms.filter((t) => t.definition.length <= 200);
  for (const [i, group] of chunk(shortTerms, 4).entries()) {
    qs.push({
      ...base,
      dedupeKey: key('match-terms', String(i)),
      generator: 'auto:law:match-terms',
      questionType: 'matching',
      questionText: `${lawName}: нэр томьёог тодорхойлолттой нь хослуулна уу.`,
      pairs: group.map((t, j) => ({ id: `p${j}`, left: t.term, right: t.definition })),
      correctAnswer: Object.fromEntries(group.map((_, j) => [`p${j}`, `p${j}`])),
      explanation: group.map((t) => `«${t.term}» — ${articleLabel(t.a.articleNumber)}, ${t.clauseNumber}`).join('; '),
      difficulty: 'hard',
      sourceReference: ref()
    });
  }
  // Бүлэг доторх зүйлсийн дараалал (гарчигтай зүйл)
  const byChapter = new Map<string, typeof uniqueTitled>();
  for (const a of uniqueTitled) {
    const k = a.chapterTitle || '_';
    byChapter.set(k, [...(byChapter.get(k) ?? []), a]);
  }
  for (const [chTitle, list] of byChapter) {
    if (list.length < 4) continue;
    const slice = list.slice(0, Math.min(list.length, 5));
    qs.push({
      ...base,
      dedupeKey: key('article-order', normalizeText(chTitle).slice(0, 40)),
      generator: 'auto:law:article-order',
      questionType: 'ordering',
      questionText: `${lawName}${chTitle !== '_' ? ` («${chTitle}» бүлэг)` : ''}: дараах зүйлсийг хуульд байгаа дарааллаар нь байрлуулна уу.`,
      options: slice.map((a, j) => ({ id: `a${j}`, text: a.articleTitle, meta: articleLabel(a.articleNumber) })),
      correctAnswer: slice.map((_, j) => `a${j}`),
      explanation: slice.map((a) => `${articleLabel(a.articleNumber)}. ${a.articleTitle}`).join(' → '),
      difficulty: slice.length >= 5 ? 'medium' : 'easy',
      sourceReference: ref()
    });
  }
  return { questions: qs, flashcards: fcs };
}

// =====================================================================
// Түүх
// =====================================================================
interface EventCtx {
  _id: Types.ObjectId;
  topicId: Types.ObjectId;
  slug: string;
  title: string;
  category: 'history' | 'intelligence_history';
  year: number;
  eventDate?: Date | null;
  dateLabel: string;
  datePrecision: string;
  location?: string | null;
  summary: string;
  outcomes?: string[];
  people: { name: string; role?: string | null }[];
  memorizeDates: { label?: string | null; date?: string | null }[];
  sources: Record<string, unknown>[];
}
interface TopicCtx {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  category: 'history' | 'intelligence_history';
  program: string;
}

export function buildHistoryContent(topics: TopicCtx[], events: EventCtx[]) {
  const qs: GenQuestion[] = [];
  const fcs: GenFlashcard[] = [];
  const topicById = new Map(topics.map((t) => [String(t._id), t]));
  const key = (gen: string, ...parts: string[]) => `hist:${gen}:${parts.join(':')}`;
  const ref = (e: EventCtx) => {
    const s = (e.sources[0] ?? {}) as Record<string, unknown>;
    return {
      title: (s.title as string) ?? e.title,
      url: s.url as string | undefined,
      author: s.author as string | undefined,
      publisher: s.publisher as string | undefined,
      publicationYear: s.publicationYear as number | undefined,
      pageNumber: s.pageNumber as string | undefined,
      sourceId: s.sourceId as Types.ObjectId | undefined,
      accessedAt: s.accessedAt as Date | undefined,
      eventId: e._id,
      topicId: e.topicId
    };
  };
  const baseOf = (e: EventCtx) => {
    const t = topicById.get(String(e.topicId));
    return { category: e.category, topicType: 'history_topic' as const, topicId: e.topicId, topicLabel: t?.title ?? '' };
  };
  const usable = events.filter((e) => e.sources.length > 0);
  const datePool = usable.map((e) => e.dateLabel);
  const locPool = [...new Set(usable.map((e) => e.location).filter((l): l is string => !!l))];
  const peoplePool = [...new Set(usable.flatMap((e) => e.people.map((p) => p.name)))];
  const yearPool = [...new Set(usable.map((e) => String(e.year)))];

  for (const e of usable) {
    const base = baseOf(e);
    const sameTitle = usable.filter((x) => normalizeText(x.title) === normalizeText(e.title)).length > 1;
    if (sameTitle) continue;
    // H1: хэзээ
    const c1 = makeChoices(
      e.dateLabel,
      datePool.filter((d) => !d.startsWith(String(e.year)) || e.datePrecision !== 'year'),
      key('date', e.slug)
    );
    if (c1)
      qs.push({
        ...base,
        dedupeKey: key('date', e.slug),
        generator: 'auto:history:date',
        questionType: 'single_choice',
        questionText: `«${e.title}» хэзээ болсон бэ?`,
        options: c1.options,
        correctAnswer: c1.correctId,
        explanation: `${e.dateLabel}. ${e.summary}`,
        difficulty: 'medium',
        sourceReference: ref(e)
      });
    // H2: он нөхөх
    const yc = makeChoices(String(e.year), [...yearPool, String(e.year - 1), String(e.year + 1), String(e.year + 2)], key('year', e.slug));
    qs.push({
      ...base,
      dedupeKey: key('year', e.slug),
      generator: 'auto:history:year-blank',
      questionType: 'fill_blank',
      questionText: 'Он нөхнө үү.',
      blankContext: { before: `«${e.title}» — `, after: ' он' },
      options: yc?.options,
      correctAnswer: String(e.year),
      acceptedAnswers: [String(e.year)],
      hint: `${Math.floor(e.year / 100) + 1}-р зуун`,
      explanation: `${e.dateLabel}. ${e.summary}`,
      difficulty: 'medium',
      sourceReference: ref(e)
    });
    // H3: хаана
    if (e.location && e.category === 'history') {
      const c = makeChoices(e.location, locPool, key('loc', e.slug));
      if (c)
        qs.push({
          ...base,
          dedupeKey: key('loc', e.slug),
          generator: 'auto:history:location',
          questionType: 'single_choice',
          questionText: `«${e.title}» хаана болсон бэ?`,
          options: c.options,
          correctAnswer: c.correctId,
          explanation: `${e.location}. ${e.summary}`,
          difficulty: 'easy',
          sourceReference: ref(e)
        });
    }
    // H4: үнэн/худал
    const others = usable.filter((x) => x.year !== e.year);
    if (others.length) {
      const r = rng(key('tf', e.slug));
      const truthful = r() < 0.5;
      const shown = truthful ? e.dateLabel : others[Math.floor(r() * others.length)].dateLabel;
      qs.push({
        ...base,
        dedupeKey: key('tf', e.slug),
        generator: 'auto:history:true-false',
        questionType: 'true_false',
        questionText: `«${e.title}» болсон огноо: ${shown}.`,
        correctAnswer: truthful,
        explanation: `Зөв огноо: ${e.dateLabel}.`,
        difficulty: 'easy',
        sourceReference: ref(e)
      });
    }
    // H5: хэн
    for (const [pi, p] of e.people.entries()) {
      if (!p.role) continue;
      const exclude = new Set(e.people.map((x) => normalizeText(x.name)));
      const c = makeChoices(p.name, peoplePool.filter((n) => !exclude.has(normalizeText(n))), key('person', e.slug, String(pi)));
      if (!c) continue;
      qs.push({
        ...base,
        dedupeKey: key('person', e.slug, String(pi)),
        generator: 'auto:history:person',
        questionType: 'single_choice',
        questionText: `«${e.title}» (${e.dateLabel}): «${p.role}» хэн бэ?`,
        options: c.options,
        correctAnswer: c.correctId,
        explanation: `${p.name} — ${p.role}.`,
        difficulty: 'medium',
        sourceReference: ref(e)
      });
      fcs.push({
        ...base,
        dedupeKey: key('fc-person', e.slug, String(pi)),
        generator: 'auto:history:fc-person',
        front: p.name,
        back: `${p.role}\n(${e.title}, ${e.dateLabel})`,
        difficulty: 'medium',
        sourceReference: ref(e)
      });
    }
    // H9: үр дүн — төөрөгдүүлэгчийг зөвхөн өөр сэдвийн үйл явдлаас авна (давхар зөв болохоос сэргийлнэ).
    const outcome = e.outcomes?.[0];
    if (outcome) {
      const pool = usable.filter((x) => String(x.topicId) !== String(e.topicId)).flatMap((x) => x.outcomes ?? []);
      const c = makeChoices(outcome, pool, key('outcome', e.slug));
      if (c)
        qs.push({
          ...base,
          dedupeKey: key('outcome', e.slug),
          generator: 'auto:history:outcome',
          questionType: 'single_choice',
          questionText: `«${e.title}» (${e.dateLabel})-ын үр дүн аль нь вэ?`,
          options: c.options,
          correctAnswer: c.correctId,
          explanation: `Үр дүн: ${(e.outcomes ?? []).join('; ')}.`,
          difficulty: 'hard',
          sourceReference: ref(e)
        });
    }
    // F: хэзээ, хаана
    fcs.push({
      ...base,
      dedupeKey: key('fc-when', e.slug),
      generator: 'auto:history:fc-when',
      front: `${e.title}\nХэзээ${e.location ? ', хаана' : ''} болсон бэ?`,
      back: `${e.dateLabel}${e.location ? `\n${e.location}` : ''}`,
      explanation: e.summary,
      difficulty: 'easy',
      sourceReference: ref(e)
    });
    fcs.push({
      ...base,
      dedupeKey: key('fc-summary', e.slug),
      generator: 'auto:history:fc-summary',
      front: `${e.title} (${e.dateLabel})\nТовч агуулга`,
      back: e.summary,
      difficulty: 'medium',
      sourceReference: ref(e)
    });
    // H6: цээжлэх огноо
    for (const [mi, m] of e.memorizeDates.entries()) {
      if (!m.label || !m.date) continue;
      if (normalizeText(m.label) === normalizeText(e.title)) continue;
      fcs.push({
        ...base,
        dedupeKey: key('fc-date', e.slug, String(mi)),
        generator: 'auto:history:fc-date',
        front: `${m.label}\nОгноо?`,
        back: m.date,
        explanation: e.title,
        difficulty: 'hard',
        sourceReference: ref(e)
      });
    }
  }

  // H7: дараалал — сэдэв бүрээр болон хөндлөн
  const dated = usable
    .filter((e) => e.eventDate)
    .sort((a, b) => new Date(a.eventDate!).getTime() - new Date(b.eventDate!).getTime());
  const distinctDates = (list: EventCtx[]) => {
    const seen = new Set<string>();
    return list.filter((e) => {
      const k = e.dateLabel;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  const orderingQ = (list: EventCtx[], k: string, label: string, difficulty: Difficulty, category: 'history' | 'intelligence_history', topicId: Types.ObjectId) => {
    qs.push({
      category,
      topicType: 'history_topic',
      topicId,
      topicLabel: label,
      dedupeKey: key('order', k),
      generator: 'auto:history:ordering',
      questionType: 'ordering',
      questionText: `Дараах үйл явдлуудыг цаг хугацааны дарааллаар байрлуулна уу (${label}).`,
      options: list.map((e, i) => ({ id: `e${i}`, text: e.title, meta: e.dateLabel })),
      correctAnswer: list.map((_, i) => `e${i}`),
      explanation: list.map((e) => `${e.dateLabel} — ${e.title}`).join(' → '),
      difficulty,
      sourceReference: { ...ref(list[0]), title: 'Түүхэн үйл явдлын он дараалал', note: 'Үйл явдал бүрийн эх сурвалжийг тус бүрийн хуудаснаас үзнэ үү.' }
    });
  };
  for (const t of topics) {
    const list = distinctDates(dated.filter((e) => String(e.topicId) === String(t._id)));
    if (list.length >= 4) orderingQ(list.slice(0, Math.min(list.length, 6)), `topic:${t.slug}`, t.title, list.length >= 6 ? 'medium' : 'easy', t.category, t._id);
    if (list.length >= 8) orderingQ(list.slice(0, 10), `topic-hard:${t.slug}`, t.title, 'hard', t.category, t._id);
  }
  const cross = (cat: 'history' | 'intelligence_history') => distinctDates(dated.filter((e) => e.category === cat));
  for (const cat of ['history', 'intelligence_history'] as const) {
    const list = cross(cat);
    const label = cat === 'history' ? 'Монголын түүх' : 'Тагнуулын байгууллагын түүх';
    for (const [size, diff] of [
      [4, 'easy'],
      [6, 'medium'],
      [8, 'hard']
    ] as const) {
      if (list.length < size) continue;
      const groups = Math.min(4, Math.floor(list.length / size));
      for (let g = 0; g < groups; g++) {
        // Тэнцүү алхмаар сонгож хугацааны хувьд тархсан багц үүсгэнэ.
        const picked: EventCtx[] = [];
        for (let i = 0; i < size; i++) picked.push(list[(g + i * Math.floor(list.length / size)) % list.length]);
        const uniq = distinctDates(picked).sort((a, b) => new Date(a.eventDate!).getTime() - new Date(b.eventDate!).getTime());
        if (uniq.length < size) continue;
        orderingQ(uniq, `cross:${cat}:${size}:${g}`, label, diff, cat, uniq[0].topicId);
      }
    }
  }
  // H8: хослуулах — үйл явдал ↔ огноо
  for (const t of topics) {
    const list = distinctDates(usable.filter((e) => String(e.topicId) === String(t._id)));
    for (const [i, group] of chunk(list, 4).entries()) {
      qs.push({
        category: t.category,
        topicType: 'history_topic',
        topicId: t._id,
        topicLabel: t.title,
        dedupeKey: key('match', t.slug, String(i)),
        generator: 'auto:history:match-dates',
        questionType: 'matching',
        questionText: `${t.title}: үйл явдлыг огноотой нь хослуулна уу.`,
        pairs: group.map((e, j) => ({ id: `p${j}`, left: e.title, right: e.dateLabel })),
        correctAnswer: Object.fromEntries(group.map((_, j) => [`p${j}`, `p${j}`])),
        explanation: group.map((e) => `${e.title} — ${e.dateLabel}`).join('; '),
        difficulty: 'medium',
        sourceReference: { ...ref(group[0]), title: t.title }
      });
    }
  }
  const allCross = distinctDates(usable.filter((e) => e.category === 'history'));
  for (const [i, group] of chunk(seededShuffle(allCross, 'cross-match'), 5).entries()) {
    qs.push({
      ...baseOf(group[0]),
      topicLabel: 'Монголын түүх',
      dedupeKey: key('match-cross', String(i)),
      generator: 'auto:history:match-dates',
      questionType: 'matching',
      questionText: 'Үйл явдлыг огноотой нь хослуулна уу.',
      pairs: group.map((e, j) => ({ id: `p${j}`, left: e.title, right: e.dateLabel })),
      correctAnswer: Object.fromEntries(group.map((_, j) => [`p${j}`, `p${j}`])),
      explanation: group.map((e) => `${e.title} — ${e.dateLabel}`).join('; '),
      difficulty: 'hard',
      sourceReference: { ...ref(group[0]), title: 'Монголын түүх', note: 'Олон үйл явдлын нэгтгэл' }
    });
  }
  return { questions: qs, flashcards: fcs };
}

// =====================================================================
// Өгөгдлийн санд бичих
// =====================================================================
export interface PersistReport {
  inserted: number;
  updated: number;
  skippedManual: number;
  archived: number;
}

export async function persist<T extends { dedupeKey: string }>(
  model: typeof Question | typeof Flashcard,
  items: T[],
  prefix: string
): Promise<PersistReport> {
  const keys = items.map((i) => i.dedupeKey);
  const existing = await (model as typeof Question)
    .find({ dedupeKey: { $regex: `^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` } })
    .select('dedupeKey generator status verificationStatus')
    .lean();
  const byKey = new Map(existing.map((e) => [e.dedupeKey as string, e]));
  const report: PersistReport = { inserted: 0, updated: 0, skippedManual: 0, archived: 0 };
  const ops: Record<string, unknown>[] = [];
  for (const item of items) {
    const prev = byKey.get(item.dedupeKey);
    // Админ гараар зассан, баталгаажуулсан, татгалзсан эсвэл архивласан бол дахин бичихгүй.
    if (prev && (!String(prev.generator ?? '').startsWith('auto') || ['rejected', 'verified'].includes(String(prev.verificationStatus)) || prev.status === 'archived')) {
      report.skippedManual++;
      continue;
    }
    if (prev) report.updated++;
    else report.inserted++;
    ops.push({
      updateOne: {
        filter: { dedupeKey: item.dedupeKey },
        update: { $set: { ...item, status: 'published', verificationStatus: 'auto_derived', isMock: false } },
        upsert: true
      }
    });
  }
  for (let i = 0; i < ops.length; i += 500) await (model as typeof Question).bulkWrite(ops.slice(i, i + 500) as never);
  const current = new Set(keys);
  const stale = existing.filter((e) => !current.has(e.dedupeKey as string) && String(e.generator ?? '').startsWith('auto') && e.status !== 'archived');
  if (stale.length) {
    await (model as typeof Question).updateMany(
      { dedupeKey: { $in: stale.map((s) => s.dedupeKey) } },
      { $set: { status: 'archived', verificationNote: 'Эх бичвэрт тохирох хэсэг байхгүй болсон тул архивласан' } }
    );
    report.archived = stale.length;
  }
  return report;
}

export async function generateForLaw(lawId: Types.ObjectId | string) {
  const law = await Law.findById(lawId).lean();
  if (!law || !law.currentVersionId) return null;
  const version = await LawVersion.findById(law.currentVersionId).lean();
  if (!version || version.verificationStatus !== 'verified') return null;
  const articles = await LawArticle.find({ versionId: version._id }).sort({ order: 1 }).lean();
  const laws = await Law.find({ status: 'published' }).select('title').lean();
  const otherArticles = await LawArticle.find({
    versionId: { $in: (await Law.find({ _id: { $ne: law._id }, currentVersionId: { $ne: null } }).select('currentVersionId').lean()).map((l) => l.currentVersionId) }
  })
    .select('articleTitle')
    .lean();
  const otherTitles = new Set(otherArticles.map((a) => normalizeText(a.articleTitle)).filter(Boolean));
  const allNames = laws.map((l) => ({ id: String(l._id), name: l.title }));
  if (!allNames.some((n) => n.id === String(law._id))) allNames.push({ id: String(law._id), name: law.title });
  const { questions, flashcards } = buildLawContent(
    {
      law: law as unknown as LawCtx['law'],
      versionId: version._id,
      // Хүчингүй болсон зүйл, заалтаас асуулт үүсгэхгүй.
      articles: articles
        .filter((a) => !a.repealed && !/хүчингүй болсонд тооц/u.test(a.chapterNote ?? ''))
        .map((a) => ({
        _id: a._id,
        articleNumber: a.articleNumber,
        articleTitle: a.articleTitle ?? '',
        chapterNumber: a.chapterNumber ?? '',
        chapterTitle: a.chapterTitle ?? '',
        clauses: (a.clauses ?? [])
          .filter((c) => !c.struck)
          .map((c) => ({ number: c.number ?? '', text: c.text, kind: c.kind ?? 'paragraph' })),
        terms: (a.terms ?? []).map((t) => ({ term: t.term ?? '', definition: t.definition ?? '', clauseNumber: t.clauseNumber ?? '' }))
      }))
    },
    allNames,
    otherTitles
  );
  const prefix = `law:${law.slug}:`;
  const q = await persist(Question, questions, prefix);
  const f = await persist(Flashcard, flashcards, prefix);
  return { law: law.title, questions: q, flashcards: f, byType: countBy(questions.map((x) => x.questionType)), generated: { questions: questions.length, flashcards: flashcards.length } };
}

export async function generateForHistory() {
  const topics = await HistoryTopic.find({ status: 'published' }).lean();
  const events = await HistoryEvent.find({ status: 'published', topicId: { $in: topics.map((t) => t._id) } }).lean();
  const { questions, flashcards } = buildHistoryContent(topics as unknown as TopicCtx[], events as unknown as EventCtx[]);
  const q = await persist(Question, questions, 'hist:');
  const f = await persist(Flashcard, flashcards, 'hist:');
  return { questions: q, flashcards: f, byType: countBy(questions.map((x) => x.questionType)), generated: { questions: questions.length, flashcards: flashcards.length } };
}

export async function generateAll() {
  const laws = await Law.find({ status: 'published' }).select('_id').lean();
  const lawReports = [];
  for (const l of laws) {
    const r = await generateForLaw(l._id);
    if (r) lawReports.push(r);
  }
  const history = await generateForHistory();
  return { laws: lawReports, history };
}

function countBy(xs: string[]) {
  const out: Record<string, number> = {};
  for (const x of xs) out[x] = (out[x] ?? 0) + 1;
  return out;
}
