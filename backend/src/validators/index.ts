import { z } from 'zod';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'ID буруу байна');
export const zObjectId = objectId;

const csv = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : v), z.array(item));

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Нэр хамгийн багадаа 2 тэмдэгт').max(120),
  email: z.string().trim().toLowerCase().email('Имэйл хаяг буруу байна').max(200),
  password: z
    .string()
    .min(8, 'Нууц үг хамгийн багадаа 8 тэмдэгт')
    .max(128)
    .regex(/[A-Za-zА-Яа-яӨөҮүЁё]/, 'Нууц үгэнд үсэг орсон байх ёстой')
    .regex(/\d/, 'Нууц үгэнд тоо орсон байх ёстой')
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Имэйл хаяг буруу байна'),
  password: z.string().min(1, 'Нууц үгээ оруулна уу').max(128)
});

export const profileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    avatar: z.string().url().max(500).or(z.literal('')),
    dailyGoal: z.object({ minutes: z.number().int().min(5).max(480), cards: z.number().int().min(0).max(500) }).partial(),
    preferences: z
      .object({
        readerTheme: z.enum(['light', 'dark', 'sepia']),
        fontSize: z.number().int().min(16).max(26),
        lineHeight: z.number().min(1.2).max(2.4),
        sound: z.boolean(),
        animations: z.boolean(),
        ttsRate: z.number().min(0.5).max(2)
      })
      .partial()
  })
  .partial();

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: registerSchema.shape.password
});

const CATEGORY = z.enum(['law', 'history', 'intelligence_history', 'it']);
const SKILL = z.string().regex(/^[a-z_]{2,30}$/);

export const examStartSchema = z.object({
  templateId: objectId.optional(),
  title: z.string().max(200).optional(),
  examType: z.enum(['law', 'history', 'intelligence_history', 'it', 'mixed', 'benchmark', 'daily', 'mistakes', 'adaptive']).optional(),
  categories: z.array(CATEGORY).max(4).optional(),
  skills: z.array(SKILL).max(20).optional(),
  topicIds: z.array(objectId).max(50).optional(),
  questionCount: z.number().int().min(1).max(200).default(20),
  duration: z.number().int().min(0).max(300).default(0),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).optional(),
  questionTypes: z
    .array(z.enum(['single_choice', 'multiple_choice', 'true_false', 'fill_blank', 'ordering', 'matching', 'short_answer']))
    .max(7)
    .optional(),
  mode: z.enum(['practice', 'exam']).default('exam'),
  passingScore: z.number().min(0).max(100).optional()
});

export const availabilitySchema = z.object({
  examType: z.string().optional(),
  categories: csv(CATEGORY).optional(),
  skills: csv(SKILL).optional(),
  topicIds: csv(objectId).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).optional(),
  questionTypes: csv(z.string()).optional()
});

const answerValue = z.union([z.string().max(2000), z.boolean(), z.array(z.string().max(100)).max(50), z.record(z.string().max(100)), z.null()]);
export const answerSchema = z.object({ value: answerValue });

export const gameStartSchema = z.object({
  gameType: z.enum(['matching', 'timeline', 'fill_blank', 'quiz']),
  category: z.enum(['law', 'history', 'intelligence_history', 'it', 'mixed']).default('mixed'),
  skills: z.array(SKILL).max(20).optional(),
  topicId: objectId.optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  count: z.number().int().min(1).max(30).optional(),
  mode: z.enum(['choices', 'typing']).default('choices')
});

export const gameAnswerSchema = z.object({
  key: z.string().max(200),
  value: answerValue,
  hintUsed: z.boolean().optional()
});

export const gameFinishSchema = z.object({ durationSec: z.number().int().min(0).max(36000).optional() });

export const gameSyncSchema = z.object({
  clientId: z.string().min(8).max(64),
  gameType: z.enum(['matching', 'timeline', 'fill_blank', 'quiz']),
  category: z.enum(['law', 'history', 'intelligence_history', 'it', 'mixed']).default('mixed'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  durationSec: z.number().int().min(0).max(36000).default(0),
  playedAt: z.coerce.date().optional(),
  answers: z
    .array(z.object({ key: z.string().max(200), value: answerValue, hintUsed: z.boolean().optional() }))
    .min(1)
    .max(100)
});

export const reviewSchema = z.object({ rating: z.enum(['again', 'hard', 'good', 'easy']) });
export const reviewSyncSchema = z.object({
  reviews: z
    .array(z.object({ flashcardId: objectId, rating: z.enum(['again', 'hard', 'good', 'easy']), reviewedAt: z.coerce.date() }))
    .max(500)
});
export const personalCardSchema = z.object({
  articleId: objectId,
  clauseId: objectId.optional(),
  front: z.string().trim().min(2).max(500).optional()
});

export const readingProgressSchema = z.object({
  contentType: z.enum(['law', 'history', 'it']),
  contentId: objectId,
  lastPosition: z.object({ articleId: z.string().max(40).optional(), scrollRatio: z.number().min(0).max(1).optional(), label: z.string().max(200).optional() }).optional(),
  completedItem: z.string().max(40).optional(),
  totalItems: z.number().int().min(0).max(10000).optional()
});

export const bookmarkSchema = z.object({
  contentType: z.enum(['law', 'article', 'history_topic', 'history_event', 'glossary', 'it_chapter']),
  contentId: objectId,
  articleId: objectId.nullable().optional(),
  title: z.string().max(300).default(''),
  subtitle: z.string().max(300).default(''),
  link: z.string().max(300).regex(/^\//, 'Дотоод холбоос байх ёстой').default('/')
});

export const noteSchema = z.object({
  contentType: z.enum(['law', 'history_topic', 'history_event', 'it_chapter']).default('law'),
  contentId: objectId,
  articleId: objectId.nullable().optional(),
  title: z.string().max(300).default(''),
  link: z.string().max(300).regex(/^\//).default('/'),
  selectedText: z.string().max(5000).default(''),
  noteText: z.string().max(10000).default(''),
  highlightColor: z.enum(['none', 'yellow', 'green', 'blue', 'pink']).default('none'),
  clientId: z.string().min(8).max(64).optional()
});
export const noteUpdateSchema = noteSchema.pick({ noteText: true, highlightColor: true, title: true }).partial();
export const notesSyncSchema = z.object({
  upserts: z.array(noteSchema.extend({ clientId: z.string().min(8).max(64), updatedAt: z.coerce.date() })).max(500).default([]),
  deletes: z.array(z.string().min(8).max(64)).max(500).default([])
});

export const activitySchema = z.object({
  studySeconds: z.number().int().min(0).max(1800).default(0),
  articlesRead: z.number().int().min(0).max(50).default(0)
});

export const studyPlanSchema = z.object({ days: z.union([z.literal(7), z.literal(14), z.literal(30)]) });
export const studyTaskSchema = z.object({ day: z.number().int().min(1).max(30), key: z.string().max(80), done: z.boolean() });

export const searchSchema = z.object({
  q: z.string().trim().min(1).max(200),
  type: z.enum(['all', 'law', 'article', 'history', 'glossary', 'question']).default('all'),
  lawId: objectId.optional(),
  category: CATEGORY.optional(),
  year: z.coerce.number().int().min(1000).max(3000).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});
