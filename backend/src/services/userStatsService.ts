import { Types } from 'mongoose';
import {
  Bookmark,
  DailyActivity,
  ExamAttempt,
  GameSession,
  HistoryEvent,
  HistoryTopic,
  ItChapter,
  Law,
  LawArticle,
  Note,
  ReadingProgress,
  StudyPlan,
  User,
  UserFlashcardProgress,
  UserMistake
} from '../models/index.js';
import { addDays, dayKey } from '../utils/dates.js';
import { effectiveStreak } from './activityService.js';
import { badRequest, notFound } from '../utils/http.js';

const oid = (id: string) => new Types.ObjectId(id);

// ---------------------------------------------------------------- reading progress
export async function upsertReadingProgress(
  userId: string,
  input: { contentType: 'law' | 'history' | 'it'; contentId: string; lastPosition?: { articleId?: string; scrollRatio?: number; label?: string }; completedItem?: string }
) {
  let total = 0;
  let validItem = false;
  if (input.contentType === 'it') {
    const ch = await ItChapter.findOne({ _id: input.contentId, status: 'published' }).select('sections.key').lean();
    if (!ch) throw notFound('Бүлэг олдсонгүй');
    total = ch.sections.length;
    if (input.completedItem) validItem = ch.sections.some((s) => s.key === input.completedItem);
  } else if (input.contentType === 'law') {
    const law = await Law.findOne({ _id: input.contentId, status: 'published' }).select('currentVersionId articleCount').lean();
    if (!law) throw notFound('Хууль олдсонгүй');
    total = law.articleCount ?? 0;
    if (input.completedItem) validItem = !!(await LawArticle.exists({ _id: input.completedItem, versionId: law.currentVersionId }));
  } else {
    const topic = await HistoryTopic.findOne({ _id: input.contentId, status: 'published' }).select('_id').lean();
    if (!topic) throw notFound('Сэдэв олдсонгүй');
    total = await HistoryEvent.countDocuments({ topicId: topic._id, status: 'published' });
    if (input.completedItem) validItem = !!(await HistoryEvent.exists({ _id: input.completedItem, topicId: topic._id }));
  }
  const prev = await ReadingProgress.findOne({ userId, contentType: input.contentType, contentId: input.contentId }).lean();
  const completed = new Set((prev?.completedItems ?? []).map(String));
  const isNew = validItem && input.completedItem && !completed.has(input.completedItem);
  if (isNew) completed.add(input.completedItem!);
  const pct = total ? Math.min(100, Math.round((completed.size / total) * 1000) / 10) : 0;
  const doc = await ReadingProgress.findOneAndUpdate(
    { userId, contentType: input.contentType, contentId: input.contentId },
    {
      $set: {
        ...(input.lastPosition ? { lastPosition: input.lastPosition } : {}),
        completedItems: [...completed],
        totalItems: total,
        progressPercentage: pct,
        lastReadAt: new Date()
      }
    },
    { upsert: true, new: true }
  );
  return { progress: doc, newlyCompleted: !!isNew };
}

