import { describe, expect, it } from 'vitest';
import { canonical, checkAnswer, isEmptyAnswer } from '../../src/services/answerCheck.js';

describe('canonical', () => {
  it('том жижиг үсэг, зай, цэгийг нэгтгэнэ', () => {
    expect(canonical('  Улсын  Их Хурал. ')).toBe(canonical('улсын их хурал'));
  });
  it('огнооны тусгаарлагч', () => {
    expect(canonical('1911.12.29')).toBe(canonical('1911-12-29'));
    expect(canonical('1911/12/29')).toBe(canonical('1911.12.29'));
  });
  it('зүйлийн дугаарын хэлбэрүүд', () => {
    expect(canonical('8 дугаар зүйл')).toBe(canonical('8-р зүйл'));
    expect(canonical('8 дүгээр зүйл')).toBe('8 зүйл');
  });
  it('дээд индекс', () => {
    expect(canonical('8¹ зүйл')).toBe(canonical('8^1 зүйл'));
  });
  it('он / оны төгсгөл', () => {
    expect(canonical('1921 он')).toBe('1921');
    expect(canonical('1921 оны')).toBe('1921');
  });
  it('ойролцоо (fuzzy) таарцыг зөвшөөрөхгүй', () => {
    expect(canonical('өмч')).not.toBe(canonical('омч'));
  });
});

describe('checkAnswer', () => {
  it('single_choice', () => {
    expect(checkAnswer({ questionType: 'single_choice', correctAnswer: 'b' }, 'b')).toBe(true);
    expect(checkAnswer({ questionType: 'single_choice', correctAnswer: 'b' }, 'a')).toBe(false);
    expect(checkAnswer({ questionType: 'single_choice', correctAnswer: 'b' }, ['b'])).toBe(false);
  });
  it('multiple_choice — дараалал хамаарахгүй, илүү/дутуу бол буруу', () => {
    const q = { questionType: 'multiple_choice', correctAnswer: ['a', 'c'] };
    expect(checkAnswer(q, ['c', 'a'])).toBe(true);
    expect(checkAnswer(q, ['a'])).toBe(false);
    expect(checkAnswer(q, ['a', 'c', 'd'])).toBe(false);
    expect(checkAnswer(q, ['a', 'a'])).toBe(false);
  });
  it('true_false', () => {
    expect(checkAnswer({ questionType: 'true_false', correctAnswer: false }, false)).toBe(true);
    expect(checkAnswer({ questionType: 'true_false', correctAnswer: false }, 'false')).toBe(true);
    expect(checkAnswer({ questionType: 'true_false', correctAnswer: true }, false)).toBe(false);
  });
  it('fill_blank — acceptedAnswers', () => {
    const q = { questionType: 'fill_blank', correctAnswer: '1911', acceptedAnswers: ['1911 он'] };
    expect(checkAnswer(q, ' 1911 ')).toBe(true);
    expect(checkAnswer(q, '1912')).toBe(false);
    expect(checkAnswer(q, '')).toBe(false);
  });
  it('ordering', () => {
    const q = { questionType: 'ordering', correctAnswer: ['a', 'b', 'c'] };
    expect(checkAnswer(q, ['a', 'b', 'c'])).toBe(true);
    expect(checkAnswer(q, ['b', 'a', 'c'])).toBe(false);
    expect(checkAnswer(q, ['a', 'b'])).toBe(false);
  });
  it('matching', () => {
    const q = { questionType: 'matching', correctAnswer: { p0: 'p0', p1: 'p1' } };
    expect(checkAnswer(q, { p0: 'p0', p1: 'p1' })).toBe(true);
    expect(checkAnswer(q, { p0: 'p1', p1: 'p0' })).toBe(false);
    expect(checkAnswer(q, { p0: 'p0' })).toBe(false);
  });
  it('хоосон / null хариулт буруу', () => {
    expect(checkAnswer({ questionType: 'single_choice', correctAnswer: 'a' }, null)).toBe(false);
    expect(isEmptyAnswer(null)).toBe(true);
    expect(isEmptyAnswer('  ')).toBe(true);
    expect(isEmptyAnswer([])).toBe(true);
    expect(isEmptyAnswer({})).toBe(true);
    expect(isEmptyAnswer(false)).toBe(false);
  });
});
