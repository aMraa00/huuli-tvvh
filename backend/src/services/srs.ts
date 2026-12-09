/**
 * Давтан сэргээх (spaced repetition) алгоритм.
 * Үндсэн шат: 10 минут → 1 өдөр → 3 өдөр → 7 өдөр → 14 өдөр → 30 өдөр.
 * 30 өдрөөс хойш easeFactor-оор үржүүлж уртасгана (дээд тал нь 180 өдөр).
 */
export const RATINGS = ['again', 'hard', 'good', 'easy'] as const;
export type Rating = (typeof RATINGS)[number];

export const STEP_MINUTES = [10, 1440, 3 * 1440, 7 * 1440, 14 * 1440, 30 * 1440];
const MAX_INTERVAL = 180 * 1440;

export interface SrsState {
  easeFactor: number;
  interval: number; // минут
  step: number; // STEP_MINUTES дахь индекс, -1 = шинэ
  repetitionCount: number;
  lapses: number;
}

export const initialSrs = (): SrsState => ({ easeFactor: 2.5, interval: 0, step: -1, repetitionCount: 0, lapses: 0 });

export function schedule(prev: SrsState, rating: Rating, now = new Date()) {
  let { easeFactor, step, lapses } = prev;
  const repetitionCount = prev.repetitionCount + 1;
  let interval: number;

  switch (rating) {
    case 'again':
      step = 0;
      lapses += prev.step >= 1 ? 1 : 0;
      easeFactor = Math.max(1.3, easeFactor - 0.2);
      interval = STEP_MINUTES[0];
      break;
    case 'hard':
      // Нэг шат ухарна (хамгийн багадаа 10 минут), ease бага зэрэг буурна.
      step = Math.max(0, step);
      easeFactor = Math.max(1.3, easeFactor - 0.15);
      interval = step === 0 ? STEP_MINUTES[0] : Math.max(STEP_MINUTES[1], Math.round(prev.interval * 1.2));
      if (step > 0 && interval > STEP_MINUTES[step]) interval = STEP_MINUTES[step];
      break;
    case 'good':
      step = Math.min(step + 1, STEP_MINUTES.length);
      interval = step < STEP_MINUTES.length ? STEP_MINUTES[step] : Math.round(Math.max(prev.interval, STEP_MINUTES.at(-1)!) * easeFactor);
      break;
    case 'easy':
      step = Math.min(step + 2, STEP_MINUTES.length);
      easeFactor = Math.min(3.0, easeFactor + 0.15);
      interval = step < STEP_MINUTES.length ? STEP_MINUTES[step] : Math.round(Math.max(prev.interval, STEP_MINUTES.at(-1)!) * easeFactor * 1.3);
      break;
  }
  interval = Math.min(interval, MAX_INTERVAL);
  const masteryLevel = rating === 'again' ? 0 : Math.max(0, Math.min(5, step));
  return {
    easeFactor: Math.round(easeFactor * 100) / 100,
    interval,
    step,
    repetitionCount,
    lapses,
    lastRating: rating,
    masteryLevel,
    lastReviewedAt: now,
    nextReviewAt: new Date(now.getTime() + interval * 60000)
  };
}
