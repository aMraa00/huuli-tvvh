import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { ExamAttempt, Glossary, Law, LawArticle, LawVersion, Question, ReadingProgress } from '../models/index.js';
import { forbidden, notFound } from '../utils/http.js';
import { escapeRegex, normalizeText } from '../utils/text.js';
import { publicQuestionFilter } from '../services/questionService.js';

const PUBLIC_LAW_FIELDS =
  'title slug officialName shortName category actType description sourceUrl sourceLawId currentVersionId legalStatus legalStatusNote enactedDate enactedLabel effectiveDate effectiveNote lastAmendmentDate chapterCount articleCount keyConcepts verifiedAt lastCheckedAt lastCheckStatus order requestedLabel labelMismatchNote updatedAt';

async function findPublishedLaw(slug: string) {
  const law = await Law.findOne({ slug, status: 'published', currentVersionId: { $ne: null } }).select(PUBLIC_LAW_FIELDS).lean();
  if (!law) throw notFound('Хууль олдсонгүй');
  return law;
}

export async function listLaws(req: Request, res: Response) {
  const laws = await Law.find({ status: 'published', currentVersionId: { $ne: null } }).select(PUBLIC_LAW_FIELDS).sort({ order: 1 }).lean();
  let progress = new Map<string, { progressPercentage: number; lastPosition?: unknown; lastReadAt?: Date }>();
  if (req.user) {
    const rows = await ReadingProgress.find({ userId: req.user.id, contentType: 'law' }).lean();
    progress = new Map(rows.map((r) => [String(r.contentId), r as never]));
  }
  res.json({
    items: laws.map((l) => ({ ...l, progress: progress.get(String(l._id)) ?? null }))
  });
}

/** Хуулийн мэдээлэл + бүлэг/зүйлийн гарчиг (агуулгын хүснэгт). */
export async function getLaw(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  const version = await LawVersion.findById(law.currentVersionId)
    .select('versionNumber enactedDate effectiveDate amendmentDate sourceUrl fetchedAt publishedAt preamble closing editionNote effectiveDateNote amendmentNotes origin')
    .lean();
  const toc = await LawArticle.find({ versionId: law.currentVersionId })
    .select('articleNumber articleTitle chapterNumber chapterTitle chapterNote partTitle subChapterTitle order repealed')
    .sort({ order: 1 })
    .lean();
  const progress = req.user ? await ReadingProgress.findOne({ userId: req.user.id, contentType: 'law', contentId: law._id }).lean() : null;
  res.json({ law, version, toc, progress });
}

/** Одоогийн хувилбарын бүх зүйл (уншигч, offline хадгалалт). */
export async function getArticles(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  const filter: Record<string, unknown> = { versionId: law.currentVersionId };
  if (typeof req.query.chapter === 'string' && req.query.chapter) filter.chapterNumber = req.query.chapter;
  const articles = await LawArticle.find(filter).select('-searchText -contentHash').sort({ order: 1 }).lean();
  res.json({ lawId: law._id, versionId: law.currentVersionId, items: articles });
}

/** :articleId нь ObjectId эсвэл зүйлийн дугаар ("8", "8¹"). */
export async function getArticle(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  const { articleId } = req.params;
  const filter = Types.ObjectId.isValid(articleId) && articleId.length === 24 ? { _id: articleId, lawId: law._id } : { versionId: law.currentVersionId, articleNumber: articleId };
  const article = await LawArticle.findOne(filter).select('-searchText').lean();
  if (!article) throw notFound('Зүйл олдсонгүй');
  const [prev, next] = await Promise.all([
    LawArticle.findOne({ versionId: article.versionId, order: { $lt: article.order } }).sort({ order: -1 }).select('articleNumber articleTitle').lean(),
    LawArticle.findOne({ versionId: article.versionId, order: { $gt: article.order } }).sort({ order: 1 }).select('articleNumber articleTitle').lean()
  ]);
  const isCurrent = String(article.versionId) === String(law.currentVersionId);
  res.json({ law, article, prev, next, isCurrentVersion: isCurrent });
}

