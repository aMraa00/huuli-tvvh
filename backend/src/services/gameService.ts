import { Types } from 'mongoose';
import { GameSession, HistoryEvent, Question } from '../models/index.js';
import { badRequest, forbidden, notFound } from '../utils/http.js';
import { normalizeText, shuffle } from '../utils/text.js';
import { checkAnswer, type AnswerValue } from './answerCheck.js';
import { lockedQuestionIds, publicQuestionFilter } from './questionService.js';
import { recordActivity, XP } from './activityService.js';
import { recordOutcomes } from './mistakeService.js';

export type GameType = 'matching' | 'timeline' | 'fill_blank' | 'quiz';
type Difficulty = 'easy' | 'medium' | 'hard';

export interface GameActor {
  userId?: string;
  guestKey?: string;
}

export interface GameConfig {
  gameType: GameType;
  category: 'law' | 'history' | 'intelligence_history' | 'it' | 'mixed';
  topicId?: string;
  difficulty: Difficulty;
  count?: number;
  mode?: 'choices' | 'typing';
  /** quiz: асуултын дэд төрөл (shortcut, shortcut_keys, formula_result, icon ...) */
  skills?: string[];
}

/** Нэг асуулт нэг хариулттай (давтан хариулахыг хориглоно) тоглоомууд. */
const ONE_SHOT: GameType[] = ['fill_blank', 'quiz'];

const MATCH_PAIRS: Record<Difficulty, number> = { easy: 4, medium: 6, hard: 8 };
const TIMELINE_SIZE: Record<Difficulty, number> = { easy: 4, medium: 6, hard: 9 };

function baseFilter(cfg: Pick<GameConfig, 'category' | 'topicId'>, exclude: Types.ObjectId[] = []) {
  const extra: Record<string, unknown> = {};
  // «Холимог» нь хууль/түүхийн үндсэн хичээлүүд; IT модулийг зөвхөн тусгайлан сонгоход оруулна.
  extra.category = cfg.category === 'mixed' ? { $in: ['law', 'history', 'intelligence_history'] } : cfg.category;
  if (cfg.topicId) extra.topicId = new Types.ObjectId(cfg.topicId);
  if (exclude.length) extra._id = { $nin: exclude };
  return extra;
}

// ---------------------------------------------------------------- items
async function buildMatching(cfg: GameConfig, locked: Types.ObjectId[]) {
  const n = Math.min(8, Math.max(4, cfg.count ?? MATCH_PAIRS[cfg.difficulty]));
  const qs = await Question.aggregate([{ $match: publicQuestionFilter({ ...baseFilter(cfg, locked), questionType: 'matching' }) }, { $sample: { size: 40 } }]);
  const pairs: { key: string; questionId: Types.ObjectId; left: string; right: string }[] = [];
  const seenL = new Set<string>();
  const seenR = new Set<string>();
  for (const q of qs) {
    for (const p of shuffle(q.pairs as { id: string; left: string; right: string }[])) {
      const l = normalizeText(p.left);
      const r = normalizeText(p.right);
      if (seenL.has(l) || seenR.has(r)) continue;
      seenL.add(l);
      seenR.add(r);
      pairs.push({ key: `${q._id}:${p.id}`, questionId: q._id, left: p.left, right: p.right });
      if (pairs.length >= n) break;
    }
    if (pairs.length >= n) break;
  }
  if (pairs.length < 3) throw badRequest('Энэ сонголтоор хослуулах тоглоомд хүрэлцэх баталгаажсан өгөгдөл алга');
  return {
    items: pairs.map((p) => ({ key: p.key, questionId: p.questionId })),
    payload: {
      left: pairs.map((p) => ({ key: p.key, text: p.left })),
      right: shuffle(pairs.map((p) => ({ key: p.key, text: p.right })))
    }
  };
}

