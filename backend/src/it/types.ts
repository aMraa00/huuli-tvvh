export type Difficulty = 'easy' | 'medium' | 'hard';

export interface ItSource {
  title: string;
  url: string;
  publisher: string;
}

/** Нэг зөв, гурван төөрөгдүүлэгчтэй сонгох асуулт. Зөв хариултын байрлалыг үүсгэгч тэнцвэржүүлнэ. */
export interface HandChoice {
  q: string;
  a: string;
  d: [string, string, string];
  e: string;
  diff?: Difficulty;
  skill?: string;
  table?: string[][];
  icon?: string;
}
export interface HandTrueFalse {
  tf: string;
  v: boolean;
  e: string;
  diff?: Difficulty;
  skill?: string;
}
export interface HandFill {
  fill: string;
  a: string;
  alt?: string[];
  e: string;
  diff?: Difficulty;
  skill?: string;
  table?: string[][];
}
export type HandQuestion = HandChoice | HandTrueFalse | HandFill;

export interface ChapterData {
  slug: string;
  number: number;
  title: string;
  icon: string;
  summary: string;
  objectives: string[];
  sections: { key: string; heading: string; body: string }[];
  terms: { abbr?: string; en: string; mn: string; def: string }[];
  tables: { title: string; headers: string[]; rows: string[][] }[];
  steps: { title: string; items: string[] }[];
  examples: string[];
  mistakes: string[];
  memorize: string[];
  formulas?: { name: string; syntax: string; example: string; note?: string }[];
  examSummary: string[];
  conclusion: string;
  versionNote?: string;
  shortcutApps?: string[];
  labLinks?: { to: string; label: string }[];
  lawSlugs?: string[];
  targetQuestionCount: number;
  sources: ItSource[];
  questions: HandQuestion[];
}
