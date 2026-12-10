import { parse as parseCsv } from 'csv-parse/sync';
import { z } from 'zod';
import { HistoryTopic, ItChapter, Law, Question, Flashcard } from '../models/index.js';
import { CATEGORIES, PROVENANCES } from '../models/common.js';
import { normalizeText } from '../utils/text.js';
import { parseLegalinfoHtml, type ParsedLaw } from './legalinfoParser.js';
import crypto from 'node:crypto';

// =====================================================================
// Хууль: HTML (legalinfo.mn-ээс хадгалсан хуудас), TXT, JSON
// =====================================================================
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ARTICLE_LINE = /^(\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]*\s*(?:дугаар|дүгээр)\s+зүйл|(?:[А-ЯӨҮЁа-яөүё]+\s+)?[А-ЯӨҮЁа-яөүё]+(?:дугаар|дүгээр)\s+зүйл)/iu;
const HEADING_LINE = /^((?:[А-ЯӨҮЁ]+\s+){0,2}[А-ЯӨҮЁ]+(?:ДУГААР|ДҮГЭЭР)\s+БҮЛЭГ|\d+\s*(?:ДУГААР|ДҮГЭЭР)\s+БҮЛЭГ|[IVXLC]+\s+ХЭСЭГ)/u;

/**
 * Энгийн текстийг legalinfo.mn-ийн бүтэцтэй адил HTML болгон хувиргаж ижил задлагчаар уншина.
 * Мөр бүр нэг заалт байх ёстой; эхний мөрүүд нь хуулийн толгой (огноо, газар, нэр).
 */
export function plainTextToLegalHtml(text: string): string {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  let prevHeading = false;
  const divs = lines.map((line, i) => {
    let pp = 0;
    if (HEADING_LINE.test(line)) pp = 2;
    else if (prevHeading && !ARTICLE_LINE.test(line) && !/^\d/.test(line)) pp = 2;
    else if (ARTICLE_LINE.test(line)) pp = 1;
    prevHeading = pp === 2 && HEADING_LINE.test(line);
    return `<div class="responsive_mobile" id="t${i}" data-pp="${pp}" data-parentid="">${escapeHtml(line)}</div>`;
  });
  return `<div class="maincontenter">${divs.join('\n')}</div>`;
}

const jsonLawSchema = z.object({
  officialName: z.string().min(3),
  actType: z.string().default('МОНГОЛ УЛСЫН ХУУЛЬ'),
  enactedDateLabel: z.string().default(''),
  place: z.string().default(''),
  preamble: z.array(z.string()).default([]),
  closing: z.array(z.string()).default([]),
  articles: z
    .array(
      z.object({
        articleNumber: z.union([z.string(), z.number()]).transform(String),
        articleTitle: z.string().default(''),
        chapterNumber: z.union([z.string(), z.number()]).transform(String).default(''),
        chapterTitle: z.string().default(''),
        clauses: z.array(z.object({ number: z.union([z.string(), z.number()]).transform(String).default(''), text: z.string().min(1) })).min(1)
      })
    )
    .min(1)
});

/** JSON бүтцийг мөр болгон задлагчаар дамжуулна — нэг ижил хэвшүүлэлт, hash гарна. */
function jsonToLines(data: z.infer<typeof jsonLawSchema>): string {
  const out: string[] = [data.actType];
  if (data.enactedDateLabel) out.push(data.enactedDateLabel);
  if (data.place) out.push(data.place);
  out.push(data.officialName, ...data.preamble);
  let lastChapter = '';
  for (const a of data.articles) {
    const chKey = `${a.chapterNumber}|${a.chapterTitle}`;
    if (a.chapterNumber && chKey !== lastChapter) {
      out.push(`${a.chapterNumber} ДҮГЭЭР БҮЛЭГ`);
      if (a.chapterTitle) out.push(a.chapterTitle);
      lastChapter = chKey;
    }
    out.push(`${a.articleNumber} дүгээр зүйл.${a.articleTitle}`);
    for (const c of a.clauses) out.push(c.number ? `${c.number}${c.number.endsWith('/') ? '' : '.'}${c.text}` : c.text);
  }
  out.push(...data.closing);
  return out.join('\n');
}

