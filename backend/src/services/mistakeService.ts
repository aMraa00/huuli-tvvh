import { Question, UserMistake } from '../models/index.js';

export interface AnswerOutcome {
  questionId: string;
  isCorrect: boolean;
  answered: boolean;
  category?: string | null;
  topicId?: unknown;
  topicLabel?: string | null;
}

/**
 * Алдааг бүртгэнэ: буруу/хариулаагүй бол алдааны жагсаалтад нэмнэ,
 * зөв хариулбал дараалсан 2 зөв хариултын дараа шийдэгдсэн гэж тэмдэглэнэ.
 * Мөн асуултын нийт статистикийг шинэчилнэ.
 */
export async function recordOutcomes(userId: string | undefined, outcomes: AnswerOutcome[], source: 'exam' | 'game') {
  const answered = outcomes.filter((o) => o.answered);
  if (answered.length) {
    await Question.bulkWrite(
      answered.map((o) => ({
        updateOne: {
          filter: { _id: o.questionId },
          update: { $inc: { 'stats.attempts': 1, 'stats.correct': o.isCorrect ? 1 : 0 } }
        }
      }))
    );
  }
  if (!userId) return;
  const ops = [];
  for (const o of outcomes) {
    if (!o.isCorrect) {
      ops.push({
        updateOne: {
          filter: { userId, questionId: o.questionId },
          update: {
            $inc: { wrongCount: 1 },
            $set: {
              resolved: false,
              correctStreak: 0,
              lastWrongAt: new Date(),
              lastSource: source,
              category: o.category,
              topicId: o.topicId,
              topicLabel: o.topicLabel
            }
          },
          upsert: true
        }
      });
    }
  }
  if (ops.length) await UserMistake.bulkWrite(ops as Parameters<typeof UserMistake.bulkWrite>[0]);
  const correctIds = outcomes.filter((o) => o.isCorrect).map((o) => o.questionId);
  if (correctIds.length) {
    await UserMistake.updateMany({ userId, questionId: { $in: correctIds }, resolved: false }, { $inc: { correctStreak: 1 } });
    await UserMistake.updateMany({ userId, questionId: { $in: correctIds }, correctStreak: { $gte: 2 } }, { $set: { resolved: true } });
  }
}