async function buildFillBlank(cfg: GameConfig, locked: Types.ObjectId[]) {
  const n = Math.min(20, Math.max(3, cfg.count ?? 10));
  const extra: Record<string, unknown> = { ...baseFilter(cfg, locked), questionType: 'fill_blank' };
  if (cfg.difficulty) extra.difficulty = cfg.difficulty;
  let qs = await Question.aggregate([{ $match: publicQuestionFilter(extra) }, { $sample: { size: n } }]);
  if (qs.length < n) {
    // Тухайн түвшинд дутвал бусад түвшнээс нөхнө.
    delete extra.difficulty;
    const more = await Question.aggregate([{ $match: publicQuestionFilter({ ...extra, _id: { $nin: [...locked, ...qs.map((q) => q._id)] } }) }, { $sample: { size: n - qs.length } }]);
    qs = [...qs, ...more];
  }
  if (!qs.length) throw badRequest('Энэ сонголтоор нөхөх дасгалд хүрэлцэх баталгаажсан асуулт алга');
  return {
    items: qs.map((q) => ({ key: String(q._id), questionId: q._id })),
    payload: {
      questions: qs.map((q) => ({
        key: String(q._id),
        questionText: q.questionText,
        blankContext: q.blankContext,
        options: cfg.mode === 'typing' ? undefined : q.options?.map((o: { id: string; text: string }) => ({ id: o.id, text: o.text })),
        hint: q.hint ?? null,
        topicLabel: q.topicLabel,
        category: q.category,
        difficulty: q.difficulty
      }))
    }
  };
}

/** Сонголт/бичих/товчлол оруулах асуултын тоглоом. Хариуг клиент рүү илгээхгүй, сервер шалгана. */
async function buildQuiz(cfg: GameConfig, locked: Types.ObjectId[]) {
  const n = Math.min(30, Math.max(5, cfg.count ?? 10));
  const extra: Record<string, unknown> = { ...baseFilter(cfg, locked), questionType: { $in: ['single_choice', 'true_false', 'short_answer'] } };
  if (cfg.skills?.length) extra.skill = { $in: cfg.skills };
  const qs = await Question.aggregate([{ $match: publicQuestionFilter(extra) }, { $sample: { size: n } }]);
  if (qs.length < 3) throw badRequest('Энэ сонголтоор тоглоомд хүрэлцэх баталгаажсан асуулт алга');
  return {
    items: qs.map((q) => ({ key: String(q._id), questionId: q._id })),
    payload: {
      questions: qs.map((q) => ({
        key: String(q._id),
        questionType: q.questionType,
        questionText: q.questionText,
        options: q.options?.map((o: { id: string; text: string }) => ({ id: o.id, text: o.text })),
        skill: q.skill ?? null,
        media: q.media ?? null,
        topicId: String(q.topicId),
        topicLabel: q.topicLabel,
        difficulty: q.difficulty
      }))
    }
  };
}

async function buildTimeline(cfg: GameConfig) {
  const n = Math.min(10, Math.max(4, cfg.count ?? TIMELINE_SIZE[cfg.difficulty]));
  const filter: Record<string, unknown> = { status: 'published', verificationStatus: 'verified', eventDate: { $ne: null } };
  if (cfg.category === 'history' || cfg.category === 'intelligence_history') filter.category = cfg.category;
  if (cfg.topicId) filter.topicId = new Types.ObjectId(cfg.topicId);
  const all = await HistoryEvent.find(filter).select('title dateLabel eventDate').lean();
  const byDate = new Map<string, (typeof all)[number]>();
  for (const e of shuffle(all)) if (!byDate.has(e.dateLabel)) byDate.set(e.dateLabel, e);
  const picked = [...byDate.values()].slice(0, n);
  if (picked.length < 3) throw badRequest('Он дараалал тоглоомд хүрэлцэх баталгаажсан үйл явдал алга');
  return {
    items: picked.map((e) => ({ key: String(e._id), eventId: e._id })),
    payload: { events: shuffle(picked.map((e) => ({ key: String(e._id), title: e.title }))) }
  };
}

export async function startGame(cfg: GameConfig, actor: GameActor) {
  if (!actor.userId && !actor.guestKey) throw badRequest('Зочин горимд X-Guest-Key шаардлагатай');
  const locked = cfg.gameType === 'timeline' ? [] : await lockedQuestionIds(actor);
  const built =
    cfg.gameType === 'matching'
      ? await buildMatching(cfg, locked)
      : cfg.gameType === 'fill_blank'
        ? await buildFillBlank(cfg, locked)
        : cfg.gameType === 'quiz'
          ? await buildQuiz(cfg, locked)
          : await buildTimeline(cfg);
  const session = await GameSession.create({
    userId: actor.userId,
    guestKey: actor.userId ? undefined : actor.guestKey,
    gameType: cfg.gameType,
    category: cfg.category,
    difficulty: cfg.difficulty,
    topicId: cfg.topicId,
    skills: cfg.skills ?? [],
    items: built.items,
    answers: [],
    status: 'active'
  });
  return { id: String(session._id), gameType: cfg.gameType, difficulty: cfg.difficulty, ...built.payload };
}

