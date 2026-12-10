import { normalizeKeys } from '../it/shortcuts.js';
import { normalizeAnswer } from '../utils/text.js';

export type AnswerValue = string | boolean | string[] | Record<string, string> | null | undefined;

export interface Checkable {
  questionType: string;
  correctAnswer: unknown;
  acceptedAnswers?: string[] | null;
  skill?: string | null;
}

/**
 * Excel томьёог харьцуулах хэлбэр: эхний "=", хашилтаас гадуурх зай, том/жижиг үсгийн ялгааг арилгана.
 * Хаяг ($B$2 ба B2), аргументын дараалал ялгаатай бол өөр томьёо гэж үзнэ.
 */
export function canonicalFormula(input: string): string {
  const s = input.trim().replace(/^=/, '');
  let out = '';
  let inQuote = false;
  for (const ch of s) {
    if (ch === '"') inQuote = !inQuote;
    if (!inQuote && /\s/.test(ch)) continue;
    out += inQuote ? ch : ch.toUpperCase();
  }
  return out.replace(/;/g, ',');
}

const SUPERSCRIPT: Record<string, string> = { '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁰': '0' };

/**
 * Бичгээр оруулсан хариултыг харьцуулах хэлбэрт оруулна.
 * Зөвхөн утга өөрчлөхгүй ялгааг (том/жижиг үсэг, зай, Unicode хэлбэр, огнооны тусгаарлагч,
 * дээд индексийн тоо) арилгана. Ойролцоо (fuzzy) таарцыг зөвшөөрөхгүй.
 */
export function canonical(input: string): string {
  let s = normalizeAnswer(input);
  s = s.replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, (c) => `^${SUPERSCRIPT[c]}`).replace(/\^(\d)\^(\d)/g, '^$1$2');
  // "1911.12.29", "1911-12-29", "1911/12/29" → ижил
  if (/^\d{1,4}([./-]\d{1,2}){1,2}$/.test(s)) s = s.split(/[./-]/).map((p) => String(Number(p))).join('.');
  // "8 дугаар зүйл", "8-р зүйл", "8 зүйл" → "8 зүйл"
  s = s.replace(/^(\d+(?:\^\d+)?)\s*[- ]?(?:дугаар|дүгээр|р)?\s*(зүйл|бүлэг|хэсэг)$/u, '$1 $2');
  s = s.replace(/\s+оны$/u, '').replace(/\s+он$/u, '');
  return s;
}

function sameSet(correct: unknown, given: unknown): boolean {
  if (!Array.isArray(correct) || !Array.isArray(given)) return false;
  const g = new Set(given.map(String));
  return g.size === given.length && g.size === new Set(correct.map(String)).size && correct.every((x) => g.has(String(x)));
}

export function checkAnswer(q: Checkable, value: AnswerValue): boolean {
  if (value === null || value === undefined) return false;
  switch (q.questionType) {
    case 'single_choice':
      return typeof value === 'string' && value === q.correctAnswer;
    case 'multiple_choice':
      return sameSet(q.correctAnswer, value);
    case 'true_false': {
      const v = typeof value === 'string' ? value === 'true' : value;
      return typeof v === 'boolean' && v === q.correctAnswer;
    }
    case 'fill_blank':
    case 'short_answer': {
      if (typeof value !== 'string' || !value.trim()) return false;
      const special = q.skill === 'shortcut_keys' ? normalizeKeys : q.skill === 'formula_write' ? canonicalFormula : null;
      if (special) return [String(q.correctAnswer), ...(q.acceptedAnswers ?? [])].map(special).includes(special(value));
      const given = canonical(value);
      const accepted = [String(q.correctAnswer), ...(q.acceptedAnswers ?? [])].map(canonical);
      return accepted.includes(given);
    }
    case 'ordering': {
      const c = q.correctAnswer as string[];
      return Array.isArray(value) && Array.isArray(c) && value.length === c.length && value.every((v, i) => String(v) === String(c[i]));
    }
    case 'matching': {
      const c = q.correctAnswer as Record<string, string>;
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
      const keys = Object.keys(c);
      return keys.length === Object.keys(value).length && keys.every((k) => (value as Record<string, string>)[k] === c[k]);
    }
    default:
      return false;
  }
}

/** Хариулт хоосон эсэх (хариулаагүй гэж тооцох). */
export function isEmptyAnswer(value: AnswerValue): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value).length === 0;
  return false;
}
