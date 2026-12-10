import type { ChapterData } from '../types.js';
import { EXTRA_QUESTIONS } from './extraQuestions.js';
import { PART1 } from './part1.js';
import { PART2 } from './part2.js';
import { PART3 } from './part3.js';

export const CHAPTERS: ChapterData[] = [...PART1, ...PART2, ...PART3]
  .map((c) => ({ ...c, questions: [...c.questions, ...(EXTRA_QUESTIONS[c.slug] ?? [])] }))
  .sort((a, b) => a.number - b.number);
