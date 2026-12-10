import { z } from 'zod';
import { CATEGORIES, CONTENT_STATUSES, DIFFICULTIES, PROVENANCES, QUESTION_TYPES, VERIFICATION_STATUSES } from '../../models/common.js';
import { EXAM_TYPES } from '../../models/Exam.js';

const oid = z.string().regex(/^[a-f0-9]{24}$/i, 'ID буруу');
const optStr = z.string().trim().max(20000).optional();
const url = z.string().trim().url('URL буруу').or(z.literal(''));

export const citationInput = z.object({
  sourceId: oid.optional(),
  title: z.string().trim().min(2, 'Эх сурвалжийн нэр заавал'),
  author: optStr,
  publisher: optStr,
  publicationYear: z.coerce.number().int().min(1000).max(3000).optional(),
  pageNumber: optStr,
  url: url.optional(),
  sourceType: optStr,
  supports: optStr
});

export const sourceRefInput = z.object({
  title: z.string().trim().min(2, 'Эх сурвалж заавал'),
  url: url.optional(),
  lawId: oid.optional(),
  lawVersionId: oid.optional(),
  articleId: oid.optional(),
  articleNumber: optStr,
  clauseNumber: optStr,
  eventId: oid.optional(),
  topicId: oid.optional(),
  sourceId: oid.optional(),
  author: optStr,
  publisher: optStr,
  publicationYear: z.coerce.number().int().optional(),
  pageNumber: optStr,
  note: optStr
});

// --- Хууль (мета өгөгдөл; албан бичвэрийг зөвхөн хувилбараар өөрчилнө)
export const lawCreateSchema = z.object({
  title: z.string().trim().min(3).max(300),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{3,80}$/, 'slug зөвхөн латин жижиг үсэг, тоо, зураас'),
  officialName: z.string().trim().min(3).max(500),
  shortName: z.string().trim().max(120).optional(),
  category: z.enum(['constitution', 'civil_service', 'intelligence', 'operative', 'secrets', 'ethics', 'other']).default('other'),
  description: z.string().max(5000).optional(),
  sourceUrl: z.string().trim().url(),
  sourceLawId: z.string().trim().max(40).optional(),
  order: z.coerce.number().int().min(0).max(1000).optional(),
  keyConcepts: z.array(z.string().trim().min(1)).max(50).optional(),
  requestedLabel: z.string().max(300).optional(),
  labelMismatchNote: z.string().max(2000).optional()
});
export const lawUpdateSchema = lawCreateSchema.omit({ slug: true }).partial();

export const articleUpdateSchema = z
  .object({
    simplifiedExplanation: z.string().max(10000),
    simplifiedStatus: z.enum(['none', 'draft', 'pending_review', 'verified', 'published']),
    keywords: z.array(z.string().trim().min(1).max(100)).max(40)
  })
  .partial()
  .strict();

// --- Түүх
const sectionInput = z.object({ key: z.string().optional(), heading: z.string().trim().min(1), body: z.string().max(100000).default(''), citations: z.array(citationInput).default([]) });
export const topicCreateSchema = z.object({
  title: z.string().trim().min(2).max(300),
  slug: z.string().trim().regex(/^[a-z0-9-]{3,120}$/),
  category: z.enum(['history', 'intelligence_history']).default('history'),
  program: z.enum(['core', 'additional']).default('core'),
  period: z.string().max(200).default(''),
  startYear: z.coerce.number().int().optional(),
  endYear: z.coerce.number().int().optional(),
  summary: z.string().max(5000).default(''),
  sections: z.array(sectionInput).default([]),
  keywords: z.array(z.string()).default([]),
  sources: z.array(citationInput).min(1, 'Дор хаяж нэг эх сурвалж'),
  verificationStatus: z.enum(['unverified', 'pending_review', 'verified', 'needs_review', 'rejected']).default('pending_review'),
  status: z.enum(CONTENT_STATUSES).default('draft'),
  order: z.coerce.number().int().default(0)
});
export const topicUpdateSchema = topicCreateSchema.partial();