export function parseLawUpload(buffer: Buffer, filename: string): ParsedLaw {
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  const lower = filename.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm') || /class="maincontenter"/.test(text)) return parseLegalinfoHtml(text);
  if (lower.endsWith('.json')) {
    const data = jsonLawSchema.parse(JSON.parse(text));
    const parsed = parseLegalinfoHtml(plainTextToLegalHtml(jsonToLines(data)));
    return { ...parsed, officialName: data.officialName };
  }
  return parseLegalinfoHtml(plainTextToLegalHtml(text));
}

// =====================================================================
// Асуулт / карт бөөнөөр
// =====================================================================
const TYPES = ['single_choice', 'multiple_choice', 'true_false', 'fill_blank', 'ordering', 'matching', 'short_answer'] as const;

export const importQuestionSchema = z
  .object({
    category: z.enum(CATEGORIES),
    topicSlug: z.string().min(1),
    provenance: z.enum(PROVENANCES).optional(),
    skill: z
      .string()
      .regex(/^[a-z_]{2,30}$/)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    questionType: z.enum(TYPES),
    questionText: z.string().trim().min(5).max(3000),
    options: z.array(z.string().trim().min(1)).max(12).default([]),
    pairs: z.array(z.object({ left: z.string().min(1), right: z.string().min(1) })).max(10).default([]),
    correctAnswer: z.union([z.string(), z.boolean(), z.array(z.string()), z.number()]),
    acceptedAnswers: z.array(z.string()).default([]),
    blankBefore: z.string().default(''),
    blankAfter: z.string().default(''),
    hint: z.string().default(''),
    explanation: z.string().trim().min(3, 'Тайлбар заавал'),
    difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
    sourceTitle: z.string().trim().min(2, 'Эх сурвалж заавал'),
    sourceUrl: z.string().url().optional().or(z.literal('')),
    articleNumber: z.string().optional(),
    clauseNumber: z.string().optional(),
    author: z.string().optional(),
    publicationYear: z.coerce.number().int().optional(),
    pageNumber: z.string().optional(),
    tags: z.array(z.string()).default([])
  })
  .superRefine((q, ctx) => {
    const letters = q.options.map((_, i) => String.fromCharCode(97 + i));
    const need = (cond: boolean, msg: string) => !cond && ctx.addIssue({ code: z.ZodIssueCode.custom, message: msg });
    switch (q.questionType) {
      case 'single_choice':
        need(q.options.length >= 2, 'Дор хаяж 2 сонголт');
        need(typeof q.correctAnswer === 'string' && (letters.includes(q.correctAnswer) || q.options.includes(q.correctAnswer)), 'Зөв хариулт сонголтын үсэг (a,b,…) эсвэл текст байх');
        break;
      case 'multiple_choice':
        need(q.options.length >= 2, 'Дор хаяж 2 сонголт');
        need(Array.isArray(q.correctAnswer) && q.correctAnswer.length >= 1, 'Зөв хариултуудыг жагсаалтаар');
        break;
      case 'true_false':
        need(typeof q.correctAnswer === 'boolean' || ['true', 'false', 'үнэн', 'худал'].includes(String(q.correctAnswer).toLowerCase()), 'Үнэн/худал');
        break;
      case 'ordering':
        need(q.options.length >= 3, 'Дор хаяж 3 элемент (зөв дарааллаар)');
        break;
      case 'matching':
        need(q.pairs.length >= 3, 'Дор хаяж 3 хос');
        break;
      default:
        need(String(q.correctAnswer).trim().length > 0, 'Зөв хариулт хоосон');
    }
  });

export type ImportQuestion = z.infer<typeof importQuestionSchema>;

const split = (v: unknown) =>
  typeof v === 'string'
    ? v
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
    : Array.isArray(v)
      ? v
      : [];

