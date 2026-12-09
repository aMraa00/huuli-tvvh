import { Router, type Request } from 'express';
import multer from 'multer';
import sanitizeHtml from 'sanitize-html';
import { Types } from 'mongoose';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, badRequest, forbidden, getPagination, notFound, paged, toObjectId } from '../../utils/http.js';
import { escapeRegex, normalizeText, slugify } from '../../utils/text.js';
import { dayKey, addDays } from '../../utils/dates.js';
import {
  AuditLog,
  ContentUpdate,
  DailyActivity,
  ExamAttempt,
  ExamTemplate,
  Flashcard,
  GameSession,
  Glossary,
  HistoryEvent,
  HistoryTopic,
  Law,
  LawArticle,
  LawVersion,
  Notification,
  Question,
  Source,
  User
} from '../../models/index.js';
import { crudRouter } from './crud.js';
import * as S from './schemas.js';
import { actorFromReq, audit } from '../../services/audit.js';
import { importParsedLaw, publishLawVersion } from '../../services/lawService.js';
import { checkAllLaws, checkLaw, registryFromLaw } from '../../services/lawUpdateService.js';
import { diffArticles } from '../../services/legalinfoParser.js';
import { generateAll, generateForHistory, generateForLaw } from '../../services/contentGenerator.js';
import { parseLawUpload, previewFlashcards, previewQuestions, readRows } from '../../services/importService.js';
import { revokeAllForUser } from '../../services/authService.js';

export const adminRoutes = Router();
adminRoutes.use(requireAuth, requireRole('admin'));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (/\.(html?|json|txt|csv)$/i.test(file.originalname)) cb(null, true);
    else cb(badRequest('Зөвхөн .html, .json, .txt, .csv файл зөвшөөрнө'));
  }
});

const PUBLIC_OK = ['verified', 'auto_derived'];

/** Баталгаажаагүй агуулгыг нийтлэхийг хориглоно. */
function assertPublishable(merged: Record<string, unknown>, allowed = PUBLIC_OK) {
  if (merged.status === 'published' && !allowed.includes(String(merged.verificationStatus))) {
    throw badRequest('Баталгаажаагүй агуулгыг нийтлэх боломжгүй. Эхлээд баталгаажуулалтын төлөвийг "verified" болгоно уу.');
  }
}

const plain = (v: unknown) => (v ? (JSON.parse(JSON.stringify(v)) as Record<string, unknown>) : {});

async function topicLabelOf(topicType: string, topicId: string) {
  if (topicType === 'law') {
    const l = await Law.findById(topicId).select('title shortName').lean();
    if (!l) throw badRequest('Хууль олдсонгүй');
    return l.shortName || l.title;
  }
  const t = await HistoryTopic.findById(topicId).select('title').lean();
  if (!t) throw badRequest('Түүхийн сэдэв олдсонгүй');
  return t.title;
}