// ---------------------------------------------------------------- dashboard
export async function dashboard(userId: string) {
  const today = dayKey();
  const [user, todayAct, week, due, lastReading, lastExam, active, bookmarks, notes, mistakes] = await Promise.all([
    User.findById(userId).lean(),
    DailyActivity.findOne({ userId, date: today }).lean(),
    DailyActivity.find({ userId, date: { $gte: addDays(today, -6) } }).lean(),
    UserFlashcardProgress.countDocuments({ userId, nextReviewAt: { $lte: new Date() } }),
    ReadingProgress.find({ userId }).sort({ lastReadAt: -1 }).limit(3).lean(),
    ExamAttempt.findOne({ userId, status: { $ne: 'in_progress' } }).sort({ submittedAt: -1 }).select('title percentage passed submittedAt').lean(),
    ExamAttempt.findOne({ userId, status: 'in_progress' }).select('title expiresAt mode').lean(),
    Bookmark.countDocuments({ userId }),
    Note.countDocuments({ userId }),
    UserMistake.countDocuments({ userId, resolved: false })
  ]);
  if (!user) throw notFound('Хэрэглэгч олдсонгүй');
  const continueReading = await Promise.all(
    lastReading.map(async (r) => {
      if (r.contentType === 'law') {
        const law = await Law.findById(r.contentId).select('title slug').lean();
        return law ? { type: 'law', title: law.title, link: `/laws/${law.slug}${r.lastPosition?.articleId ? `?article=${r.lastPosition.articleId}` : ''}`, progress: r.progressPercentage, label: r.lastPosition?.label ?? '' } : null;
      }
      if (r.contentType === 'it') {
        const ch = await ItChapter.findById(r.contentId).select('title slug').lean();
        return ch ? { type: 'it', title: ch.title, link: `/it/${ch.slug}`, progress: r.progressPercentage, label: r.lastPosition?.label ?? '' } : null;
      }
      const t = await HistoryTopic.findById(r.contentId).select('title slug').lean();
      return t ? { type: 'history', title: t.title, link: `/history/${t.slug}`, progress: r.progressPercentage, label: r.lastPosition?.label ?? '' } : null;
    })
  );
  const sum = (k: 'studyMinutes' | 'completedCards' | 'correctAnswers' | 'totalAnswers' | 'earnedXP') => week.reduce((s, d) => s + ((d[k] as number) ?? 0), 0);
  return {
    user: { fullName: user.fullName, totalXP: user.totalXP, currentStreak: effectiveStreak(user), longestStreak: user.longestStreak, dailyGoal: user.dailyGoal },
    today: {
      studyMinutes: todayAct?.studyMinutes ?? 0,
      completedCards: todayAct?.completedCards ?? 0,
      completedExams: todayAct?.completedExams ?? 0,
      completedGames: todayAct?.completedGames ?? 0,
      earnedXP: todayAct?.earnedXP ?? 0
    },
    week: {
      studyMinutes: sum('studyMinutes'),
      completedCards: sum('completedCards'),
      accuracy: sum('totalAnswers') ? Math.round((sum('correctAnswers') / sum('totalAnswers')) * 100) : null,
      earnedXP: sum('earnedXP'),
      activeDays: week.filter((d) => (d.studySeconds ?? 0) > 0 || (d.completedCards ?? 0) > 0 || (d.totalAnswers ?? 0) > 0).length
    },
    dueCards: due,
    openMistakes: mistakes,
    bookmarks,
    notes,
    continueReading: continueReading.filter(Boolean),
    lastExam,
    activeExam: active,
    hasAnyActivity: !!(user.lastActiveDate || lastReading.length || lastExam)
  };
}