async function loadSession(id: string, actor: GameActor) {
  if (!Types.ObjectId.isValid(id)) throw notFound('Тоглоом олдсонгүй');
  const s = await GameSession.findById(id).select('+guestKey');
  if (!s) throw notFound('Тоглоом олдсонгүй');
  const owner = s.userId ? String(s.userId) === actor.userId : !!actor.guestKey && s.guestKey === actor.guestKey;
  if (!owner) throw forbidden();
  return s;
}

// ---------------------------------------------------------------- checking
interface Judged {
  isCorrect: boolean;
  feedback: Record<string, unknown>;
  questionId?: string;
}

async function judge(gameType: GameType, items: { key?: string | null; questionId?: unknown; eventId?: unknown }[], key: string, value: AnswerValue): Promise<Judged> {
  if (gameType === 'matching') {
    const item = items.find((i) => i.key === key);
    if (!item) throw badRequest('Тоглоомын элемент олдсонгүй');
    const [qid, pairId] = key.split(':');
    const q = await Question.findById(qid).select('pairs explanation sourceReference').lean();
    const pair = q?.pairs?.find((p) => p.id === pairId);
    const isCorrect = value === key;
    return {
      isCorrect,
      questionId: qid,
      feedback: { correctKey: key, explanation: pair ? `${pair.left} — ${pair.right}` : '', sourceReference: q?.sourceReference }
    };
  }
  if (gameType === 'fill_blank') {
    const item = items.find((i) => i.key === key);
    if (!item) throw badRequest('Тоглоомын элемент олдсонгүй');
    const q = await Question.findById(key).lean();
    if (!q) throw notFound('Асуулт олдсонгүй');
    // Сонголттой горимд клиент сонгосон сонголтын текстийг илгээнэ; бичих горимтой ижил шалгалт хийнэ.
    const isCorrect = checkAnswer(q as never, value);
    return {
      isCorrect,
      questionId: key,
      feedback: {
        correctAnswer: q.correctAnswer,
        correctOptionId: q.options?.find((o) => normalizeText(o.text) === normalizeText(String(q.correctAnswer)))?.id ?? null,
        explanation: q.explanation,
        sourceReference: q.sourceReference
      }
    };
  }
  if (gameType === 'quiz') {
    if (!items.some((i) => i.key === key)) throw badRequest('Тоглоомын элемент олдсонгүй');
    const q = await Question.findById(key).lean();
    if (!q) throw notFound('Асуулт олдсонгүй');
    const isCorrect = checkAnswer(q as never, value);
    return {
      isCorrect,
      questionId: key,
      feedback: {
        correctAnswer: q.correctAnswer,
        correctText: q.questionType === 'single_choice' ? (q.options?.find((o) => o.id === q.correctAnswer)?.text ?? null) : String(q.correctAnswer),
        explanation: q.explanation,
        sourceReference: q.sourceReference,
        topicId: String(q.topicId)
      }
    };
  }
  // timeline: key === 'order', value = eventId[]
  if (!Array.isArray(value)) throw badRequest('Дарааллыг массив хэлбэрээр илгээнэ үү');
  const ids = items.map((i) => String(i.eventId ?? i.key));
  if (value.length !== ids.length || !value.every((v) => ids.includes(String(v)))) throw badRequest('Үйл явдлын жагсаалт таарахгүй байна');
  const events = await HistoryEvent.find({ _id: { $in: ids } }).select('title dateLabel eventDate slug sources').lean();
  const correct = [...events].sort((a, b) => new Date(a.eventDate!).getTime() - new Date(b.eventDate!).getTime());
  const correctOrder = correct.map((e) => String(e._id));
  const positions = value.map((v, i) => String(v) === correctOrder[i]);
  return {
    isCorrect: positions.every(Boolean),
    feedback: {
      positions,
      correctPositions: positions.filter(Boolean).length,
      correctOrder: correct.map((e) => ({ key: String(e._id), title: e.title, dateLabel: e.dateLabel, slug: e.slug, source: e.sources?.[0] ?? null }))
    }
  };
}