const RICH_TEXT: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'blockquote', 'h2', 'h3', 'h4', 'a', 'sup', 'sub', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr'],
  allowedAttributes: { a: ['href', 'title', 'target', 'rel'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer', target: '_blank' }) }
};
const clean = (html: unknown) => (typeof html === 'string' ? sanitizeHtml(html, RICH_TEXT) : html);

// =====================================================================
// Ерөнхий статистик (бодит тоолол)
// =====================================================================
adminRoutes.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const since7 = new Date(Date.now() - 7 * 86400000);
    const today = dayKey();
    const days14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
    const [
      users,
      activeUsers,
      admins,
      newUsers7,
      laws,
      questionsByStatus,
      questionsByVerification,
      flashcards,
      topics,
      events,
      attempts,
      attemptAgg,
      games,
      pendingUpdates,
      failedChecks,
      dau
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ createdAt: { $gte: since7 } }),
      Law.find().select('title shortName slug status articleCount chapterCount lastCheckedAt lastCheckStatus currentVersionId legalStatus').sort({ order: 1 }).lean(),
      Question.aggregate([{ $match: { isMock: false } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      Question.aggregate([{ $match: { isMock: false } }, { $group: { _id: '$verificationStatus', n: { $sum: 1 } } }]),
      Flashcard.countDocuments({ status: 'published', createdFromUserId: null }),
      HistoryTopic.countDocuments({ status: 'published' }),
      HistoryEvent.countDocuments({ status: 'published' }),
      ExamAttempt.countDocuments({ status: { $in: ['submitted', 'expired'] } }),
      ExamAttempt.aggregate([
        { $match: { status: { $in: ['submitted', 'expired'] }, mode: 'exam' } },
        { $group: { _id: null, avg: { $avg: '$percentage' }, passed: { $sum: { $cond: ['$passed', 1, 0] } }, n: { $sum: 1 } } }
      ]),
      GameSession.countDocuments({ status: 'finished' }),
      ContentUpdate.countDocuments({ status: 'change_detected' }),
      ContentUpdate.countDocuments({ status: 'fetch_failed', createdAt: { $gte: since7 } }),
      DailyActivity.aggregate([{ $match: { date: { $in: days14 } } }, { $group: { _id: '$date', users: { $sum: 1 }, minutes: { $sum: '$studyMinutes' } } }])
    ]);
    const toMap = (rows: { _id: string; n: number }[]) => Object.fromEntries(rows.map((r) => [r._id ?? 'unknown', r.n]));
    const dauMap = new Map(dau.map((d) => [d._id, d]));
    const a = attemptAgg[0];
    res.json({
      users: { total: users, active: activeUsers, admins, newLast7Days: newUsers7 },
      laws,
      questions: { byStatus: toMap(questionsByStatus), byVerification: toMap(questionsByVerification) },
      flashcards,
      history: { topics, events },
      exams: { finished: attempts, examMode: a ? { count: a.n, averagePercentage: Math.round(a.avg * 10) / 10, passed: a.passed } : null },
      games: { finished: games },
      updates: { pending: pendingUpdates, failedLast7Days: failedChecks },
      dailyActive: days14.map((d) => ({ date: d, users: dauMap.get(d)?.users ?? 0, minutes: dauMap.get(d)?.minutes ?? 0 }))
    });
  })
);

/** Тайлан: хамгийн их алддаг асуулт, загвар тус бүрийн тэнцэлт. */
adminRoutes.get(
  '/reports',
  asyncHandler(async (_req, res) => {
    const [mostMissed, byTemplate] = await Promise.all([
      Question.aggregate([
        { $match: { 'stats.attempts': { $gte: 5 } } },
        { $project: { questionText: 1, topicLabel: 1, category: 1, attempts: '$stats.attempts', correct: '$stats.correct', rate: { $divide: ['$stats.correct', '$stats.attempts'] } } },
        { $sort: { rate: 1, attempts: -1 } },
        { $limit: 30 }
      ]),
      ExamAttempt.aggregate([
        { $match: { status: { $in: ['submitted', 'expired'] } } },
        { $group: { _id: '$templateId', count: { $sum: 1 }, avg: { $avg: '$percentage' }, passed: { $sum: { $cond: ['$passed', 1, 0] } } } },
        { $lookup: { from: 'examTemplates', localField: '_id', foreignField: '_id', as: 't' } },
        { $project: { count: 1, avg: { $round: ['$avg', 1] }, passed: 1, title: { $ifNull: [{ $first: '$t.title' }, 'Чөлөөт тохиргоо'] } } },
        { $sort: { count: -1 } }
      ])
    ]);
    res.json({ mostMissed, byTemplate });
  })
);

// =====================================================================
// Хууль
// =====================================================================
adminRoutes.get(
  '/laws',
  asyncHandler(async (_req, res) => {
    const laws = await Law.find().sort({ order: 1, title: 1 }).lean();
    const pending = await ContentUpdate.aggregate([{ $match: { status: 'change_detected' } }, { $group: { _id: '$lawId', n: { $sum: 1 } } }]);
    const pMap = new Map(pending.map((p) => [String(p._id), p.n]));
    const versions = await LawVersion.aggregate([{ $group: { _id: '$lawId', n: { $sum: 1 } } }]);
    const vMap = new Map(versions.map((v) => [String(v._id), v.n]));
    res.json({ items: laws.map((l) => ({ ...l, pendingUpdates: pMap.get(String(l._id)) ?? 0, versionCount: vMap.get(String(l._id)) ?? 0 })) });
  })
);

