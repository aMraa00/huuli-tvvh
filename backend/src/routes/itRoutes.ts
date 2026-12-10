import { Router, type Request, type Response } from 'express';
import { Flashcard, ItChapter, Law, Question, ReadingProgress } from '../models/index.js';
import { publicQuestionFilter } from '../services/questionService.js';
import { asyncHandler, notFound } from '../utils/http.js';
import { CHAPTERS } from '../it/chapters/index.js';
import { EXCEL_ERRORS, EXCEL_FUNCTIONS, EXCEL_LIMITS, FN_GROUP_LABEL, VERSION_LABEL } from '../it/excelFunctions.js';
import { EXT_CATEGORY_LABEL, FILE_EXTENSIONS } from '../it/fileExtensions.js';
import { CONFLICTING_SHORTCUTS, SHORTCUT_APPS, SHORTCUTS } from '../it/shortcuts.js';

const PUBLISHED = { status: 'published' };
const LIST_FIELDS = 'slug number title icon summary objectives targetQuestionCount versionNote';

async function questionCounts() {
  const rows = await Question.aggregate<{ _id: unknown; n: number }>([
    { $match: publicQuestionFilter({ category: 'it' }) },
    { $group: { _id: '$topicId', n: { $sum: 1 } } }
  ]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
}

async function listChapters(req: Request, res: Response) {
  const [chapters, counts] = await Promise.all([ItChapter.find(PUBLISHED).select(LIST_FIELDS).sort({ number: 1 }).lean(), questionCounts()]);
  const progress = req.user
    ? await ReadingProgress.find({ userId: req.user.id, contentType: 'it', contentId: { $in: chapters.map((c) => c._id) } })
        .select('contentId progressPercentage completedItems lastReadAt')
        .lean()
    : [];
  const byId = new Map(progress.map((p) => [String(p.contentId), p]));
  res.json({
    items: chapters.map((c) => ({ ...c, questionCount: counts.get(String(c._id)) ?? 0, progress: byId.get(String(c._id)) ?? null }))
  });
}

async function getChapter(req: Request, res: Response) {
  const chapter = await ItChapter.findOne({ slug: req.params.slug, ...PUBLISHED }).select('-searchText').lean();
  if (!chapter) throw notFound('Бүлэг олдсонгүй');
  const [prev, next, questionCount, flashcardCount, laws, progress] = await Promise.all([
    ItChapter.findOne({ number: { $lt: chapter.number }, ...PUBLISHED }).sort({ number: -1 }).select('slug number title').lean(),
    ItChapter.findOne({ number: { $gt: chapter.number }, ...PUBLISHED }).sort({ number: 1 }).select('slug number title').lean(),
    Question.countDocuments(publicQuestionFilter({ category: 'it', topicId: chapter._id })),
    Flashcard.countDocuments({ category: 'it', topicId: chapter._id, status: 'published' }),
    chapter.lawSlugs?.length ? Law.find({ slug: { $in: chapter.lawSlugs }, status: 'published' }).select('slug title shortName').lean() : [],
    req.user ? ReadingProgress.findOne({ userId: req.user.id, contentType: 'it', contentId: chapter._id }).lean() : null
  ]);
  res.json({ chapter, prev, next, questionCount, flashcardCount, laws, progress });
}

function shortcuts(_req: Request, res: Response) {
  res.json({ apps: SHORTCUT_APPS, items: SHORTCUTS, conflicting: CONFLICTING_SHORTCUTS });
}

function excel(_req: Request, res: Response) {
  res.json({ groups: FN_GROUP_LABEL, versions: VERSION_LABEL, items: EXCEL_FUNCTIONS, errors: EXCEL_ERRORS, limits: EXCEL_LIMITS });
}

function extensions(_req: Request, res: Response) {
  res.json({ categories: EXT_CATEGORY_LABEL, items: FILE_EXTENSIONS });
}

/** IT нэр томьёоны толь: бүлэг бүрийн нэр томьёог нэгтгэнэ (давхардсан англи нэрийг нэг удаа). */
function glossary(_req: Request, res: Response) {
  const seen = new Map<string, { abbr?: string; en: string; mn: string; def: string; chapters: { slug: string; number: number; title: string }[] }>();
  for (const ch of CHAPTERS) {
    for (const t of ch.terms) {
      const key = `${t.abbr ?? ''}|${t.en}`.toLowerCase();
      const entry = seen.get(key) ?? { ...t, chapters: [] };
      entry.chapters.push({ slug: ch.slug, number: ch.number, title: ch.title });
      seen.set(key, entry);
    }
  }
  res.json({ items: [...seen.values()].sort((a, b) => (a.abbr ?? a.en).localeCompare(b.abbr ?? b.en)) });
}

export const itRoutes = Router();
itRoutes.get('/chapters', asyncHandler(listChapters));
itRoutes.get('/chapters/:slug', asyncHandler(getChapter));
itRoutes.get('/reference/shortcuts', shortcuts);
itRoutes.get('/reference/excel', excel);
itRoutes.get('/reference/extensions', extensions);
itRoutes.get('/glossary', glossary);