export async function answerGame(id: string, key: string, value: AnswerValue, hintUsed: boolean, actor: GameActor) {
  const s = await loadSession(id, actor);
  if (s.status !== 'active') throw badRequest('Тоглоом дууссан байна');
  if (ONE_SHOT.includes(s.gameType as GameType) && s.answers.some((a) => a.key === key)) throw badRequest('Энэ асуултад аль хэдийн хариулсан');
  if (s.gameType === 'timeline' && s.answers.length) throw badRequest('Дарааллыг аль хэдийн илгээсэн');
  if (s.gameType === 'matching' && s.answers.some((a) => a.key === key && a.isCorrect)) throw badRequest('Энэ хос аль хэдийн зөв холбогдсон');
  const j = await judge(s.gameType as GameType, s.items, key, value);
  s.answers.push({ key, value: s.gameType === 'timeline' ? { order: value, ...j.feedback } : value, isCorrect: j.isCorrect, answeredAt: new Date() });
  if (hintUsed) s.hintsUsed = (s.hintsUsed ?? 0) + 1;
  await s.save();
  return { isCorrect: j.isCorrect, ...j.feedback };
}

function score(gameType: string, answers: { key?: string | null; isCorrect?: boolean | null; value?: unknown }[], items: unknown[], hints: number) {
  let correct = 0;
  let incorrect = 0;
  let streak = 0;
  let best = 0;
  if (gameType === 'timeline') {
    const fb = (answers[0]?.value ?? {}) as { correctPositions?: number };
    correct = fb.correctPositions ?? 0;
    incorrect = items.length - correct;
    best = correct;
  } else {
    for (const a of answers) {
      if (a.isCorrect) {
        correct++;
        streak++;
        best = Math.max(best, streak);
      } else {
        incorrect++;
        streak = 0;
      }
    }
  }
  const raw = gameType === 'matching' ? correct * 10 - incorrect * 2 : correct * 10;
  const total = Math.max(0, raw - hints * 3);
  const accuracy = correct + incorrect ? Math.round((correct / (correct + incorrect)) * 1000) / 10 : 0;
  return { correct, incorrect, best, total, accuracy };
}

async function finalizeSession(s: Awaited<ReturnType<typeof loadSession>>, durationSec: number) {
  const r = score(s.gameType, s.answers, s.items, s.hintsUsed ?? 0);
  s.correctCount = r.correct;
  s.incorrectCount = r.incorrect;
  s.bestStreak = r.best;
  s.score = r.total;
  s.accuracy = r.accuracy;
  s.duration = durationSec;
  s.earnedXP = s.userId ? r.correct * XP.gameCorrect : 0;
  s.status = 'finished';
  s.finishedAt = new Date();
  await s.save();

  // Алдсан асуултыг давтлагын жагсаалтад нэмнэ (matching: тухайн асуултын аль нэг хос алдсан бол).
  const outcomes = new Map<string, { isCorrect: boolean }>();
  if (s.gameType !== 'timeline') {
    for (const a of s.answers) {
      const qid = String(a.key).split(':')[0];
      const prev = outcomes.get(qid);
      outcomes.set(qid, { isCorrect: (prev?.isCorrect ?? true) && !!a.isCorrect });
    }
  }
  const userId = s.userId ? String(s.userId) : undefined;
  if (outcomes.size) {
    const qs = await Question.find({ _id: { $in: [...outcomes.keys()] } }).select('category topicId topicLabel').lean();
    await recordOutcomes(
      userId,
      qs.map((q) => ({ questionId: String(q._id), isCorrect: outcomes.get(String(q._id))!.isCorrect, answered: true, category: q.category, topicId: q.topicId, topicLabel: q.topicLabel })),
      'game'
    );
  }
  if (userId) {
    await recordActivity(userId, {
      completedGames: 1,
      correctAnswers: r.correct,
      totalAnswers: r.correct + r.incorrect,
      earnedXP: s.earnedXP,
      studySeconds: durationSec
    });
  }
  return s;
}