/** CSV мөрийг импортын объект болгоно (олон утгыг "|"-аар тусгаарлана). */
function csvRowToQuestion(row: Record<string, string>) {
  const type = row.questionType?.trim();
  let correct: unknown = row.correctAnswer?.trim() ?? '';
  if (type === 'multiple_choice' || type === 'ordering') correct = split(row.correctAnswer);
  if (type === 'true_false') correct = ['true', 'үнэн'].includes(String(correct).toLowerCase());
  return {
    ...row,
    options: split(row.options),
    pairs: split(row.pairs).map((p) => {
      const [left, right] = String(p).split('=>').map((s) => s.trim());
      return { left, right };
    }),
    correctAnswer: correct,
    acceptedAnswers: split(row.acceptedAnswers),
    tags: split(row.tags),
    sourceUrl: row.sourceUrl || ''
  };
}

export function readRows(buffer: Buffer, filename: string): unknown[] {
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  if (filename.toLowerCase().endsWith('.csv')) {
    const rows = parseCsv(text, { columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
    return rows.map(csvRowToQuestion);
  }
  const data = JSON.parse(text);
  return Array.isArray(data) ? data : Array.isArray(data.items) ? data.items : [];
}

async function resolveTopic(category: string, slug: string) {
  if (category === 'law') {
    const law = await Law.findOne({ slug }).select('_id title shortName currentVersionId sourceUrl officialName').lean();
    return law ? { id: law._id, label: law.shortName || law.title, type: 'law' as const, versionId: law.currentVersionId, url: law.sourceUrl } : null;
  }
  if (category === 'it') {
    const ch = await ItChapter.findOne({ slug }).select('_id title').lean();
    return ch ? { id: ch._id, label: ch.title, type: 'it_chapter' as const } : null;
  }
  const t = await HistoryTopic.findOne({ slug }).select('_id title').lean();
  return t ? { id: t._id, label: t.title, type: 'history_topic' as const } : null;
}

export interface PreviewRow {
  row: number;
  ok: boolean;
  errors: string[];
  duplicate?: 'in_file' | 'in_db';
  data?: Record<string, unknown>;
}

const dedupeOf = (topicId: string, text: string) => `import:${crypto.createHash('sha1').update(`${topicId}|${normalizeText(text)}`).digest('hex')}`;

export async function previewQuestions(rows: unknown[]) {
  const out: PreviewRow[] = [];
  const seen = new Set<string>();
  for (const [i, raw] of rows.entries()) {
    const r = importQuestionSchema.safeParse(raw);
    if (!r.success) {
      out.push({ row: i + 1, ok: false, errors: r.error.issues.map((x) => `${x.path.join('.') || 'мөр'}: ${x.message}`) });
      continue;
    }
    const q = r.data;
    const topic = await resolveTopic(q.category, q.topicSlug);
    if (!topic) {
      out.push({ row: i + 1, ok: false, errors: [`topicSlug "${q.topicSlug}" олдсонгүй`] });
      continue;
    }
    const options = q.options.map((text, idx) => ({ id: String.fromCharCode(97 + idx), text }));
    let correctAnswer: unknown = q.correctAnswer;
    if (q.questionType === 'single_choice') correctAnswer = options.find((o) => o.id === q.correctAnswer || o.text === q.correctAnswer)?.id;
    if (q.questionType === 'multiple_choice') correctAnswer = (q.correctAnswer as string[]).map((c) => options.find((o) => o.id === c || o.text === c)?.id).filter(Boolean);
    if (q.questionType === 'true_false') correctAnswer = q.correctAnswer === true || ['true', 'үнэн'].includes(String(q.correctAnswer).toLowerCase());
    if (q.questionType === 'ordering') correctAnswer = options.map((o) => o.id);
    const pairs = q.pairs.map((p, idx) => ({ id: `p${idx}`, left: p.left, right: p.right }));
    if (q.questionType === 'matching') correctAnswer = Object.fromEntries(pairs.map((p) => [p.id, p.id]));
    const dedupeKey = dedupeOf(String(topic.id), q.questionText);
    let duplicate: PreviewRow['duplicate'];
    if (seen.has(dedupeKey)) duplicate = 'in_file';
    else if (await Question.exists({ dedupeKey })) duplicate = 'in_db';
    seen.add(dedupeKey);
    out.push({
      row: i + 1,
      ok: !duplicate,
      errors: duplicate ? [duplicate === 'in_file' ? 'Файл дотор давхардсан' : 'Өгөгдлийн санд аль хэдийн байна'] : [],
      duplicate,
      data: {
        category: q.category,
        topicType: topic.type,
        topicId: topic.id,
        topicLabel: topic.label,
        provenance: q.provenance ?? (q.category === 'it' ? 'original_practice' : undefined),
        skill: q.skill,
        questionType: q.questionType,
        questionText: q.questionText,
        options,
        pairs,
        correctAnswer,
        acceptedAnswers: q.acceptedAnswers,
        blankContext: q.blankBefore || q.blankAfter ? { before: q.blankBefore, after: q.blankAfter } : undefined,
        hint: q.hint || undefined,
        explanation: q.explanation,
        difficulty: q.difficulty,
        sourceReference: {
          title: q.sourceTitle,
          url: q.sourceUrl || topic.url,
          lawId: topic.type === 'law' ? topic.id : undefined,
          lawVersionId: topic.type === 'law' ? topic.versionId : undefined,
          topicId: topic.type === 'history_topic' ? topic.id : undefined,
          articleNumber: q.articleNumber,
          clauseNumber: q.clauseNumber,
          author: q.author,
          publicationYear: q.publicationYear,
          pageNumber: q.pageNumber
        },
        lawVersionId: topic.type === 'law' ? topic.versionId : undefined,
        tags: q.tags,
        dedupeKey,
        generator: 'import',
        status: 'pending_review',
        verificationStatus: 'pending_review'
      }
    });
  }
  return { rows: out, total: rows.length, valid: out.filter((r) => r.ok).length, invalid: out.filter((r) => !r.ok && !r.duplicate).length, duplicates: out.filter((r) => r.duplicate).length };
}

export const importFlashcardSchema = z.object({
  category: z.enum(CATEGORIES),
  topicSlug: z.string().min(1),
  front: z.string().trim().min(2).max(1000),
  back: z.string().trim().min(1).max(4000),
  explanation: z.string().default(''),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  sourceTitle: z.string().trim().min(2, 'Эх сурвалж заавал'),
  sourceUrl: z.string().url().optional().or(z.literal('')),
  articleNumber: z.string().optional(),
  pageNumber: z.string().optional()
});

export async function previewFlashcards(rows: unknown[]) {
  const out: PreviewRow[] = [];
  const seen = new Set<string>();
  for (const [i, raw] of rows.entries()) {
    const r = importFlashcardSchema.safeParse(raw);
    if (!r.success) {
      out.push({ row: i + 1, ok: false, errors: r.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`) });
      continue;
    }
    const c = r.data;
    const topic = await resolveTopic(c.category, c.topicSlug);
    if (!topic) {
      out.push({ row: i + 1, ok: false, errors: [`topicSlug "${c.topicSlug}" олдсонгүй`] });
      continue;
    }
    const dedupeKey = dedupeOf(String(topic.id), c.front);
    let duplicate: PreviewRow['duplicate'];
    if (seen.has(dedupeKey)) duplicate = 'in_file';
    else if (await Flashcard.exists({ dedupeKey })) duplicate = 'in_db';
    seen.add(dedupeKey);
    out.push({
      row: i + 1,
      ok: !duplicate,
      errors: duplicate ? ['Давхардсан'] : [],
      duplicate,
      data: {
        category: c.category,
        topicType: topic.type,
        topicId: topic.id,
        topicLabel: topic.label,
        front: c.front,
        back: c.back,
        explanation: c.explanation,
        difficulty: c.difficulty,
        sourceReference: { title: c.sourceTitle, url: c.sourceUrl || topic.url, articleNumber: c.articleNumber, pageNumber: c.pageNumber, lawId: topic.type === 'law' ? topic.id : undefined },
        lawVersionId: topic.type === 'law' ? topic.versionId : undefined,
        dedupeKey,
        generator: 'import',
        status: 'pending_review',
        verificationStatus: 'pending_review'
      }
    });
  }
  return { rows: out, total: rows.length, valid: out.filter((r) => r.ok).length, invalid: out.filter((r) => !r.ok && !r.duplicate).length, duplicates: out.filter((r) => r.duplicate).length };
}
