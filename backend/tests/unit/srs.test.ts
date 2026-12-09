import { describe, expect, it } from 'vitest';
import { initialSrs, schedule, STEP_MINUTES } from '../../src/services/srs.js';

const now = new Date('2026-01-01T00:00:00Z');
const minutesUntil = (d: Date) => Math.round((d.getTime() - now.getTime()) / 60000);

describe('SRS', () => {
  it('шат: 10 мин → 1 → 3 → 7 → 14 → 30 өдөр', () => {
    let s = { ...initialSrs() };
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) {
      const r = schedule(s, 'good', now);
      seen.push(minutesUntil(r.nextReviewAt));
      s = r;
    }
    expect(seen).toEqual(STEP_MINUTES);
    expect(STEP_MINUTES).toEqual([10, 1440, 4320, 10080, 20160, 43200]);
  });

  it('"Мартсан" бол 10 минут руу буцаж, ease буурна', () => {
    const learned = { easeFactor: 2.5, interval: 10080, step: 3, repetitionCount: 4, lapses: 0 };
    const r = schedule(learned, 'again', now);
    expect(minutesUntil(r.nextReviewAt)).toBe(10);
    expect(r.step).toBe(0);
    expect(r.lapses).toBe(1);
    expect(r.easeFactor).toBeCloseTo(2.3);
    expect(r.masteryLevel).toBe(0);
  });

  it('"Хялбар" хоёр шат алгасна', () => {
    const r = schedule(initialSrs(), 'easy', now);
    expect(minutesUntil(r.nextReviewAt)).toBe(STEP_MINUTES[1]);
  });

  it('"Хэцүү" одоогийн шатаас хэтрэхгүй', () => {
    const s = { easeFactor: 2.5, interval: 4320, step: 2, repetitionCount: 3, lapses: 0 };
    const r = schedule(s, 'hard', now);
    expect(r.interval).toBeLessThanOrEqual(STEP_MINUTES[2]);
    expect(r.easeFactor).toBeLessThan(2.5);
  });

  it('30 өдрөөс хойш уртасч, 180 өдрөөс хэтрэхгүй', () => {
    let s = { easeFactor: 3, interval: 43200, step: 6, repetitionCount: 10, lapses: 0 };
    for (let i = 0; i < 10; i++) s = schedule(s, 'easy', now);
    expect(s.interval).toBe(180 * 1440);
  });

  it('ease 1.3-аас доош орохгүй', () => {
    let s = initialSrs();
    for (let i = 0; i < 20; i++) s = schedule(s, 'again', now);
    expect(s.easeFactor).toBe(1.3);
  });
});
