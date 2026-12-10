const MONTHS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const SUP: Record<string, string> = { '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁰': '0' };

/** Монгол дэс тооны нөхцөл (эгшгийн зохицол): 1→дүгээр, 2→дугаар, 4→дүгээр, 9→дүгээр, 40→дүгээр, 90→дүгээр. */
export function ordinalSuffix(num: string | number): 'дугаар' | 'дүгээр' {
  const digits = String(num).replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, (c) => SUP[c]).replace(/\D/g, '');
  if (!digits) return 'дугаар';
  const n = Number(digits);
  const last = n % 10;
  if (last !== 0) return [1, 4, 9].includes(last) ? 'дүгээр' : 'дугаар';
  const tens = Math.floor(n / 10) % 10;
  if (tens !== 0) return [4, 9].includes(tens) ? 'дүгээр' : 'дугаар';
  return 'дугаар';
}

export const articleLabel = (num: string) => `${num} ${ordinalSuffix(num)} зүйл`;
export const chapterLabel = (num: string) => `${num} ${ordinalSuffix(num)} бүлэг`;

export function formatDate(value?: string | Date | null, withTime = false): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const base = `${d.getFullYear()} оны ${MONTHS[d.getMonth()]} ${ordinalSuffix(d.getMonth() + 1)} сарын ${d.getDate()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatShortDate(value?: string | Date | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function minutesLabel(min: number): string {
  if (min < 60) return `${min} мин`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} цаг ${m} мин` : `${h} цаг`;
}

export function relativeFromNow(value?: string | Date | null): string {
  if (!value) return '';
  const diff = new Date(value).getTime() - Date.now();
  const abs = Math.abs(diff);
  const min = Math.round(abs / 60000);
  if (min < 1) return 'одоо';
  const unit = min < 60 ? `${min} минутын` : min < 1440 ? `${Math.round(min / 60)} цагийн` : `${Math.round(min / 1440)} өдрийн`;
  return diff > 0 ? `${unit} дараа` : `${unit} өмнө`;
}

export const CATEGORY_LABEL: Record<string, string> = {
  law: 'Хууль',
  history: 'Түүх',
  intelligence_history: 'Тагнуулын түүх',
  it: 'Мэдээллийн технологи',
  mixed: 'Холимог'
};

/** Асуултын гарал — шинээр зохиосон асуултыг бодит шалгалтын асуулт гэж харуулахгүй. */
export const PROVENANCE_LABEL: Record<string, string> = {
  official_public_sample: 'Албан ёсны нийтэд нээлттэй жишээ',
  historical_public_sample: 'Өмнөх жилийн нийтэд нээлттэй жишээ',
  source_based_practice: 'Эх сурвалжид тулгуурласан дадлага',
  original_practice: 'Сургалтын дадлагын асуулт'
};

export const DIFFICULTY_LABEL: Record<string, string> = { easy: 'Хялбар', medium: 'Дунд', hard: 'Хүнд', mixed: 'Холимог' };

export const QUESTION_TYPE_LABEL: Record<string, string> = {
  single_choice: 'Нэг сонголттой',
  multiple_choice: 'Олон сонголттой',
  true_false: 'Үнэн / худал',
  fill_blank: 'Нөхөх',
  ordering: 'Дараалал',
  matching: 'Хослуулах',
  short_answer: 'Богино хариулт'
};

export const VERIFICATION_LABEL: Record<string, string> = {
  unverified: 'Баталгаажаагүй',
  auto_derived: 'Албан эхээс автоматаар',
  pending_review: 'Хянагдаж буй',
  verified: 'Баталгаажсан',
  needs_review: 'Дахин хянах',
  rejected: 'Татгалзсан',
  superseded: 'Хуучирсан'
};

export const STATUS_LABEL: Record<string, string> = {
  draft: 'Ноорог',
  pending_review: 'Хянагдаж буй',
  verified: 'Баталгаажсан',
  published: 'Нийтлэгдсэн',
  archived: 'Архивласан'
};

export const GAME_LABEL: Record<string, string> = {
  flashcards: 'Флаш карт',
  matching: 'Хослуулах',
  timeline: 'Он дараалал',
  fill_blank: 'Нөхөх дасгал',
  quiz: 'IT тест тоглоом'
};

export function pct(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `${Math.round(n * 10) / 10}%`;
}

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ');