adminRoutes.post(
  '/laws',
  validate(S.lawCreateSchema),
  asyncHandler(async (req, res) => {
    const law = await Law.create({
      ...req.body,
      status: 'draft',
      searchText: normalizeText(`${req.body.title} ${req.body.shortName ?? ''} ${req.body.officialName}`)
    });
    await audit(actorFromReq(req), 'law.create', 'Law', String(law._id), `${law.title} хуулийг бүртгэв (агуулгагүй)`, undefined, law.toObject());
    res.status(201).json({ item: law });
  })
);

adminRoutes.patch(
  '/laws/:id',
  validate(S.lawUpdateSchema),
  asyncHandler(async (req, res) => {
    const law = await Law.findById(toObjectId(req.params.id));
    if (!law) throw notFound('Хууль олдсонгүй');
    const before = law.toObject();
    law.set(req.body);
    law.set('searchText', normalizeText(`${law.title} ${law.shortName ?? ''} ${law.officialName}`));
    await law.save();
    await audit(actorFromReq(req), 'law.update', 'Law', String(law._id), `${law.title} мета мэдээлэл засав`, before, law.toObject());
    res.json({ item: law });
  })
);

for (const [action, status] of [
  ['archive', 'archived'],
  ['restore', 'published']
] as const) {
  adminRoutes.post(
    `/laws/:id/${action}`,
    asyncHandler(async (req, res) => {
      const law = await Law.findById(toObjectId(req.params.id));
      if (!law) throw notFound('Хууль олдсонгүй');
      if (status === 'published' && !law.currentVersionId) throw badRequest('Баталгаажсан хувилбаргүй хуулийг нийтлэх боломжгүй');
      const prev = law.status;
      law.status = status;
      await law.save();
      await audit(actorFromReq(req), `law.${action}`, 'Law', String(law._id), `${law.title}: ${prev} → ${status}`);
      res.json({ item: law });
    })
  );
}

adminRoutes.get(
  '/laws/:id/versions',
  asyncHandler(async (req, res) => {
    const items = await LawVersion.find({ lawId: toObjectId(req.params.id) }).sort({ versionNumber: -1 }).lean();
    res.json({ items });
  })
);

adminRoutes.get(
  '/versions/:id/articles',
  asyncHandler(async (req, res) => {
    const items = await LawArticle.find({ versionId: toObjectId(req.params.id) }).sort({ order: 1 }).lean();
    res.json({ items });
  })
);

/** Хоёр хувилбарын ялгаа (нэмэгдсэн, хасагдсан, өөрчлөгдсөн зүйл). */
adminRoutes.get(
  '/versions/:id/diff',
  asyncHandler(async (req, res) => {
    const version = await LawVersion.findById(toObjectId(req.params.id)).lean();
    if (!version) throw notFound('Хувилбар олдсонгүй');
    const againstId = typeof req.query.against === 'string' ? toObjectId(req.query.against) : null;
    const base = againstId
      ? await LawVersion.findById(againstId).lean()
      : await LawVersion.findOne({ lawId: version.lawId, versionNumber: { $lt: version.versionNumber } }).sort({ versionNumber: -1 }).lean();
    if (!base) return res.json({ base: null, diff: null });
    const [a, b] = await Promise.all([
      LawArticle.find({ versionId: base._id }).select('articleNumber articleTitle officialText').lean(),
      LawArticle.find({ versionId: version._id }).select('articleNumber articleTitle officialText').lean()
    ]);
    res.json({ base: { _id: base._id, versionNumber: base.versionNumber }, diff: diffArticles(a, b.map((x) => ({ ...x, articleTitle: x.articleTitle ?? '' }))) });
  })
);

adminRoutes.post(
  '/laws/:id/check-update',
  asyncHandler(async (req, res) => {
    res.json(await checkLaw(String(toObjectId(req.params.id)), 'manual', actorFromReq(req)));
  })
);