async function missedItems(s: Awaited<ReturnType<typeof loadSession>>) {
  if (s.gameType === 'timeline') return [];
  const wrongKeys = [...new Set(s.answers.filter((a) => !a.isCorrect).map((a) => String(a.key).split(':')[0]))];
  const answeredKeys = new Set(s.answers.map((a) => String(a.key)));
  const unanswered = ONE_SHOT.includes(s.gameType as GameType) ? s.items.filter((i) => !answeredKeys.has(String(i.key))).map((i) => String(i.key)) : [];
  const ids = [...new Set([...wrongKeys, ...unanswered])];
  const qs = await Question.find({ _id: { $in: ids } })
    .select('questionText questionType blankContext correctAnswer explanation sourceReference topicId topicLabel pairs options skill media')
    .lean();
  return qs;
}

export function sessionView(s: Awaited<ReturnType<typeof loadSession>>) {
  return {
    id: String(s._id),
    gameType: s.gameType,
    category: s.category,
    difficulty: s.difficulty,
    skills: s.skills ?? [],
    status: s.status,
    score: s.score,
    accuracy: s.accuracy,
    correctCount: s.correctCount,
    incorrectCount: s.incorrectCount,
    bestStreak: s.bestStreak,
    hintsUsed: s.hintsUsed,
    duration: s.duration,
    earnedXP: s.earnedXP,
    finishedAt: s.finishedAt,
    itemCount: s.items.length
  };
}

export async function finishGame(id: string, durationSec: number | undefined, actor: GameActor) {
  const s = await loadSession(id, actor);
  if (s.status === 'active') {
    const elapsed = Math.round((Date.now() - s.createdAt.getTime()) / 1000);
    await finalizeSession(s, Math.min(durationSec ?? elapsed, elapsed));
  }
  return { ...sessionView(s), missed: await missedItems(s) };
}

/** Offline тоглосон тоглоомыг серверт дахин шалгаж хадгална (клиентийн оноонд итгэхгүй). */
export async function syncOfflineGame(
  input: { clientId: string; gameType: GameType; category: GameConfig['category']; difficulty: Difficulty; durationSec: number; answers: { key: string; value: AnswerValue; hintUsed?: boolean }[] },
  userId: string
) {
  const existing = await GameSession.findOne({ userId, clientId: input.clientId });
  if (existing) return { ...sessionView(existing), duplicate: true };
  let items: { key: string; questionId?: Types.ObjectId; eventId?: Types.ObjectId }[];
  if (input.gameType === 'timeline') {
    const order = input.answers[0]?.value;
    if (!Array.isArray(order) || order.some((x) => !Types.ObjectId.isValid(String(x)))) throw badRequest('Дараалал буруу');
    items = order.map((id) => ({ key: String(id), eventId: new Types.ObjectId(String(id)) }));
  } else {
    items = [...new Set(input.answers.map((a) => a.key))].map((k) => {
      const qid = k.split(':')[0];
      if (!Types.ObjectId.isValid(qid)) throw badRequest('Асуултын түлхүүр буруу');
      return { key: k, questionId: new Types.ObjectId(qid) };
    });
  }
  const s = await GameSession.create({
    userId,
    gameType: input.gameType,
    category: input.category,
    difficulty: input.difficulty,
    items,
    answers: [],
    offline: true,
    clientId: input.clientId,
    status: 'active'
  });
  let hints = 0;
  for (const a of input.answers) {
    const j = await judge(input.gameType, items, a.key, a.value);
    s.answers.push({ key: a.key, value: input.gameType === 'timeline' ? { order: a.value, ...j.feedback } : a.value, isCorrect: j.isCorrect, answeredAt: new Date() });
    if (a.hintUsed) hints++;
  }
  s.hintsUsed = hints;
  await finalizeSession(s as Awaited<ReturnType<typeof loadSession>>, input.durationSec);
  return sessionView(s as Awaited<ReturnType<typeof loadSession>>);
}

export async function listGames(userId: string, limit = 20) {
  const rows = await GameSession.find({ userId, status: 'finished' }).sort({ finishedAt: -1 }).limit(limit).lean();
  return rows.map((s) => sessionView(s as never));
}
