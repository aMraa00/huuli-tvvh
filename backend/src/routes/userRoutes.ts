import { Router } from 'express';
import { Types } from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, getPagination, notFound, paged, toObjectId } from '../utils/http.js';
import { activitySchema, bookmarkSchema, noteSchema, notesSyncSchema, noteUpdateSchema, readingProgressSchema, studyPlanSchema, studyTaskSchema } from '../validators/index.js';
import { Bookmark, Note, Notification, ReadingProgress, StudyPlan, UserMistake, User } from '../models/index.js';
import * as stats from '../services/userStatsService.js';
import { recordActivity, XP } from '../services/activityService.js';
import { escapeRegex } from '../utils/text.js';
import { lockedQuestionIds } from '../services/questionService.js';

export const userRoutes = Router();
userRoutes.use(requireAuth);

// --- унших явц
userRoutes.get(
  '/reading-progress',
  asyncHandler(async (req, res) => {
    res.json({ items: await ReadingProgress.find({ userId: req.user!.id }).sort({ lastReadAt: -1 }).lean() });
  })
);
userRoutes.put(
  '/reading-progress',
  validate(readingProgressSchema),
  asyncHandler(async (req, res) => {
    const r = await stats.upsertReadingProgress(req.user!.id, req.body);
    if (r.newlyCompleted) await recordActivity(req.user!.id, { articlesRead: 1, earnedXP: XP.articleRead });
    res.json(r);
  })
);

// --- суралцах хугацаа (heartbeat)
userRoutes.post(
  '/activity',
  validate(activitySchema),
  asyncHandler(async (req, res) => {
    await recordActivity(req.user!.id, req.body);
    res.json({ ok: true });
  })
);

// --- хадгалсан
userRoutes.get(
  '/bookmarks',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { userId: req.user!.id };
    if (typeof req.query.contentType === 'string') filter.contentType = req.query.contentType;
    if (typeof req.query.contentId === 'string' && Types.ObjectId.isValid(req.query.contentId)) filter.contentId = req.query.contentId;
    res.json({ items: await Bookmark.find(filter).sort({ createdAt: -1 }).limit(500).lean() });
  })
);
userRoutes.post(
  '/bookmarks',
  validate(bookmarkSchema),
  asyncHandler(async (req, res) => {
    const key = { userId: req.user!.id, contentType: req.body.contentType, contentId: req.body.contentId, articleId: req.body.articleId ?? null };
    const doc = await Bookmark.findOneAndUpdate(key, { $set: { ...req.body, ...key } }, { upsert: true, new: true });
    res.status(201).json({ bookmark: doc });
  })
);
userRoutes.delete(
  '/bookmarks/:id',
  asyncHandler(async (req, res) => {
    const r = await Bookmark.deleteOne({ _id: toObjectId(req.params.id), userId: req.user!.id });
    if (!r.deletedCount) throw notFound();
    res.json({ ok: true });
  })
);

// --- тэмдэглэл
userRoutes.get(
  '/notes',
  asyncHandler(async (req, res) => {
    const p = getPagination(req.query, 50, 500);
    const filter: Record<string, unknown> = { userId: req.user!.id };
    if (typeof req.query.contentId === 'string' && Types.ObjectId.isValid(req.query.contentId)) filter.contentId = req.query.contentId;
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
      filter.$or = [{ noteText: rx }, { selectedText: rx }, { title: rx }];
    }
    const [items, total] = await Promise.all([Note.find(filter).sort({ updatedAt: -1 }).skip(p.skip).limit(p.limit).lean(), Note.countDocuments(filter)]);
    res.json(paged(items, total, p));
  })
);
userRoutes.post(
  '/notes',
  validate(noteSchema),
  asyncHandler(async (req, res) => {
    const body = { ...req.body, userId: req.user!.id };
    const doc = body.clientId
      ? await Note.findOneAndUpdate({ userId: req.user!.id, clientId: body.clientId }, { $set: body }, { upsert: true, new: true })
      : await Note.create(body);
    res.status(201).json({ note: doc });
  })
);
userRoutes.patch(
  '/notes/:id',
  validate(noteUpdateSchema),
  asyncHandler(async (req, res) => {
    const doc = await Note.findOneAndUpdate({ _id: toObjectId(req.params.id), userId: req.user!.id }, { $set: req.body }, { new: true });
    if (!doc) throw notFound('Тэмдэглэл олдсонгүй');
    res.json({ note: doc });
  })
);
userRoutes.delete(
  '/notes/:id',
  asyncHandler(async (req, res) => {
    const r = await Note.deleteOne({ _id: toObjectId(req.params.id), userId: req.user!.id });
    if (!r.deletedCount) throw notFound('Тэмдэглэл олдсонгүй');
    res.json({ ok: true });
  })
);
/** Offline тэмдэглэлийг нэгтгэх: сүүлд засварласан нь давамгайлна. */
userRoutes.post(
  '/notes/sync',
  validate(notesSyncSchema),
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    let upserted = 0;
    let skipped = 0;
    for (const n of req.body.upserts as (Record<string, unknown> & { clientId: string; updatedAt: Date })[]) {
      const existing = await Note.findOne({ userId, clientId: n.clientId }).select('updatedAt').lean();
      if (existing && existing.updatedAt && new Date(existing.updatedAt).getTime() >= n.updatedAt.getTime()) {
        skipped++;
        continue;
      }
      const { updatedAt: _u, ...rest } = n;
      await Note.updateOne({ userId, clientId: n.clientId }, { $set: { ...rest, userId } }, { upsert: true });
      upserted++;
    }
    const deleted = req.body.deletes.length ? (await Note.deleteMany({ userId, clientId: { $in: req.body.deletes } })).deletedCount : 0;
    const items = await Note.find({ userId }).sort({ updatedAt: -1 }).limit(1000).lean();
    res.json({ upserted, skipped, deleted, items });
  })
);