let checkAllRunning = false;
adminRoutes.post(
  '/laws/check-all',
  asyncHandler(async (req, res) => {
    if (checkAllRunning) return res.status(409).json({ message: 'Шалгалт аль хэдийн явагдаж байна' });
    checkAllRunning = true;
    const actor = actorFromReq(req);
    checkAllLaws('manual', actor)
      .catch((err) => console.error('[admin] check-all', err))
      .finally(() => {
        checkAllRunning = false;
      });
    res.status(202).json({ message: 'Бүх хуулийг эх сурвалжтай тулгаж эхэллээ. Үр дүн "Шинэчлэлт" хэсэгт гарна.' });
  })
);

adminRoutes.post(
  '/versions/:id/publish',
  asyncHandler(async (req, res) => {
    const version = await LawVersion.findById(toObjectId(req.params.id));
    if (!version) throw notFound('Хувилбар олдсонгүй');
    if (version.verificationStatus !== 'pending_review') throw badRequest(`Энэ хувилбар "${version.verificationStatus}" төлөвтэй тул нийтлэх боломжгүй`);
    const r = await publishLawVersion(String(version._id), actorFromReq(req));
    const gen = await generateForLaw(r.law._id);
    res.json({ law: r.law, version: r.version, affectedQuestions: r.affectedQuestions, affectedFlashcards: r.affectedFlashcards, generated: gen });
  })
);

adminRoutes.post(
  '/versions/:id/reject',
  asyncHandler(async (req, res) => {
    const version = await LawVersion.findById(toObjectId(req.params.id));
    if (!version) throw notFound('Хувилбар олдсонгүй');
    if (version.verificationStatus !== 'pending_review') throw badRequest('Зөвхөн хянагдаж буй хувилбарыг татгалзана');
    version.verificationStatus = 'rejected';
    version.notes = [version.notes, typeof req.body?.reason === 'string' ? `Татгалзсан шалтгаан: ${req.body.reason.slice(0, 1000)}` : ''].filter(Boolean).join('\n');
    await version.save();
    await ContentUpdate.updateMany({ newVersionId: version._id, status: 'change_detected' }, { $set: { status: 'rejected', reviewedAt: new Date(), reviewedBy: req.user!.id } });
    await audit(actorFromReq(req), 'law.version.reject', 'LawVersion', String(version._id), `${version.versionNumber}-р хувилбарыг татгалзав`);
    res.json({ item: version });
  })
);

/** Хуулийн бичвэр импортлох: эхлээд preview, дараа нь commit=true үед хянагдах хувилбар үүсгэнэ. */
adminRoutes.post(
  '/laws/:id/import',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const law = await Law.findById(toObjectId(req.params.id));
    if (!law) throw notFound('Хууль олдсонгүй');
    if (!req.file) throw badRequest('Файл сонгоно уу (.html, .json, .txt)');
    let parsed;
    try {
      parsed = parseLawUpload(req.file.buffer, req.file.originalname);
    } catch (err) {
      throw badRequest(`Файлыг задлах боломжгүй: ${(err as Error).message}`);
    }
    const problems: string[] = [];
    if (!parsed.articles.length) problems.push('Нэг ч зүйл олдсонгүй. Файлын бүтцийг шалгана уу.');
    if (parsed.officialName.toLocaleUpperCase('mn') !== law.officialName.toLocaleUpperCase('mn'))
      problems.push(`Файл дахь хуулийн нэр "${parsed.officialName}" нь бүртгэлийн нэр "${law.officialName}"-тэй таарахгүй байна.`);
    const numbers = parsed.articles.map((a) => a.articleNumber);
    const dup = numbers.filter((n, i) => numbers.indexOf(n) !== i);
    if (dup.length) problems.push(`Давхардсан зүйлийн дугаар: ${[...new Set(dup)].join(', ')}`);
    const empty = parsed.articles.filter((a) => !a.officialText.trim()).map((a) => a.articleNumber);
    if (empty.length) problems.push(`Агуулгагүй зүйл: ${empty.join(', ')}`);

    const current = law.currentVersionId ? await LawVersion.findById(law.currentVersionId).lean() : null;
    let diff = null;
    if (current) {
      const prev = await LawArticle.find({ versionId: current._id }).select('articleNumber articleTitle officialText').lean();
      diff = diffArticles(prev, parsed.articles);
    }
    const preview = {
      officialName: parsed.officialName,
      articleCount: parsed.articleCount,
      chapterCount: parsed.chapterCount,
      enactedDate: parsed.enactedDate,
      effectiveDate: parsed.effectiveDate,
      lastAmendmentDate: parsed.lastAmendmentDate,
      sameAsCurrent: current?.contentHash === parsed.contentHash,
      diff,
      sample: parsed.articles.slice(0, 3).map((a) => ({ articleNumber: a.articleNumber, articleTitle: a.articleTitle, chapterTitle: a.chapterTitle, officialText: a.officialText.slice(0, 600) })),
      problems
    };
    const commit = req.body?.commit === 'true' || req.body?.commit === true;
    if (!commit) return res.json({ preview, committed: false });
    if (problems.length) throw badRequest('Алдаатай файлыг хадгалах боломжгүй', problems);
    if (preview.sameAsCurrent) throw badRequest('Одоогийн хувилбартай яг ижил байна');
    const result = await importParsedLaw(registryFromLaw(law), parsed, { origin: 'admin_import', autoPublish: false, actor: actorFromReq(req) });
    if (result.status === 'no_change') throw badRequest('Энэ агуулгатай хувилбар аль хэдийн бүртгэгдсэн байна');
    const update = await ContentUpdate.create({
      lawId: law._id,
      status: 'change_detected',
      trigger: 'import',
      previousVersionId: current?._id,
      newVersionId: result.versionId,
      previousHash: current?.contentHash,
      newHash: parsed.contentHash,
      diff: result.diff ?? { added: [], removed: [], changed: [] }
    });
    res.status(201).json({ preview, committed: true, versionId: result.versionId, versionNumber: result.versionNumber, contentUpdateId: update._id });
  })
);

