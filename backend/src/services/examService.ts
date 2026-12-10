import { Types } from 'mongoose';
import { ExamAttempt, ExamTemplate, Question, UserMistake } from '../models/index.js';
import { badRequest, forbidden, notFound } from '../utils/http.js';
import { checkAnswer, isEmptyAnswer, type AnswerValue } from './answerCheck.js';
import { countAvailable, lockedQuestionIds, presentSnapshot, sampleQuestions, toSnapshot, type SelectionCriteria, type Snapshot } from './questionService.js';
import { recordActivity, XP } from './activityService.js';
import { recordOutcomes } from './mistakeService.js';

export const GRACE_SEC = 5;
export const GUEST_MAX_QUESTIONS = 20;

export interface ExamActor {
  userId?: string;
  guestKey?: string;
}

export interface ExamConfig {
  templateId?: string;
  title?: string;
  examType?: string;
  categories?: string[];
  topicIds?: string[];
  questionCount: number;
  duration: number; // минут, 0 = хугацаагүй
  difficulty?: string;
  questionTypes?: string[];
  skills?: string[];
  mode: 'practice' | 'exam';
  passingScore?: number;
}

interface Bucket {
  label: string;
  criteria: SelectionCriteria;
  count: number;
  /** Хүрэлцэхгүй бол дараагийн bucket нөхнө (adaptive) — дутагдал гэж мэдээлэхгүй. */
  optional?: boolean;
}

async function mistakeIds(userId: string) {
  const rows = await UserMistake.find({ userId, resolved: false }).sort({ lastWrongAt: -1 }).limit(500).select('questionId').lean();
  return rows.map((r) => r.questionId as Types.ObjectId);
}

/**
 * Хэрэглэгчийн сул талд төвлөрсөн шалгалт: ~40% алдсан асуулт, ~30% алдаа ихтэй сэдэв,
 * үлдсэнийг ерөнхий сангаас. Түүх байхгүй бол бүгд ерөнхий сангаас.
 */
async function adaptiveBuckets(base: SelectionCriteria, total: number, userId?: string): Promise<Bucket[]> {
  const buckets: Bucket[] = [];
  if (userId) {
    const ids = await mistakeIds(userId);
    if (ids.length) {
      buckets.push({ label: 'Алдсан асуулт', criteria: { ...base, includeIds: ids }, count: Math.round(total * 0.4), optional: true });
      const weak = await Question.aggregate<{ _id: Types.ObjectId }>([
        { $match: { _id: { $in: ids }, ...(base.categories?.length ? { category: { $in: base.categories } } : {}) } },
        { $group: { _id: '$topicId', n: { $sum: 1 } } },
        { $sort: { n: -1 } },
        { $limit: 3 }
      ]);
      if (weak.length) buckets.push({ label: 'Сул сэдэв', criteria: { ...base, topicIds: weak.map((w) => String(w._id)) }, count: Math.round(total * 0.3), optional: true });
    }
  }
  buckets.push({ label: 'Ерөнхий', criteria: base, count: total });
  return buckets;
}

/** Тохиргоонд тохирох асуултын тоо (боломжит дээд тоог харуулахад). */
export async function availability(config: Partial<ExamConfig>, actor: ExamActor) {
  const criteria: SelectionCriteria = {
    categories: config.categories,
    topicIds: config.topicIds,
    difficulty: config.difficulty,
    questionTypes: config.questionTypes,
    skills: config.skills
  };
  if (config.examType === 'mistakes') {
    if (!actor.userId) return { available: 0 };
    criteria.includeIds = await mistakeIds(actor.userId);
  }
  return { available: await countAvailable(criteria) };
}