// --- самбар, тайлан
userRoutes.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    res.json(await stats.dashboard(req.user!.id));
  })
);
userRoutes.get(
  '/progress',
  asyncHandler(async (req, res) => {
    const range = [7, 30, 90].includes(Number(req.query.range)) ? Number(req.query.range) : 30;
    res.json(await stats.progressReport(req.user!.id, range));
  })
);
userRoutes.get(
  '/recommendations',
  asyncHandler(async (req, res) => {
    res.json({ items: await stats.recommendations(req.user!.id) });
  })
);
userRoutes.get(
  '/mistakes',
  asyncHandler(async (req, res) => {
    const p = getPagination(req.query, 30, 200);
    const filter = { userId: req.user!.id, resolved: req.query.resolved === 'true' };
    const [items, total, locked] = await Promise.all([
      UserMistake.find(filter)
        .sort({ lastWrongAt: -1 })
        .skip(p.skip)
        .limit(p.limit)
        .populate('questionId', 'questionText questionType options correctAnswer acceptedAnswers blankContext explanation sourceReference topicLabel pairs')
        .lean(),
      UserMistake.countDocuments(filter),
      lockedQuestionIds({ userId: req.user!.id })
    ]);
    // Дуусаагүй шалгалтад орсон асуултын хариуг нууна.
    const lockedSet = new Set(locked.map(String));
    const safe = items.map((m) => {
      const q = m.questionId as unknown as Record<string, unknown> | null;
      if (!q || !lockedSet.has(String(q._id))) return { ...m, locked: false };
      const { correctAnswer: _c, acceptedAnswers: _a, explanation: _e, pairs: _p, ...rest } = q;
      return { ...m, questionId: rest, locked: true };
    });
    res.json(paged(safe, total, p));
  })
);

// --- суралцах төлөвлөгөө
userRoutes.get(
  '/study-plans',
  asyncHandler(async (req, res) => {
    res.json({ items: await StudyPlan.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(10).lean() });
  })
);
userRoutes.post(
  '/study-plans',
  validate(studyPlanSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ plan: await stats.createStudyPlan(req.user!.id, req.body.days) });
  })
);
userRoutes.patch(
  '/study-plans/:id/tasks',
  validate(studyTaskSchema),
  asyncHandler(async (req, res) => {
    res.json({ plan: await stats.setTaskDone(req.user!.id, String(toObjectId(req.params.id)), req.body.day, req.body.key, req.body.done) });
  })
);
userRoutes.delete(
  '/study-plans/:id',
  asyncHandler(async (req, res) => {
    await StudyPlan.updateOne({ _id: toObjectId(req.params.id), userId: req.user!.id }, { $set: { status: 'cancelled' } });
    res.json({ ok: true });
  })
);

// --- мэдэгдэл
userRoutes.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id).select('role createdAt').lean();
    const audience: Record<string, unknown>[] = [{ audience: 'all' }, { audience: 'user', userId: req.user!.id }];
    if (user?.role === 'admin') audience.push({ audience: 'admins' });
    const items = await Notification.find({ $or: audience, createdAt: { $gte: user?.createdAt ?? new Date(0) } })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({
      items: items.map((n) => ({ ...n, read: (n.readBy ?? []).some((id) => String(id) === req.user!.id), readBy: undefined })),
      unread: items.filter((n) => !(n.readBy ?? []).some((id) => String(id) === req.user!.id)).length
    });
  })
);
userRoutes.post(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    await Notification.updateOne({ _id: toObjectId(req.params.id) }, { $addToSet: { readBy: req.user!.id } });
    res.json({ ok: true });
  })
);
userRoutes.post(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    await Notification.updateMany({ $or: [{ audience: 'all' }, { audience: 'user', userId: req.user!.id }, { audience: 'admins' }] }, { $addToSet: { readBy: req.user!.id } });
    res.json({ ok: true });
  })
);