/** Зүйлийн хялбаршуулсан тайлбар, түлхүүр үг. Албан бичвэрийг энд засахгүй. */
adminRoutes.patch(
  '/articles/:id',
  validate(S.articleUpdateSchema),
  asyncHandler(async (req, res) => {
    const a = await LawArticle.findById(toObjectId(req.params.id));
    if (!a) throw notFound('Зүйл олдсонгүй');
    const before = { simplifiedExplanation: a.simplifiedExplanation, simplifiedStatus: a.simplifiedStatus, keywords: a.keywords };
    a.set(req.body);
    if (req.body.simplifiedExplanation !== undefined && !req.body.simplifiedStatus && a.simplifiedStatus === 'none' && req.body.simplifiedExplanation) a.simplifiedStatus = 'draft';
    if (!a.simplifiedExplanation) a.simplifiedStatus = 'none';
    await a.save();
    await audit(actorFromReq(req), 'article.update', 'LawArticle', String(a._id), `${a.articleNumber} дүгээр зүйлийн тайлбар/түлхүүр үг засав`, before, {
      simplifiedExplanation: a.simplifiedExplanation,
      simplifiedStatus: a.simplifiedStatus,
      keywords: a.keywords
    });
    res.json({ item: a });
  })
);

// --- Шинэчлэлтийн бүртгэл
adminRoutes.get(
  '/updates',
  asyncHandler(async (req, res) => {
    const p = getPagination(req.query, 30, 100);
    const filter: Record<string, unknown> = {};
    if (typeof req.query.status === 'string' && req.query.status) filter.status = req.query.status;
    if (typeof req.query.lawId === 'string' && req.query.lawId) filter.lawId = toObjectId(req.query.lawId);
    const [items, total] = await Promise.all([
      ContentUpdate.find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).select('-diff.changed.before -diff.changed.after').populate('lawId', 'title slug').lean(),
      ContentUpdate.countDocuments(filter)
    ]);
    res.json(paged(items, total, p));
  })
);
adminRoutes.get(
  '/updates/:id',
  asyncHandler(async (req, res) => {
    const item = await ContentUpdate.findById(toObjectId(req.params.id)).populate('lawId', 'title slug').lean();
    if (!item) throw notFound();
    res.json({ item });
  })
);

