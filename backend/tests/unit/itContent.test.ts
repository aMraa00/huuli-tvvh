import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../../src/it/chapters/index.js';
import { buildItContent } from '../../src/it/questionBank.js';
import { normalizeKeys, SHORTCUTS } from '../../src/it/shortcuts.js';
import { checkAnswer, canonicalFormula } from '../../src/services/answerCheck.js';
import { normalizeText } from '../../src/utils/text.js';

const ids = new Map(CHAPTERS.map((c) => [c.slug, new Types.ObjectId()]));
const { questions, flashcards } = buildItContent(ids);

describe('IT агуулга', () => {
  it('18 бүлэг, дугаар 1–18, slug давтагдахгүй', () => {
    expect(CHAPTERS.map((c) => c.number)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    expect(new Set(CHAPTERS.map((c) => c.slug)).size).toBe(18);
    for (const c of CHAPTERS) {
      expect(c.sources.length, c.slug).toBeGreaterThan(0);
      expect(c.sections.length, c.slug).toBeGreaterThan(0);
      expect(c.terms.length, c.slug).toBeGreaterThan(0);
    }
  });

  it('dedupeKey давтагдахгүй', () => {
    const keys = [...questions, ...flashcards].map((q) => q.dedupeKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('сонгох асуулт бүр 4 ялгаатай сонголттой, зөв хариулт сонголтод байна', () => {
    for (const q of questions.filter((x) => x.questionType === 'single_choice')) {
      expect(q.options, q.questionText).toHaveLength(4);
      const texts = q.options!.map((o) => normalizeText(o.text));
      expect(new Set(texts).size, q.questionText).toBe(4);
      expect(q.options!.map((o) => o.id)).toContain(q.correctAnswer);
    }
  });

  it('зөв хариултын байрлал A–D-д тэнцвэртэй', () => {
    const counts: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 };
    for (const q of questions.filter((x) => x.questionType === 'single_choice')) counts[q.correctAnswer as string]++;
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    for (const n of Object.values(counts)) expect(n / total).toBeGreaterThan(0.2);
  });

  it('бүх асуулт эх сурвалж, тайлбартай, бодит шалгалтын асуулт гэж тэмдэглээгүй', () => {
    for (const q of questions) {
      expect(q.explanation.length, q.questionText).toBeGreaterThan(2);
      expect(q.sourceReference.title, q.questionText).toBeTruthy();
      expect(['source_based_practice', 'original_practice']).toContain(q.provenance);
    }
  });

  it('бүлэг бүрт асуулт үүссэн', () => {
    for (const c of CHAPTERS) {
      const n = questions.filter((q) => String(q.topicId) === String(ids.get(c.slug))).length;
      expect(n, c.slug).toBeGreaterThanOrEqual(15);
    }
    expect(questions.length).toBeGreaterThan(1000);
  });
});

describe('IT хариулт шалгалт', () => {
  it('товчлол: туслах товчны дараалал, зай, том жижиг үсэг ялгахгүй', () => {
    expect(normalizeKeys('Shift + Ctrl + n')).toBe('ctrl+shift+n');
    expect(normalizeKeys('Windows+L')).toBe('win+l');
    const q = { questionType: 'short_answer', skill: 'shortcut_keys', correctAnswer: 'ctrl+shift+n', acceptedAnswers: [] };
    expect(checkAnswer(q, 'Shift+Ctrl+N')).toBe(true);
    expect(checkAnswer(q, 'Ctrl+N')).toBe(false);
    for (const s of SHORTCUTS) expect(normalizeKeys(s.keys)).toBe(normalizeKeys(normalizeKeys(s.keys)));
  });

  it('томьёо: "=" ба зай, үсгийн хэлбэр ялгахгүй; хаяг ялгана', () => {
    expect(canonicalFormula('= sum( b2 : b10 )')).toBe('SUM(B2:B10)');
    const q = { questionType: 'short_answer', skill: 'formula_write', correctAnswer: '=COUNTIF(B2:B20,">=70")', acceptedAnswers: [] };
    expect(checkAnswer(q, 'countif(B2:B20, ">=70")')).toBe(true);
    expect(checkAnswer(q, '=COUNTIF($B$2:$B$20,">=70")')).toBe(false);
    expect(checkAnswer(q, '=COUNTIF(B2:B20,">70")')).toBe(false);
  });
});