export const eventCreateSchema = z.object({
  topicId: oid,
  title: z.string().trim().min(2).max(300),
  slug: z.string().trim().regex(/^[a-z0-9-]{3,120}$/),
  category: z.enum(['history', 'intelligence_history']).default('history'),
  program: z.enum(['core', 'additional']).default('core'),
  year: z.coerce.number().int().min(1000).max(2100),
  eventDate: z.coerce.date().optional(),
  dateLabel: z.string().trim().min(2).max(200),
  datePrecision: z.enum(['day', 'month', 'year']).default('year'),
  calendarNote: z.string().max(1000).optional(),
  location: z.string().max(300).default(''),
  summary: z.string().trim().min(5).max(5000),
  content: z.string().max(200000).default(''),
  causes: z.array(z.string()).default([]),
  outcomes: z.array(z.string()).default([]),
  significance: z.string().max(5000).default(''),
  people: z.array(z.object({ name: z.string().trim().min(1), role: z.string().optional() })).default([]),
  images: z.array(z.object({ url: z.string().url(), caption: z.string().optional(), credit: z.string().min(1, 'Зохиогч/эх заавал'), license: z.string().min(1, 'Лиценз заавал') })).default([]),
  keywords: z.array(z.string()).default([]),
  memorizeDates: z.array(z.object({ label: z.string(), date: z.string() })).default([]),
  sources: z.array(citationInput).min(1, 'Дор хаяж нэг эх сурвалж'),
  verificationStatus: z.enum(['unverified', 'pending_review', 'verified', 'needs_review', 'rejected']).default('pending_review'),
  status: z.enum(CONTENT_STATUSES).default('draft'),
  order: z.coerce.number().int().default(0)
});
export const eventUpdateSchema = eventCreateSchema.partial();

// --- Асуулт, карт
const questionBase = z.object({
  category: z.enum(CATEGORIES),
  topicType: z.enum(['law', 'history_topic', 'it_chapter']),
  topicId: oid,
  provenance: z.enum(PROVENANCES).optional(),
  skill: z.string().regex(/^[a-z_]{2,30}$/).optional(),
  questionType: z.enum(QUESTION_TYPES),
  questionText: z.string().trim().min(5).max(3000),
  options: z.array(z.object({ id: z.string().min(1).max(20), text: z.string().trim().min(1).max(2000), meta: z.string().optional() })).max(12).default([]),
  pairs: z.array(z.object({ id: z.string().min(1).max(20), left: z.string().trim().min(1), right: z.string().trim().min(1) })).max(10).default([]),
  correctAnswer: z.union([z.string(), z.boolean(), z.array(z.string()), z.record(z.string())]),
  acceptedAnswers: z.array(z.string()).default([]),
  blankContext: z.object({ before: z.string().default(''), after: z.string().default('') }).optional(),
  hint: z.string().max(1000).optional(),
  explanation: z.string().trim().min(3, 'Тайлбар заавал').max(5000),
  difficulty: z.enum(DIFFICULTIES).default('medium'),
  sourceReference: sourceRefInput,
  lawVersionId: oid.optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('pending_review'),
  verificationNote: z.string().max(2000).optional(),
  status: z.enum(CONTENT_STATUSES).default('draft'),
  tags: z.array(z.string()).default([])
});

function checkAnswerShape(q: Partial<z.infer<typeof questionBase>>, ctx: z.RefinementCtx) {
  if (!q.questionType || q.correctAnswer === undefined) return;
  const ids = new Set((q.options ?? []).map((o) => o.id));
  const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['correctAnswer'], message });
  switch (q.questionType) {
    case 'single_choice':
      if (typeof q.correctAnswer !== 'string' || !ids.has(q.correctAnswer)) fail('Зөв хариулт нь сонголтын id байх');
      break;
    case 'multiple_choice':
      if (!Array.isArray(q.correctAnswer) || !q.correctAnswer.length || q.correctAnswer.some((c) => !ids.has(c))) fail('Зөв хариултууд сонголтын id байх');
      break;
    case 'true_false':
      if (typeof q.correctAnswer !== 'boolean') fail('Үнэн/худал (boolean)');
      break;
    case 'ordering':
      if (!Array.isArray(q.correctAnswer) || q.correctAnswer.length !== ids.size || q.correctAnswer.some((c) => !ids.has(c))) fail('Бүх элементийн зөв дараалал');
      break;
    case 'matching': {
      const pairIds = new Set((q.pairs ?? []).map((p) => p.id));
      const ca = q.correctAnswer as Record<string, string>;
      if (typeof ca !== 'object' || Array.isArray(ca) || Object.keys(ca).length !== pairIds.size || Object.entries(ca).some(([k, v]) => !pairIds.has(k) || !pairIds.has(v))) fail('Хос бүрийн зөв холбоос');
      break;
    }
    default:
      if (typeof q.correctAnswer !== 'string' || !q.correctAnswer.trim()) fail('Зөв хариулт хоосон');
  }
}

export const questionCreateSchema = questionBase.superRefine(checkAnswerShape);
export const questionUpdateSchema = questionBase.partial().superRefine(checkAnswerShape);

export const flashcardCreateSchema = z.object({
  category: z.enum(CATEGORIES),
  topicType: z.enum(['law', 'history_topic', 'it_chapter']),
  topicId: oid,
  front: z.string().trim().min(2).max(1000),
  back: z.string().trim().min(1).max(5000),
  explanation: z.string().max(5000).default(''),
  difficulty: z.enum(DIFFICULTIES).default('medium'),
  sourceReference: sourceRefInput,
  lawVersionId: oid.optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('pending_review'),
  status: z.enum(CONTENT_STATUSES).default('draft')
});
export const flashcardUpdateSchema = flashcardCreateSchema.partial();

