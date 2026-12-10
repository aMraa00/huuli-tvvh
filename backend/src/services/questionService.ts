import { Types, type PipelineStage } from 'mongoose';
import { ExamAttempt, Question } from '../models/index.js';
import { shuffle } from '../utils/text.js';

export const PUBLIC_VERIFICATION = ['verified', 'auto_derived'] as const;

/** Хэрэглэгчид харагдах асуултын шүүлтүүр: зөвхөн нийтлэгдсэн, баталгаажсан/албан эхээс үүсгэсэн, mock биш. */
export function publicQuestionFilter(extra: Record<string, unknown> = {}) {
  return { status: 'published', verificationStatus: { $in: [...PUBLIC_VERIFICATION] }, isMock: false, ...extra };
}

export interface SelectionCriteria {
  categories?: string[];
  topicIds?: string[];
  difficulty?: string;
  questionTypes?: string[];
  skills?: string[];
  excludeIds?: Types.ObjectId[];
  includeIds?: Types.ObjectId[];
}

export function buildMatch(c: SelectionCriteria) {
  const extra: Record<string, unknown> = {};
  if (c.skills?.length) extra.skill = { $in: c.skills };
  if (c.categories?.length) extra.category = { $in: c.categories };
  if (c.topicIds?.length) extra.topicId = { $in: c.topicIds.map((id) => new Types.ObjectId(id)) };
  if (c.difficulty && c.difficulty !== 'mixed') extra.difficulty = c.difficulty;
  if (c.questionTypes?.length) extra.questionType = { $in: c.questionTypes };
  if (c.includeIds) extra._id = { $in: c.includeIds };
  if (c.excludeIds?.length) extra._id = { ...(extra._id as object), $nin: c.excludeIds };
  return publicQuestionFilter(extra);
}

/**
 * Хэрэглэгчийн дуусаагүй "шалгалт" горимын оролдлогод орсон асуултууд. Эдгээрийг
 * тоглоом, дадлагад сонгохгүй — эс тэгвээс шалгалт дуусахаас өмнө хариу нь задарна.
 */
export async function lockedQuestionIds(actor: { userId?: string; guestKey?: string }): Promise<Types.ObjectId[]> {
  const owner = actor.userId ? { userId: actor.userId } : actor.guestKey ? { guestKey: actor.guestKey } : null;
  if (!owner) return [];
  const rows = await ExamAttempt.find({ ...owner, status: 'in_progress', mode: 'exam' }).select('questionSnapshots.questionId').lean();
  return rows.flatMap((r) => (r.questionSnapshots ?? []).map((s) => s.questionId as Types.ObjectId)).filter(Boolean);
}

export async function countAvailable(c: SelectionCriteria) {
  return Question.countDocuments(buildMatch(c));
}

export async function sampleQuestions(c: SelectionCriteria, size: number) {
  if (size <= 0) return [];
  const pipeline: PipelineStage[] = [{ $match: buildMatch(c) }, { $sample: { size } }];
  return Question.aggregate(pipeline);
}

type AnyQuestion = {
  _id: Types.ObjectId | string;
  questionType: string;
  questionText: string;
  options?: { id: string; text: string; meta?: string | null }[];
  pairs?: { id: string; left?: string | null; right?: string | null }[];
  correctAnswer: unknown;
  acceptedAnswers?: string[];
  blankContext?: { before?: string | null; after?: string | null } | null;
  hint?: string | null;
  explanation: string;
  sourceReference?: unknown;
  lawVersionId?: unknown;
  category: string;
  topicId?: unknown;
  topicLabel?: string | null;
  difficulty?: string | null;
  provenance?: string | null;
  skill?: string | null;
  media?: { table?: string[][] | null; icon?: string | null } | null;
};

/** Шалгалтын агшин зургийг (snapshot) үүсгэнэ: сонголтын дарааллыг нэг удаа холиод хадгална. */
export function toSnapshot(q: AnyQuestion, shuffleOptions: boolean) {
  let options = q.options ?? [];
  if (q.questionType === 'ordering') options = shuffleUntilDifferent(options);
  else if (shuffleOptions && (q.questionType === 'single_choice' || q.questionType === 'multiple_choice')) options = shuffle(options);
  const pairs = q.pairs ?? [];
  const rightOrder = q.questionType === 'matching' ? shuffleUntilDifferent(pairs).map((p) => p.id) : [];
  return {
    questionId: q._id,
    questionType: q.questionType,
    questionText: q.questionText,
    options,
    pairs,
    rightOrder,
    blankContext: q.blankContext ?? undefined,
    hint: q.hint ?? undefined,
    correctAnswer: q.correctAnswer,
    acceptedAnswers: q.acceptedAnswers ?? [],
    explanation: q.explanation,
    sourceReference: q.sourceReference,
    lawVersionId: q.lawVersionId,
    category: q.category,
    topicId: q.topicId,
    topicLabel: q.topicLabel ?? '',
    difficulty: q.difficulty ?? 'medium',
    provenance: q.provenance ?? undefined,
    skill: q.skill ?? undefined,
    media: q.media?.table?.length || q.media?.icon ? { table: q.media.table ?? [], icon: q.media.icon ?? undefined } : undefined
  };
}