export async function startExam(input: ExamConfig, actor: ExamActor) {
  if (!actor.userId && !actor.guestKey) throw badRequest('Зочин горимд X-Guest-Key шаардлагатай');
  let cfg = { ...input };
  let title = input.title?.trim() || 'Шалгалт';
  let buckets: Bucket[] = [];
  let templateId: Types.ObjectId | undefined;

  if (input.templateId) {
    const tpl = await ExamTemplate.findOne({ _id: input.templateId, isActive: true }).lean();
    if (!tpl) throw notFound('Шалгалтын загвар олдсонгүй');
    templateId = tpl._id;
    title = tpl.title;
    cfg = {
      ...cfg,
      examType: tpl.examType,
      categories: tpl.categories?.length ? tpl.categories : cfg.categories,
      topicIds: tpl.topicIds?.length ? tpl.topicIds.map(String) : cfg.topicIds,
      questionCount: tpl.questionCount,
      duration: input.mode === 'practice' ? 0 : tpl.duration,
      difficulty: tpl.difficulty,
      questionTypes: tpl.questionTypes?.length ? tpl.questionTypes : cfg.questionTypes,
      passingScore: tpl.passingScore
    };
    if (tpl.questionDistribution?.length) {
      buckets = tpl.questionDistribution.map((d) => ({
        label: d.label,
        count: d.count,
        criteria: {
          categories: d.category ? [d.category] : undefined,
          topicIds: d.topicIds?.length ? d.topicIds.map(String) : undefined,
          difficulty: tpl.difficulty,
          questionTypes: cfg.questionTypes
        }
      }));
    }
  }

  if (!actor.userId) {
    if (cfg.examType === 'mistakes') throw badRequest('Алдааны давтлага хийхийн тулд нэвтэрнэ үү');
    cfg.questionCount = Math.min(cfg.questionCount, GUEST_MAX_QUESTIONS);
  }

  if (!buckets.length) {
    const criteria: SelectionCriteria = {
      categories: cfg.categories,
      topicIds: cfg.topicIds,
      difficulty: cfg.difficulty,
      questionTypes: cfg.questionTypes,
      skills: cfg.skills
    };
    if (cfg.examType === 'adaptive') buckets = await adaptiveBuckets(criteria, cfg.questionCount, actor.userId);
    else {
      if (cfg.examType === 'mistakes' && actor.userId) criteria.includeIds = await mistakeIds(actor.userId);
      buckets = [{ label: 'Үндсэн', criteria, count: cfg.questionCount }];
    }
  }

  const picked: Record<string, unknown>[] = [];
  const shortages: { label: string; requested: number; available: number }[] = [];
  const locked = await lockedQuestionIds(actor);
  const adaptive = buckets.some((b) => b.optional);
  for (const b of buckets) {
    const excludeIds = [...locked, ...picked.map((p) => p._id as Types.ObjectId)];
    const want = adaptive ? Math.min(b.count, cfg.questionCount - picked.length) : b.count;
    if (want <= 0) continue;
    const rows = await sampleQuestions({ ...b.criteria, excludeIds }, want);
    if (rows.length < want && !b.optional) shortages.push({ label: b.label, requested: want, available: rows.length });
    picked.push(...rows);
  }
  if (!picked.length) throw badRequest('Сонгосон тохиргоонд тохирох баталгаажсан асуулт алга байна', { shortages });

  const isExam = cfg.mode === 'exam';
  const ordered = isExam ? picked.sort(() => Math.random() - 0.5) : picked;
  const snapshots = ordered.map((q) => toSnapshot(q as unknown as Parameters<typeof toSnapshot>[0], isExam));
  const timeLimitSec = Math.max(0, Math.round((cfg.duration ?? 0) * 60));
  const startedAt = new Date();

  const attempt = await ExamAttempt.create({
    userId: actor.userId,
    guestKey: actor.userId ? undefined : actor.guestKey,
    templateId,
    title,
    mode: cfg.mode,
    config: { ...cfg, requestedCount: cfg.questionCount, actualCount: snapshots.length, shortages },
    questionSnapshots: snapshots,
    answers: [],
    maxScore: snapshots.length,
    passingScore: cfg.passingScore ?? 80,
    timeLimitSec,
    startedAt,
    expiresAt: timeLimitSec ? new Date(startedAt.getTime() + timeLimitSec * 1000) : undefined,
    status: 'in_progress'
  });
  return { id: String(attempt._id), shortages, questionCount: snapshots.length };
}

async function loadOwned(id: string, actor: ExamActor) {
  if (!Types.ObjectId.isValid(id)) throw notFound('Шалгалт олдсонгүй');
  const attempt = await ExamAttempt.findById(id).select('+guestKey');
  if (!attempt) throw notFound('Шалгалт олдсонгүй');
  const owner = attempt.userId ? String(attempt.userId) === actor.userId : !!actor.guestKey && attempt.guestKey === actor.guestKey;
  if (!owner) throw forbidden('Энэ шалгалт танд хамааралгүй');
  return attempt;
}

