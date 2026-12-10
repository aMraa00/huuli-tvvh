import { Types } from 'mongoose';
import { Flashcard, Law, LawArticle, UserFlashcardProgress } from '../models/index.js';
import { badRequest, notFound } from '../utils/http.js';
import { articleLabel } from '../utils/mn.js';
import { initialSrs, schedule, type Rating } from './srs.js';
import { recordActivity, XP } from './activityService.js';
import { PUBLIC_VERIFICATION } from './questionService.js';

export interface DeckQuery {
  category?: string;
  topicId?: string;
  mode: 'due' | 'new' | 'all' | 'mine';
  limit: number;
}

function visibleFilter(userId: string | undefined, q: Pick<DeckQuery, 'category' | 'topicId'>) {
  const base: Record<string, unknown> = {
    status: 'published',
    isMock: false,
    $or: [
      { verificationStatus: { $in: [...PUBLIC_VERIFICATION] }, createdFromUserId: null },
      ...(userId ? [{ createdFromUserId: new Types.ObjectId(userId) }] : [])
    ]
  };
  if (q.category && ['law', 'history', 'intelligence_history', 'it'].includes(q.category)) base.category = q.category;
  if (q.topicId && Types.ObjectId.isValid(q.topicId)) base.topicId = new Types.ObjectId(q.topicId);
  return base;
}

const CARD_FIELDS = 'category topicType topicId topicLabel front back explanation difficulty sourceReference generator verificationStatus createdFromUserId';

export async function getDeck(userId: string | undefined, q: DeckQuery) {
  const filter = visibleFilter(userId, q);
  if (!userId) {
    const match = q.category ? filter : { ...filter, category: { $ne: 'it' } };
    const cards = await Flashcard.aggregate([{ $match: match }, { $sample: { size: q.limit } }, { $project: { searchText: 0 } }]);
    return { cards: cards.map((c) => ({ ...c, progress: null })), dueCount: 0, newCount: cards.length };
  }
  const now = new Date();
  if (q.mode === 'mine') {
    const cards = await Flashcard.find({ createdFromUserId: userId, status: 'published' }).select(CARD_FIELDS).sort({ createdAt: -1 }).limit(200).lean();
    const progress = await UserFlashcardProgress.find({ userId, flashcardId: { $in: cards.map((c) => c._id) } }).lean();
    const pm = new Map(progress.map((p) => [String(p.flashcardId), p]));
    return { cards: cards.map((c) => ({ ...c, progress: pm.get(String(c._id)) ?? null })), dueCount: 0, newCount: 0 };
  }
  const allCards = await Flashcard.find(filter).select('_id category').lean();
  const cardIds = allCards.map((c) => c._id);
  // Ангилал сонгоогүй үед шинэ картад IT модулийг холихгүй (эхэлсэн IT картын давталт хэвээр).
  const itIds = q.category ? new Set<string>() : new Set(allCards.filter((c) => c.category === 'it').map((c) => String(c._id)));
  const dueProgress = await UserFlashcardProgress.find({ userId, flashcardId: { $in: cardIds }, nextReviewAt: { $lte: now } })
    .sort({ nextReviewAt: 1 })
    .lean();
  const seenIds = await UserFlashcardProgress.find({ userId, flashcardId: { $in: cardIds } }).distinct('flashcardId');
  const seen = new Set(seenIds.map(String));
  const newIds = cardIds.filter((id) => !seen.has(String(id)) && !itIds.has(String(id)));

  let pickIds: Types.ObjectId[] = [];
  if (q.mode === 'due') {
    pickIds = dueProgress.slice(0, q.limit).map((p) => p.flashcardId as Types.ObjectId);
    if (pickIds.length < q.limit) pickIds.push(...newIds.slice(0, q.limit - pickIds.length));
  } else if (q.mode === 'new') {
    pickIds = newIds.slice(0, q.limit);
  } else {
    pickIds = cardIds.slice(0, q.limit);
  }
  const cards = await Flashcard.find({ _id: { $in: pickIds } }).select(CARD_FIELDS).lean();
  const order = new Map(pickIds.map((id, i) => [String(id), i]));
  cards.sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0));
  const progress = await UserFlashcardProgress.find({ userId, flashcardId: { $in: pickIds } }).lean();
  const pm = new Map(progress.map((p) => [String(p.flashcardId), p]));
  return {
    cards: cards.map((c) => ({ ...c, progress: pm.get(String(c._id)) ?? null })),
    dueCount: dueProgress.length,
    newCount: newIds.length
  };
}