function shuffleUntilDifferent<T>(items: T[]): T[] {
  if (items.length < 2) return [...items];
  for (let i = 0; i < 6; i++) {
    const s = shuffle(items);
    if (s.some((x, idx) => x !== items[idx])) return s;
  }
  return [...items].reverse();
}

export type Snapshot = ReturnType<typeof toSnapshot>;

/**
 * Хэрэглэгч рүү илгээх хэлбэр. reveal=false үед зөв хариулт, тайлбар, meta (он гэх мэт)
 * болон зөв дарааллыг илрүүлэх мэдээлэл агуулахгүй.
 */
export function presentSnapshot(s: Snapshot | Record<string, unknown>, index: number, opts: { reveal: boolean; showHint: boolean }) {
  const snap = s as Snapshot;
  const base: Record<string, unknown> = {
    index,
    questionId: String(snap.questionId),
    questionType: snap.questionType,
    questionText: snap.questionText,
    category: snap.category,
    topicLabel: snap.topicLabel,
    difficulty: snap.difficulty,
    options: (snap.options ?? []).map((o) => (opts.reveal ? { id: o.id, text: o.text, meta: o.meta } : { id: o.id, text: o.text })),
    blankContext: snap.blankContext
  };
  if (snap.provenance) base.provenance = snap.provenance;
  if (snap.skill) base.skill = snap.skill;
  if (snap.media && (snap.media.table?.length || snap.media.icon)) base.media = snap.media;
  if (snap.questionType === 'matching') {
    const byId = new Map((snap.pairs ?? []).map((p) => [p.id, p]));
    base.left = (snap.pairs ?? []).map((p) => ({ id: p.id, text: p.left }));
    base.right = (snap.rightOrder ?? []).map((id) => ({ id, text: byId.get(id)?.right ?? '' }));
  }
  if (opts.showHint && snap.hint) base.hint = snap.hint;
  if (opts.reveal) {
    base.correctAnswer = snap.correctAnswer;
    base.acceptedAnswers = snap.acceptedAnswers;
    base.explanation = snap.explanation;
    base.sourceReference = snap.sourceReference;
    if (snap.questionType === 'matching') base.pairs = snap.pairs;
  }
  return base;
}

/** Зөв хариултыг хүнд ойлгомжтой текст болгоно (үр дүнгийн хуудас, PDF). */
export function describeCorrect(s: Snapshot | Record<string, unknown>): string {
  const snap = s as Snapshot;
  const opt = (id: unknown) => snap.options?.find((o) => o.id === id)?.text ?? String(id);
  switch (snap.questionType) {
    case 'single_choice':
      return opt(snap.correctAnswer);
    case 'multiple_choice':
      return (snap.correctAnswer as string[]).map(opt).join('; ');
    case 'true_false':
      return snap.correctAnswer ? 'Үнэн' : 'Худал';
    case 'ordering':
      return (snap.correctAnswer as string[]).map(opt).join(' → ');
    case 'matching':
      return (snap.pairs ?? []).map((p) => `${p.left} — ${p.right}`).join('; ');
    default:
      return String(snap.correctAnswer);
  }
}

export function describeGiven(s: Snapshot | Record<string, unknown>, value: unknown): string {
  const snap = s as Snapshot;
  if (value === null || value === undefined || value === '') return '—';
  const opt = (id: unknown) => snap.options?.find((o) => o.id === id)?.text ?? String(id);
  switch (snap.questionType) {
    case 'single_choice':
      return opt(value);
    case 'multiple_choice':
      return Array.isArray(value) ? value.map(opt).join('; ') : '—';
    case 'true_false':
      return value === true || value === 'true' ? 'Үнэн' : 'Худал';
    case 'ordering':
      return Array.isArray(value) ? value.map(opt).join(' → ') : '—';
    case 'matching': {
      if (typeof value !== 'object') return '—';
      const byId = new Map((snap.pairs ?? []).map((p) => [p.id, p]));
      return Object.entries(value as Record<string, string>)
        .map(([l, r]) => `${byId.get(l)?.left ?? l} — ${byId.get(r)?.right ?? r}`)
        .join('; ');
    }
    default:
      return String(value);
  }
}