type AttemptDoc = Awaited<ReturnType<typeof loadOwned>>;

function isExpired(a: AttemptDoc, now = Date.now()) {
  return !!a.expiresAt && now > a.expiresAt.getTime() + GRACE_SEC * 1000;
}

/** Хугацаа дууссан шалгалтыг автоматаар илгээнэ. */
async function ensureFresh(a: AttemptDoc) {
  if (a.status === 'in_progress' && isExpired(a)) await finalize(a, true);
  return a;
}

function view(a: AttemptDoc) {
  const done = a.status !== 'in_progress';
  const practice = a.mode === 'practice';
  const answers = new Map(a.answers.map((x) => [x.index, x]));
  const questions = a.questionSnapshots.map((s, i) => {
    const ans = answers.get(i);
    const revealThis = done || (practice && !!ans);
    const q = presentSnapshot(s as unknown as Snapshot, i, { reveal: revealThis, showHint: practice });
    if (ans) {
      q.answer = ans.value;
      if (done || practice) q.isCorrect = ans.isCorrect;
    }
    return q;
  });
  const now = Date.now();
  return {
    id: String(a._id),
    title: a.title,
    mode: a.mode,
    status: a.status,
    config: a.config,
    startedAt: a.startedAt,
    expiresAt: a.expiresAt,
    serverNow: new Date(now).toISOString(),
    remainingSec: a.expiresAt && !done ? Math.max(0, Math.round((a.expiresAt.getTime() - now) / 1000)) : null,
    timeLimitSec: a.timeLimitSec,
    questionCount: a.questionSnapshots.length,
    answeredCount: a.answers.filter((x) => !isEmptyAnswer(x.value as AnswerValue)).length,
    questions,
    ...(done ? resultSummary(a) : {})
  };
}

function resultSummary(a: AttemptDoc) {
  return {
    score: a.score,
    maxScore: a.maxScore,
    percentage: a.percentage,
    correctCount: a.correctCount,
    incorrectCount: a.incorrectCount,
    unansweredCount: a.unansweredCount,
    passingScore: a.passingScore,
    passed: a.passed,
    durationSec: a.durationSec,
    topicBreakdown: a.topicBreakdown,
    earnedXP: a.earnedXP,
    submittedAt: a.submittedAt,
    autoSubmitted: a.autoSubmitted
  };
}

export async function getAttempt(id: string, actor: ExamActor) {
  const a = await ensureFresh(await loadOwned(id, actor));
  return view(a);
}

export async function saveAnswer(id: string, index: number, value: AnswerValue, actor: ExamActor) {
  const a = await loadOwned(id, actor);
  await ensureFresh(a);
  if (a.status !== 'in_progress') throw badRequest('Шалгалт дууссан тул хариулт хадгалагдсангүй');
  if (!Number.isInteger(index) || index < 0 || index >= a.questionSnapshots.length) throw badRequest('Асуултын дугаар буруу');
  const snap = a.questionSnapshots[index] as unknown as Snapshot;
  if (a.mode === 'practice' && a.answers.some((x) => x.index === index)) {
    throw badRequest('Дадлагын горимд асуултад нэг л удаа хариулна');
  }
  const isCorrect = checkAnswer(snap, value);
  const existing = a.answers.find((x) => x.index === index);
  if (existing) {
    existing.value = value;
    existing.isCorrect = isCorrect;
    existing.answeredAt = new Date();
  } else {
    a.answers.push({ index, value, isCorrect, answeredAt: new Date() });
  }
  a.markModified('answers');
  await a.save();
  if (a.mode === 'practice') {
    return { saved: true, feedback: { isCorrect, ...presentSnapshot(snap, index, { reveal: true, showHint: true }) } };
  }
  return { saved: true };
}