// =====================================================================
// Түүх
// =====================================================================
adminRoutes.use(
  '/history/topics',
  crudRouter({
    name: 'HistoryTopic',
    model: HistoryTopic,
    createSchema: S.topicCreateSchema,
    updateSchema: S.topicUpdateSchema,
    searchFields: ['title', 'slug', 'summary'],
    filterFields: ['status', 'category', 'program', 'verificationStatus'],
    sort: { order: 1 },
    softDelete: true,
    prepare: (data, _req, existing) => {
      const merged = { ...plain(existing), ...data };
      assertPublishable(merged, ['verified']);
      const sections = Array.isArray(data.sections) ? (data.sections as { body?: string }[]).map((s) => ({ ...s, body: clean(s.body) })) : undefined;
      return {
        ...data,
        ...(sections ? { sections } : {}),
        searchText: normalizeText(`${merged.title} ${merged.summary} ${((merged.keywords as string[]) ?? []).join(' ')}`)
      };
    }
  })
);

adminRoutes.use(
  '/history/events',
  crudRouter({
    name: 'HistoryEvent',
    model: HistoryEvent,
    createSchema: S.eventCreateSchema,
    updateSchema: S.eventUpdateSchema,
    searchFields: ['title', 'slug', 'summary', 'dateLabel'],
    filterFields: ['status', 'category', 'program', 'verificationStatus', 'topicId'],
    sort: { year: 1, order: 1 },
    softDelete: true,
    prepare: async (data, _req, existing) => {
      const merged = { ...plain(existing), ...data };
      assertPublishable(merged, ['verified']);
      if (data.topicId) {
        const topic = await HistoryTopic.findById(data.topicId as string).select('category').lean();
        if (!topic) throw badRequest('Сэдэв олдсонгүй');
      }
      return {
        ...data,
        ...(data.content !== undefined ? { content: clean(data.content) } : {}),
        searchText: normalizeText(`${merged.title} ${merged.dateLabel} ${merged.summary} ${((merged.keywords as string[]) ?? []).join(' ')} ${((merged.people as { name: string }[]) ?? []).map((p) => p.name).join(' ')}`)
      };
    }
  })
);

// =====================================================================
// Асуулт, карт (импорт нь CRUD-аас өмнө)
// =====================================================================
async function rowsFromRequest(req: Request): Promise<unknown[]> {
  if (req.file) {
    try {
      return readRows(req.file.buffer, req.file.originalname);
    } catch (err) {
      throw badRequest(`Файл уншихад алдаа: ${(err as Error).message}`);
    }
  }
  if (Array.isArray(req.body?.items)) return req.body.items;
  throw badRequest('JSON/CSV файл эсвэл items массив илгээнэ үү');
}

for (const kind of ['questions', 'flashcards'] as const) {
  adminRoutes.post(
    `/${kind}/import`,
    upload.single('file'),
    asyncHandler(async (req, res) => {
      const rows = await rowsFromRequest(req);
      if (rows.length > 2000) throw badRequest('Нэг удаад 2000-аас ихгүй мөр');
      const preview = kind === 'questions' ? await previewQuestions(rows) : await previewFlashcards(rows);
      const commit = req.body?.commit === 'true' || req.body?.commit === true;
      if (!commit) return res.json({ ...preview, committed: false });
      const docs = preview.rows.filter((r) => r.ok && r.data).map((r) => r.data!);
      const model = kind === 'questions' ? Question : Flashcard;
      const inserted = docs.length ? await (model as typeof Question).insertMany(docs as never[], { ordered: false }) : [];
      await audit(actorFromReq(req), `${kind}.import`, kind === 'questions' ? 'Question' : 'Flashcard', undefined, `${inserted.length} ${kind === 'questions' ? 'асуулт' : 'карт'} импортлов (хянагдах төлөвтэй)`, undefined, {
        total: preview.total,
        inserted: inserted.length,
        invalid: preview.invalid,
        duplicates: preview.duplicates
      });
      res.status(201).json({ ...preview, rows: preview.rows.filter((r) => !r.ok), committed: true, inserted: inserted.length });
    })
  );
}