// --- Шалгалтын загвар
const templateObject = z.object({
    title: z.string().trim().min(2).max(200),
    slug: z.string().trim().regex(/^[a-z0-9-]{2,80}$/),
    description: z.string().max(3000).default(''),
    examType: z.enum(EXAM_TYPES).default('mixed'),
    categories: z.array(z.enum(CATEGORIES)).default([]),
    structure: z.enum(['current', 'historical', 'custom']).default('custom'),
    sourceNote: z.string().max(3000).default(''),
    topicIds: z.array(oid).default([]),
    questionCount: z.coerce.number().int().min(1).max(200),
    duration: z.coerce.number().int().min(0).max(300).default(0),
    passingScore: z.coerce.number().min(0).max(100).default(80),
    difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).default('mixed'),
    questionTypes: z.array(z.enum(QUESTION_TYPES)).default([]),
    questionDistribution: z
      .array(
        z.object({
          label: z.string().min(1),
          category: z.enum(CATEGORIES).optional(),
          topicIds: z.array(oid).default([]),
          count: z.coerce.number().int().min(1)
        })
      )
      .default([]),
    defaultMode: z.enum(['practice', 'exam']).default('exam'),
    isOfficialStandard: z.boolean().default(false),
    isActive: z.boolean().default(true),
    order: z.coerce.number().int().default(0)
});

export function distributionError(t: { questionCount?: number; questionDistribution?: { count: number }[] }): string | null {
  const dist = t.questionDistribution ?? [];
  const sum = dist.reduce((s, d) => s + d.count, 0);
  return dist.length && sum !== t.questionCount ? `Хуваарилалтын нийлбэр (${sum}) асуултын тоотой (${t.questionCount}) тэнцүү байх ёстой` : null;
}
export const templateCreateSchema = templateObject.superRefine((t, ctx) => {
  const err = distributionError(t);
  if (err) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['questionDistribution'], message: err });
});
export const templateUpdateSchema = templateObject.partial();

// --- Эх сурвалж, нэр томьёо, мэдэгдэл
export const sourceCreateSchema = z.object({
  title: z.string().trim().min(2).max(500),
  author: z.string().max(300).default(''),
  publisher: z.string().max(300).default(''),
  publicationYear: z.coerce.number().int().min(1000).max(3000).optional(),
  pageNumber: z.string().max(100).default(''),
  url: url.default(''),
  sourceType: z.enum(['official_law', 'government', 'book', 'archive', 'academic', 'international', 'encyclopedia', 'other']).default('other'),
  accessedAt: z.coerce.date().optional(),
  verificationStatus: z.enum(['unverified', 'pending_review', 'verified', 'rejected']).default('unverified'),
  notes: z.string().max(5000).default('')
});
export const sourceUpdateSchema = sourceCreateSchema.partial();

export const glossaryCreateSchema = z.object({
  term: z.string().trim().min(1).max(300),
  definition: z.string().trim().min(3).max(5000),
  category: z.enum(CATEGORIES).default('law'),
  lawId: oid.optional(),
  articleNumber: z.string().optional(),
  clauseNumber: z.string().optional(),
  sourceTitle: z.string().trim().min(2, 'Эх сурвалж заавал'),
  sourceUrl: url.optional(),
  status: z.enum(CONTENT_STATUSES).default('draft'),
  verificationStatus: z.enum(['unverified', 'auto_derived', 'pending_review', 'verified', 'rejected']).default('pending_review')
});
export const glossaryUpdateSchema = glossaryCreateSchema.partial();

export const notificationCreateSchema = z.object({
  audience: z.enum(['all', 'admins', 'user']),
  userId: oid.optional(),
  type: z.enum(['law_update', 'content', 'system', 'reminder']).default('system'),
  title: z.string().trim().min(2).max(200),
  message: z.string().trim().min(2).max(2000),
  link: z
    .string()
    .regex(/^\/[^\s]*$/, 'Дотоод холбоос (/...)')
    .or(z.literal(''))
    .default('')
});
export const notificationUpdateSchema = notificationCreateSchema.partial();

export const userAdminUpdateSchema = z.object({ role: z.enum(['student', 'admin']).optional(), isActive: z.boolean().optional() }).strict();

export const generateSchema = z.object({ target: z.enum(['all', 'history', 'law']).default('all'), lawId: oid.optional() });
export const importCommitSchema = z.object({ commit: z.preprocess((v) => v === true || v === 'true' || v === '1', z.boolean()).default(false) });