/** Хуулийн доторх хайлт: зүйлийн дугаар эсвэл текст. */
export async function searchInLaw(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  const q = String(req.query.q ?? '').trim();
  if (!q) return res.json({ items: [] });
  const numberMatch = q.match(/^(\d+[¹²³⁴⁵⁶⁷⁸⁹⁰]*)(?:\s*(?:-?р|дугаар|дүгээр))?(?:\s*зүйл)?$/u);
  if (numberMatch) {
    const a = await LawArticle.findOne({ versionId: law.currentVersionId, articleNumber: numberMatch[1] }).select('articleNumber articleTitle chapterTitle order').lean();
    return res.json({ items: a ? [{ ...a, match: 'number' }] : [] });
  }
  const norm = normalizeText(q);
  const rows = await LawArticle.find({ versionId: law.currentVersionId, searchText: { $regex: escapeRegex(norm) } })
    .select('articleNumber articleTitle chapterTitle order officialText')
    .sort({ order: 1 })
    .limit(100)
    .lean();
  res.json({
    items: rows.map((r) => {
      const text = r.officialText;
      const idx = normalizeText(text).indexOf(norm);
      const start = Math.max(0, idx - 60);
      return {
        _id: r._id,
        articleNumber: r.articleNumber,
        articleTitle: r.articleTitle,
        chapterTitle: r.chapterTitle,
        order: r.order,
        snippet: idx >= 0 ? `${start > 0 ? '…' : ''}${text.slice(start, start + 220)}${start + 220 < text.length ? '…' : ''}` : text.slice(0, 200)
      };
    })
  });
}

export async function getVersions(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  const versions = await LawVersion.find({ lawId: law._id, verificationStatus: { $in: ['verified', 'superseded'] } })
    .select('versionNumber enactedDate effectiveDate amendmentDate fetchedAt publishedAt verificationStatus articleCount sourceUrl')
    .sort({ versionNumber: -1 })
    .lean();
  res.json({ items: versions, currentVersionId: law.currentVersionId });
}

export async function getVersionArticles(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  const version = await LawVersion.findOne({ _id: req.params.versionId, lawId: law._id, verificationStatus: { $in: ['verified', 'superseded'] } }).lean();
  if (!version) throw notFound('Хувилбар олдсонгүй');
  const items = await LawArticle.find({ versionId: version._id }).select('-searchText').sort({ order: 1 }).lean();
  res.json({ version, items });
}

/** Гол ойлголт: албан эхэд тодорхойлсон нэр томьёо. */
export async function getConcepts(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  const terms = await Glossary.find({ lawId: law._id, status: 'published' }).sort({ articleNumber: 1, clauseNumber: 1 }).lean();
  res.json({ keyConcepts: law.keyConcepts ?? [], terms });
}

/**
 * Асуулт-хариулт таб: асуултын жагсаалт хариугүй ирнэ. Хариуг асуулт тус бүрээр
 * тусад нь нээнэ (getLawQuestionAnswer) — ингэснээр шалгалтын үеэр хариу задрахгүй.
 */
export async function getLawQuestions(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  const filter: Record<string, unknown> = publicQuestionFilter({ topicId: law._id, questionType: { $in: ['single_choice', 'true_false', 'fill_blank'] } });
  if (typeof req.query.articleId === 'string' && Types.ObjectId.isValid(req.query.articleId)) filter['sourceReference.articleId'] = new Types.ObjectId(req.query.articleId);
  const limit = Math.min(100, Number(req.query.limit) || 30);
  const page = Math.max(1, Number(req.query.page) || 1);
  const [items, total] = await Promise.all([
    Question.find(filter)
      .select('questionType questionText options blankContext difficulty sourceReference.articleNumber sourceReference.clauseNumber sourceReference.articleId')
      .sort({ 'sourceReference.articleNumber': 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Question.countDocuments(filter)
  ]);
  res.json({ items, total, page, limit });
}

/** Нэг асуултын хариу. Хэрэглэгчийн дуусаагүй шалгалтад орсон асуулт бол татгалзана. */
export async function getLawQuestionAnswer(req: Request, res: Response) {
  const law = await findPublishedLaw(req.params.slug);
  if (!Types.ObjectId.isValid(req.params.questionId)) throw notFound('Асуулт олдсонгүй');
  const qid = new Types.ObjectId(req.params.questionId);
  const q = await Question.findOne(publicQuestionFilter({ _id: qid, topicId: law._id }))
    .select('questionType correctAnswer acceptedAnswers explanation sourceReference')
    .lean();
  if (!q) throw notFound('Асуулт олдсонгүй');
  const owner = req.user ? { userId: req.user.id } : req.guestKey ? { guestKey: req.guestKey } : null;
  if (owner && (await ExamAttempt.exists({ ...owner, status: 'in_progress', 'questionSnapshots.questionId': qid }))) {
    throw forbidden('Энэ асуулт таны дуусаагүй шалгалтад орсон тул шалгалт дуусахаас өмнө хариуг харуулахгүй.');
  }
  res.json({ item: q });
}