adminRoutes.use(
  '/questions',
  crudRouter({
    name: 'Question',
    model: Question,
    createSchema: S.questionCreateSchema,
    updateSchema: S.questionUpdateSchema,
    searchFields: ['questionText', 'topicLabel', 'explanation'],
    filterFields: ['status', 'verificationStatus', 'category', 'questionType', 'difficulty', 'topicId', 'generator', 'isMock'],
    softDelete: true,
    prepare: async (data, _req, existing) => {
      const merged = { ...plain(existing), ...data };
      const check = S.questionCreateSchema.safeParse(merged);
      if (!check.success) throw badRequest('Асуултын бүтэц буруу', check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
      assertPublishable(merged);
      const out: Record<string, unknown> = { ...data, searchText: normalizeText(`${merged.questionText} ${merged.explanation}`) };
      if (data.topicId || data.topicType) out.topicLabel = await topicLabelOf(String(merged.topicType), String(merged.topicId));
      if (existing && String(existing.generator ?? '').startsWith('auto') && (data.questionText || data.options || data.correctAnswer || data.explanation || data.pairs))
        out.generator = `edited:${existing.generator}`;
      if (!existing) out.generator = 'manual';
      return out;
    }
  })
);

adminRoutes.use(
  '/flashcards',
  crudRouter({
    name: 'Flashcard',
    model: Flashcard,
    createSchema: S.flashcardCreateSchema,
    updateSchema: S.flashcardUpdateSchema,
    searchFields: ['front', 'back', 'topicLabel'],
    filterFields: ['status', 'verificationStatus', 'category', 'difficulty', 'topicId', 'generator'],
    softDelete: true,
    prepare: async (data, _req, existing) => {
      if (existing?.createdFromUserId) throw forbidden('Хэрэглэгчийн хувийн картыг засах боломжгүй');
      const merged = { ...plain(existing), ...data };
      assertPublishable(merged);
      const out: Record<string, unknown> = { ...data };
      if (data.topicId || data.topicType) out.topicLabel = await topicLabelOf(String(merged.topicType), String(merged.topicId));
      if (existing && String(existing.generator ?? '').startsWith('auto') && (data.front || data.back)) out.generator = `edited:${existing.generator}`;
      if (!existing) out.generator = 'manual';
      return out;
    }
  })
);

// =====================================================================
// Шалгалтын загвар, эх сурвалж, нэр томьёо, мэдэгдэл
// =====================================================================
adminRoutes.use(
  '/exam-templates',
  crudRouter({
    name: 'ExamTemplate',
    model: ExamTemplate,
    createSchema: S.templateCreateSchema,
    updateSchema: S.templateUpdateSchema,
    searchFields: ['title', 'slug', 'description'],
    filterFields: ['examType', 'isActive'],
    sort: { order: 1 },
    prepare: (data, _req, existing) => {
      const err = S.distributionError({ ...plain(existing), ...data } as never);
      if (err) throw badRequest(err);
      if (data.isOfficialStandard === true) throw badRequest('Энэ системд албан ёсны стандарт шалгалт бүртгэх эх сурвалж байхгүй тул "албан ёсны" гэж тэмдэглэхгүй.');
      return data;
    }
  })
);

adminRoutes.use(
  '/sources',
  crudRouter({
    name: 'Source',
    model: Source,
    createSchema: S.sourceCreateSchema,
    updateSchema: S.sourceUpdateSchema,
    searchFields: ['title', 'author', 'publisher', 'url'],
    filterFields: ['sourceType', 'verificationStatus'],
    sort: { title: 1 },
    prepare: (data) => (data.verificationStatus === 'verified' ? { ...data, verifiedAt: new Date() } : data)
  })
);

adminRoutes.use(
  '/glossary',
  crudRouter({
    name: 'Glossary',
    model: Glossary,
    createSchema: S.glossaryCreateSchema,
    updateSchema: S.glossaryUpdateSchema,
    searchFields: ['term', 'definition'],
    filterFields: ['status', 'category', 'lawId', 'verificationStatus'],
    sort: { term: 1 },
    softDelete: true,
    prepare: (data, _req, existing) => {
      const merged = { ...plain(existing), ...data };
      assertPublishable(merged);
      return { ...data, slug: slugify(String(merged.term)) || normalizeText(String(merged.term)), searchText: normalizeText(`${merged.term} ${merged.definition}`) };
    }
  })
);

adminRoutes.use(
  '/notifications',
  crudRouter({
    name: 'Notification',
    model: Notification,
    createSchema: S.notificationCreateSchema,
    updateSchema: S.notificationUpdateSchema,
    searchFields: ['title', 'message'],
    filterFields: ['audience', 'type'],
    sort: { createdAt: -1 },
    prepare: (data, req, existing) => {
      const merged = { ...plain(existing), ...data };
      if (merged.audience === 'user' && !merged.userId) throw badRequest('Хэрэглэгч сонгоно уу');
      return existing ? data : { ...data, createdBy: new Types.ObjectId(req.user!.id) };
    }
  })
);

// =====================================================================
// Хэрэглэгч
// =====================================================================
adminRoutes.get(
  '/users',
  asyncHandler(async (req, res) => {
    const p = getPagination(req.query, 25, 100);
    const filter: Record<string, unknown> = {};
    if (req.query.role === 'student' || req.query.role === 'admin') filter.role = req.query.role;
    if (req.query.isActive === 'true' || req.query.isActive === 'false') filter.isActive = req.query.isActive === 'true';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q) filter.$or = [{ email: { $regex: escapeRegex(q), $options: 'i' } }, { fullName: { $regex: escapeRegex(q), $options: 'i' } }];
    const [items, total] = await Promise.all([
      User.find(filter).select('fullName email role isActive totalXP currentStreak lastLoginAt lastActiveDate createdAt').sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).lean(),
      User.countDocuments(filter)
    ]);
    res.json(paged(items, total, p));
  })
);