// ---------------------------------------------------------------- reports
export async function progressReport(userId: string, rangeDays: number) {
  const today = dayKey();
  const from = addDays(today, -(rangeDays - 1));
  const uid = oid(userId);
  const [acts, heat, exams, games, reading, mistakes] = await Promise.all([
    DailyActivity.find({ userId, date: { $gte: from } }).sort({ date: 1 }).lean(),
    DailyActivity.find({ userId, date: { $gte: addDays(today, -364) } }).select('date studyMinutes completedCards totalAnswers').lean(),
    ExamAttempt.find({ userId, status: { $ne: 'in_progress' } }).sort({ submittedAt: 1 }).select('title percentage passed submittedAt topicBreakdown mode').limit(200).lean(),
    GameSession.aggregate([
      { $match: { userId: uid, status: 'finished' } },
      { $group: { _id: '$gameType', count: { $sum: 1 }, avgAccuracy: { $avg: '$accuracy' }, bestScore: { $max: '$score' }, totalXP: { $sum: '$earnedXP' } } }
    ]),
    ReadingProgress.find({ userId }).lean(),
    UserMistake.find({ userId, resolved: false }).sort({ wrongCount: -1, lastWrongAt: -1 }).limit(10).populate('questionId', 'questionText topicLabel sourceReference').lean()
  ]);
  const byDate = new Map(acts.map((a) => [a.date, a]));
  const daily = [];
  for (let i = 0; i < rangeDays; i++) {
    const d = addDays(from, i);
    const a = byDate.get(d);
    daily.push({
      date: d,
      studyMinutes: a?.studyMinutes ?? 0,
      completedCards: a?.completedCards ?? 0,
      correctAnswers: a?.correctAnswers ?? 0,
      totalAnswers: a?.totalAnswers ?? 0,
      earnedXP: a?.earnedXP ?? 0
    });
  }
  const topicMap = new Map<string, { label: string; category: string; total: number; correct: number }>();
  for (const e of exams) {
    for (const t of e.topicBreakdown ?? []) {
      const k = `${t.category}:${t.topicId ?? t.label}`;
      const cur = topicMap.get(k) ?? { label: t.label ?? '', category: t.category ?? '', total: 0, correct: 0 };
      cur.total += t.total ?? 0;
      cur.correct += t.correct ?? 0;
      topicMap.set(k, cur);
    }
  }
  const laws = await Law.find({ status: 'published' }).select('title slug').sort({ order: 1 }).lean();
  const topics = await HistoryTopic.find({ status: 'published' }).select('title slug program').sort({ program: 1, order: 1 }).lean();
  const rp = new Map(reading.map((r) => [String(r.contentId), r.progressPercentage]));
  return {
    rangeDays,
    daily,
    heatmap: heat.map((h) => ({ date: h.date, minutes: h.studyMinutes ?? 0, cards: h.completedCards ?? 0, answers: h.totalAnswers ?? 0 })),
    examTrend: exams.map((e) => ({ id: e._id, title: e.title, percentage: e.percentage, passed: e.passed, date: e.submittedAt, mode: e.mode })),
    games: games.map((g) => ({ gameType: g._id, count: g.count, avgAccuracy: Math.round((g.avgAccuracy ?? 0) * 10) / 10, bestScore: g.bestScore, totalXP: g.totalXP })),
    topicAccuracy: [...topicMap.values()].map((t) => ({ ...t, accuracy: t.total ? Math.round((t.correct / t.total) * 1000) / 10 : 0 })).sort((a, b) => a.accuracy - b.accuracy),
    lawLevels: laws.map((l) => ({ id: l._id, title: l.title, slug: l.slug, progress: rp.get(String(l._id)) ?? 0 })),
    historyLevels: topics.map((t) => ({ id: t._id, title: t.title, slug: t.slug, program: t.program, progress: rp.get(String(t._id)) ?? 0 })),
    mostMissed: mistakes.map((m) => ({ id: m._id, wrongCount: m.wrongCount, lastWrongAt: m.lastWrongAt, question: m.questionId }))
  };
}