async function finalize(a: AttemptDoc, auto: boolean) {
  const answers = new Map(a.answers.map((x) => [x.index, x]));
  let correct = 0;
  let unanswered = 0;
  const breakdown = new Map<string, { label: string; category: string; topicId?: unknown; total: number; correct: number }>();
  const outcomes = a.questionSnapshots.map((raw, i) => {
    const s = raw as unknown as Snapshot;
    const ans = answers.get(i);
    const answered = !!ans && !isEmptyAnswer(ans.value as AnswerValue);
    const ok = answered ? checkAnswer(s, ans!.value as AnswerValue) : false;
    if (ans) ans.isCorrect = ok;
    if (ok) correct++;
    if (!answered) unanswered++;
    const key = `${s.category}:${String(s.topicId ?? '')}`;
    const b = breakdown.get(key) ?? { label: s.topicLabel || s.category, category: s.category, topicId: s.topicId, total: 0, correct: 0 };
    b.total++;
    if (ok) b.correct++;
    breakdown.set(key, b);
    return { questionId: String(s.questionId), isCorrect: ok, answered, category: s.category, topicId: s.topicId, topicLabel: s.topicLabel };
  });
  const total = a.questionSnapshots.length;
  const now = new Date();
  const elapsed = Math.round((now.getTime() - a.startedAt.getTime()) / 1000);
  a.score = correct;
  a.maxScore = total;
  a.correctCount = correct;
  a.unansweredCount = unanswered;
  a.incorrectCount = total - correct - unanswered;
  a.percentage = total ? Math.round((correct / total) * 1000) / 10 : 0;
  a.passed = a.percentage >= (a.passingScore ?? 80);
  a.durationSec = a.timeLimitSec ? Math.min(elapsed, a.timeLimitSec) : elapsed;
  a.topicBreakdown = [...breakdown.values()] as typeof a.topicBreakdown;
  a.submittedAt = now;
  a.autoSubmitted = auto;
  a.status = auto ? 'expired' : 'submitted';
  a.earnedXP = a.userId ? correct * XP.examCorrect + (a.passed && a.mode === 'exam' ? XP.examPassBonus : 0) : 0;
  a.markModified('answers');
  await a.save();
  const userId = a.userId ? String(a.userId) : undefined;
  await recordOutcomes(userId, outcomes, 'exam');
  if (userId) {
    await recordActivity(userId, {
      completedExams: 1,
      correctAnswers: correct,
      totalAnswers: total - unanswered,
      earnedXP: a.earnedXP,
      studySeconds: a.durationSec
    });
  }
  return a;
}

export async function submitExam(id: string, actor: ExamActor) {
  const a = await loadOwned(id, actor);
  if (a.status === 'in_progress') await finalize(a, isExpired(a));
  return view(a);
}

/** Cron: хугацаа нь дууссан бүх шалгалтыг автоматаар илгээнэ. */
export async function expireOverdue() {
  const cutoff = new Date(Date.now() - GRACE_SEC * 1000);
  const overdue = await ExamAttempt.find({ status: 'in_progress', expiresAt: { $lt: cutoff } }).limit(200);
  for (const a of overdue) await finalize(a as AttemptDoc, true);
  return overdue.length;
}

export async function listAttempts(userId: string, page: { skip: number; limit: number }) {
  const filter = { userId, status: { $ne: 'in_progress' } };
  const [items, total] = await Promise.all([
    ExamAttempt.find(filter)
      .sort({ submittedAt: -1 })
      .skip(page.skip)
      .limit(page.limit)
      .select('title mode score maxScore percentage passed passingScore durationSec submittedAt status autoSubmitted correctCount incorrectCount unansweredCount')
      .lean(),
    ExamAttempt.countDocuments(filter)
  ]);
  return { items, total };
}

export async function activeAttempt(actor: ExamActor) {
  const owner = actor.userId ? { userId: actor.userId } : actor.guestKey ? { guestKey: actor.guestKey, userId: null } : null;
  if (!owner) return null;
  const a = await ExamAttempt.findOne({ ...owner, status: 'in_progress' }).select('+guestKey').sort({ startedAt: -1 });
  if (!a) return null;
  await ensureFresh(a as AttemptDoc);
  if (a.status !== 'in_progress') return null;
  return {
    id: String(a._id),
    title: a.title,
    mode: a.mode,
    expiresAt: a.expiresAt,
    remainingSec: a.expiresAt ? Math.max(0, Math.round((a.expiresAt.getTime() - Date.now()) / 1000)) : null,
    questionCount: a.questionSnapshots.length,
    answeredCount: a.answers.filter((x) => !isEmptyAnswer(x.value as AnswerValue)).length
  };
}

export async function getFullResult(id: string, actor: ExamActor) {
  const a = await ensureFresh(await loadOwned(id, actor));
  if (a.status === 'in_progress') throw badRequest('Шалгалт дуусаагүй байна');
  return a;
}