adminRoutes.patch(
  '/users/:id',
  validate(S.userAdminUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = toObjectId(req.params.id);
    if (String(id) === req.user!.id) throw badRequest('Өөрийн эрх, төлөвийг өөрчлөх боломжгүй');
    const user = await User.findById(id);
    if (!user) throw notFound('Хэрэглэгч олдсонгүй');
    if (user.role === 'admin' && (req.body.role === 'student' || req.body.isActive === false)) {
      const admins = await User.countDocuments({ role: 'admin', isActive: true });
      if (admins <= 1) throw badRequest('Сүүлийн идэвхтэй админыг хасах боломжгүй');
    }
    const before = { role: user.role, isActive: user.isActive };
    user.set(req.body);
    await user.save();
    if (req.body.isActive === false || req.body.role) await revokeAllForUser(String(user._id));
    await audit(actorFromReq(req), 'user.update', 'User', String(user._id), `${user.email}: ${JSON.stringify(before)} → ${JSON.stringify(req.body)}`, before, req.body);
    res.json({ item: { _id: user._id, fullName: user.fullName, email: user.email, role: user.role, isActive: user.isActive } });
  })
);

// =====================================================================
// Аудит, агуулга үүсгэх
// =====================================================================
adminRoutes.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const p = getPagination(req.query, 50, 200);
    const filter: Record<string, unknown> = {};
    if (typeof req.query.entityType === 'string' && req.query.entityType) filter.entityType = req.query.entityType;
    if (typeof req.query.action === 'string' && req.query.action) filter.action = { $regex: `^${escapeRegex(req.query.action)}` };
    if (typeof req.query.entityId === 'string' && req.query.entityId) filter.entityId = req.query.entityId;
    const [items, total] = await Promise.all([
      AuditLog.find(filter).select('-before -after').sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).lean(),
      AuditLog.countDocuments(filter)
    ]);
    res.json(paged(items, total, p));
  })
);
adminRoutes.get(
  '/audit-logs/:id',
  asyncHandler(async (req, res) => {
    const item = await AuditLog.findById(toObjectId(req.params.id)).lean();
    if (!item) throw notFound();
    res.json({ item });
  })
);

adminRoutes.post(
  '/generate',
  validate(S.generateSchema),
  asyncHandler(async (req, res) => {
    const { target, lawId } = req.body as { target: 'all' | 'history' | 'law'; lawId?: string };
    let report: unknown;
    if (target === 'law') {
      if (!lawId) throw badRequest('lawId шаардлагатай');
      report = await generateForLaw(lawId);
      if (!report) throw badRequest('Баталгаажсан хувилбартай хууль биш байна');
    } else if (target === 'history') report = await generateForHistory();
    else report = await generateAll();
    await audit(actorFromReq(req), 'content.generate', 'Question', undefined, `Агуулга автоматаар үүсгэв (${target})`, undefined, report);
    res.json({ report });
  })
);