// ---------------------------------------------------------------- recommendations
export async function recommendations(userId: string) {
  const out: { type: string; title: string; reason: string; link: string; priority: number }[] = [];
  const [due, mistakes, report] = await Promise.all([
    UserFlashcardProgress.countDocuments({ userId, nextReviewAt: { $lte: new Date() } }),
    UserMistake.aggregate([
      { $match: { userId: oid(userId), resolved: false } },
      { $group: { _id: { topicId: '$topicId', label: '$topicLabel', category: '$category' }, n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 3 }
    ]),
    progressReport(userId, 30)
  ]);
  if (due > 0) out.push({ type: 'flashcards', title: `${due} карт давтах хугацаа болсон`, reason: 'Давтан сэргээх хуваарийн дагуу', link: '/games/flashcards', priority: 1 });
  for (const m of mistakes) {
    out.push({ type: 'mistakes', title: `${m._id.label || 'Сэдэв'}: ${m.n} алдсан асуулт`, reason: 'Алдсан асуултаа дахин хийж бататгаарай', link: '/review', priority: 2 });
  }
  for (const t of report.topicAccuracy.filter((x) => x.total >= 3 && x.accuracy < 70).slice(0, 3)) {
    out.push({ type: 'weak_topic', title: `${t.label} — ${t.accuracy}% зөв`, reason: 'Шалгалтын дүнгээр сул сэдэв', link: '/exams/setup', priority: 3 });
  }
  const unreadLaw = report.lawLevels.find((l) => l.progress < 100);
  if (unreadLaw) out.push({ type: 'read_law', title: `${unreadLaw.title} (${unreadLaw.progress}%)`, reason: 'Уншиж дуусаагүй хууль', link: `/laws/${unreadLaw.slug}`, priority: 4 });
  const unreadTopic = report.historyLevels.find((t) => t.progress < 100 && t.program === 'core');
  if (unreadTopic) out.push({ type: 'read_history', title: `${unreadTopic.title} (${unreadTopic.progress}%)`, reason: 'Үндсэн хөтөлбөрийн сэдэв', link: `/history/${unreadTopic.slug}`, priority: 5 });
  return out.sort((a, b) => a.priority - b.priority);
}

// ---------------------------------------------------------------- study plans
export async function createStudyPlan(userId: string, days: 7 | 14 | 30) {
  await StudyPlan.updateMany({ userId, status: 'active' }, { $set: { status: 'cancelled' } });
  const laws = await Law.find({ status: 'published' }).sort({ order: 1 }).select('title slug currentVersionId').lean();
  const chapters: { law: (typeof laws)[number]; chapterNumber: string; chapterTitle: string; firstArticleId: string }[] = [];
  for (const l of laws) {
    const arts = await LawArticle.find({ versionId: l.currentVersionId, repealed: { $ne: true } }).select('chapterNumber chapterTitle order').sort({ order: 1 }).lean();
    const seen = new Set<string>();
    for (const a of arts) {
      const k = a.chapterNumber || a.chapterTitle || '_';
      if (seen.has(k)) continue;
      seen.add(k);
      chapters.push({ law: l, chapterNumber: a.chapterNumber ?? '', chapterTitle: a.chapterTitle ?? '', firstArticleId: String(a._id) });
    }
  }
  const topics = await HistoryTopic.find({ status: 'published' }).sort({ program: 1, order: 1 }).select('title slug program').lean();
  if (!chapters.length && !topics.length) throw badRequest('Төлөвлөгөө гаргах нийтлэгдсэн агуулга алга');
  const perDay = Math.max(1, Math.ceil(chapters.length / days));
  const start = dayKey();
  const items = [];
  let tIdx = 0;
  for (let d = 1; d <= days; d++) {
    const tasks: { key: string; type: string; label: string; link: string; targetId?: string; done: boolean }[] = [];
    for (const ch of chapters.slice((d - 1) * perDay, d * perDay)) {
      tasks.push({
        key: `read-${ch.firstArticleId}`,
        type: 'read_law',
        label: `${ch.law.title}: ${ch.chapterNumber ? `${ch.chapterNumber}-р бүлэг` : ''} ${ch.chapterTitle}`.trim(),
        link: `/laws/${ch.law.slug}?article=${ch.firstArticleId}`,
        targetId: String(ch.law._id),
        done: false
      });
    }
    if (topics.length && (d % 2 === 1 || days === 7)) {
      const t = topics[tIdx++ % topics.length];
      tasks.push({ key: `hist-${t._id}-${d}`, type: 'read_history', label: `Түүх: ${t.title}`, link: `/history/${t.slug}`, targetId: String(t._id), done: false });
    }
    tasks.push({ key: `cards-${d}`, type: 'flashcards', label: 'Өдрийн картын давтлага', link: '/games/flashcards', done: false });
    if (d % 3 === 0) tasks.push({ key: `game-${d}`, type: 'game', label: 'Он дараалал эсвэл нөхөх дасгал', link: '/games', done: false });
    if (d % 4 === 0) tasks.push({ key: `mistakes-${d}`, type: 'mistakes', label: 'Алдсан асуултын давтлага', link: '/review', done: false });
    if (d % 7 === 0 || d === days) tasks.push({ key: `exam-${d}`, type: 'exam', label: d === days ? 'Жишиг шалгалт (100 асуулт)' : 'Долоо хоногийн шалгалт', link: '/exams/setup', done: false });
    items.push({ day: d, date: addDays(start, d - 1), tasks });
  }
  return StudyPlan.create({ userId, days, startDate: start, status: 'active', items });
}

export async function setTaskDone(userId: string, planId: string, day: number, key: string, done: boolean) {
  const plan = await StudyPlan.findOne({ _id: planId, userId });
  if (!plan) throw notFound('Төлөвлөгөө олдсонгүй');
  const item = plan.items.find((i) => i.day === day);
  const task = item?.tasks.find((t) => t.key === key);
  if (!task) throw notFound('Даалгавар олдсонгүй');
  task.done = done;
  if (plan.items.every((i) => i.tasks.every((t) => t.done))) plan.status = 'completed';
  plan.markModified('items');
  await plan.save();
  return plan;
}
