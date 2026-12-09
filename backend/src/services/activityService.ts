import { DailyActivity, User } from '../models/index.js';
import { addDays, dayKey } from '../utils/dates.js';

export interface ActivityDelta {
  studySeconds?: number;
  completedCards?: number;
  completedExams?: number;
  completedGames?: number;
  articlesRead?: number;
  correctAnswers?: number;
  totalAnswers?: number;
  earnedXP?: number;
}

const MAX_STUDY_SECONDS_PER_CALL = 30 * 60;

/** Өдрийн идэвхийг нэмэгдүүлж, streak болон нийт XP-г шинэчилнэ. */
export async function recordActivity(userId: string, delta: ActivityDelta, at = new Date()) {
  const date = dayKey(at);
  const inc: Record<string, number> = {};
  for (const [k, v] of Object.entries(delta)) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) continue;
    inc[k] = k === 'studySeconds' ? Math.min(Math.round(v), MAX_STUDY_SECONDS_PER_CALL) : Math.round(v);
  }
  if (inc.studySeconds) inc.studyMinutes = 0;
  const doc = await DailyActivity.findOneAndUpdate(
    { userId, date },
    { $inc: inc, $setOnInsert: { userId, date } },
    { upsert: true, new: true }
  );
  if (inc.studySeconds) {
    const minutes = Math.floor((doc.studySeconds ?? 0) / 60);
    if (minutes !== doc.studyMinutes) await DailyActivity.updateOne({ _id: doc._id }, { $set: { studyMinutes: minutes } });
  }
  await touchStreak(userId, date, inc.earnedXP ?? 0);
  return doc;
}

async function touchStreak(userId: string, today: string, xp: number) {
  const user = await User.findById(userId).select('currentStreak longestStreak lastActiveDate totalXP');
  if (!user) return;
  if (user.lastActiveDate !== today) {
    const continued = user.lastActiveDate === addDays(today, -1);
    user.currentStreak = continued ? (user.currentStreak ?? 0) + 1 : 1;
    user.longestStreak = Math.max(user.longestStreak ?? 0, user.currentStreak);
    user.lastActiveDate = today;
  }
  if (xp > 0) user.totalXP = (user.totalXP ?? 0) + xp;
  await user.save();
}

/** Өнөөдөр идэвхгүй бөгөөд өчигдөр ч идэвхгүй байсан бол streak тасарсан гэж үзнэ. */
export function effectiveStreak(user: { currentStreak?: number | null; lastActiveDate?: string | null }): number {
  if (!user.lastActiveDate) return 0;
  const today = dayKey();
  if (user.lastActiveDate === today || user.lastActiveDate === addDays(today, -1)) return user.currentStreak ?? 0;
  return 0;
}

export const XP = {
  card: 2,
  gameCorrect: 5,
  examCorrect: 4,
  examPassBonus: 50,
  articleRead: 1
};