export async function dueCount(userId: string) {
  const now = new Date();
  const [due, total, mastered] = await Promise.all([
    UserFlashcardProgress.countDocuments({ userId, nextReviewAt: { $lte: now } }),
    UserFlashcardProgress.countDocuments({ userId }),
    UserFlashcardProgress.countDocuments({ userId, masteryLevel: { $gte: 4 } })
  ]);
  return { due, studied: total, mastered };
}

async function applyReview(userId: string, flashcardId: string, rating: Rating, at: Date) {
  const card = await Flashcard.findOne({ _id: flashcardId, ...visibleFilter(userId, {}) }).select('_id').lean();
  if (!card) throw notFound('Карт олдсонгүй');
  const prev = await UserFlashcardProgress.findOne({ userId, flashcardId });
  if (prev?.lastReviewedAt && prev.lastReviewedAt.getTime() >= at.getTime()) return { progress: prev, applied: false };
  const state = prev
    ? { easeFactor: prev.easeFactor, interval: prev.interval, step: prev.repetitionCount ? prev.step : -1, repetitionCount: prev.repetitionCount, lapses: prev.lapses }
    : initialSrs();
  const next = schedule(state, rating, at);
  const progress = await UserFlashcardProgress.findOneAndUpdate({ userId, flashcardId }, { $set: next }, { upsert: true, new: true });
  return { progress, applied: true };
}

export async function review(userId: string, flashcardId: string, rating: Rating) {
  const { progress } = await applyReview(userId, flashcardId, rating, new Date());
  await recordActivity(userId, { completedCards: 1, earnedXP: XP.card, totalAnswers: 1, correctAnswers: rating === 'again' ? 0 : 1 });
  return progress;
}

export async function syncReviews(userId: string, reviews: { flashcardId: string; rating: Rating; reviewedAt: Date }[]) {
  let applied = 0;
  const now = Date.now();
  for (const r of [...reviews].sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime())) {
    const at = new Date(Math.min(r.reviewedAt.getTime(), now));
    try {
      const res = await applyReview(userId, r.flashcardId, r.rating, at);
      if (res.applied) {
        applied++;
        await recordActivity(userId, { completedCards: 1, earnedXP: XP.card, totalAnswers: 1, correctAnswers: r.rating === 'again' ? 0 : 1 }, at);
      }
    } catch {
      // Устгагдсан/нуугдсан карт — алгасна.
    }
  }
  return { applied, received: reviews.length };
}

/** Хуулийн заалтаас хувийн карт үүсгэнэ — ар тал нь албан эхийн текст хэвээрээ. */
export async function createFromClause(userId: string, input: { articleId: string; clauseId?: string; front?: string }) {
  const article = await LawArticle.findById(input.articleId).lean();
  if (!article) throw notFound('Зүйл олдсонгүй');
  const law = await Law.findById(article.lawId).select('title shortName officialName sourceUrl status currentVersionId').lean();
  if (!law || law.status !== 'published') throw notFound('Хууль олдсонгүй');
  let back = article.officialText;
  let clauseNumber: string | undefined;
  if (input.clauseId) {
    const clause = article.clauses.find((c) => String(c._id) === input.clauseId);
    if (!clause) throw badRequest('Заалт олдсонгүй');
    clauseNumber = clause.number ?? undefined;
    back = `${clause.number ? `${clause.number}${clause.number.endsWith('/') ? '' : '.'} ` : ''}${clause.text}`;
  }
  if (back.length > 4000) throw badRequest('Сонгосон хэсэг хэт урт байна. Тодорхой заалт сонгоно уу.');
  const label = articleLabel(article.articleNumber);
  const front = input.front?.trim() || `${law.title}\n${label}${clauseNumber ? `, ${clauseNumber} заалт` : ''}${article.articleTitle ? `\n«${article.articleTitle}»` : ''}`;
  const dedupeKey = `user:${userId}:${article._id}:${input.clauseId ?? 'all'}`;
  const card = await Flashcard.findOneAndUpdate(
    { dedupeKey },
    {
      $set: {
        category: 'law',
        topicType: 'law',
        topicId: law._id,
        topicLabel: law.shortName || law.title,
        front,
        back,
        difficulty: 'medium',
        sourceReference: { title: law.officialName || law.title, url: law.sourceUrl, lawId: law._id, lawVersionId: article.versionId, articleId: article._id, articleNumber: article.articleNumber, clauseNumber },
        lawVersionId: article.versionId,
        verificationStatus: 'auto_derived',
        status: 'published',
        generator: 'user:clause',
        createdFromUserId: userId
      }
    },
    { upsert: true, new: true }
  );
  return card;
}

export async function deletePersonal(userId: string, id: string) {
  const res = await Flashcard.deleteOne({ _id: id, createdFromUserId: userId });
  if (!res.deletedCount) throw notFound('Карт олдсонгүй');
  await UserFlashcardProgress.deleteMany({ userId, flashcardId: id });
}
