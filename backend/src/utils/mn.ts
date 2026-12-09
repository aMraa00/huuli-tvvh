const SUP: Record<string, string> = { '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁰': '0' };

/** Монгол дэс тооны нөхцөл (эгшгийн зохицол): 1→дүгээр, 2→дугаар, 4→дүгээр, 9→дүгээр, 40→дүгээр, 90→дүгээр. */
export function ordinalSuffix(numberLabel: string): string {
  const digits = numberLabel.replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, (c) => SUP[c]).replace(/\D/g, '');
  if (!digits) return 'дугаар';
  const n = Number(digits);
  const last = n % 10;
  if (last !== 0) return [1, 4, 9].includes(last) ? 'дүгээр' : 'дугаар';
  const tens = Math.floor(n / 10) % 10;
  if (tens !== 0) return [4, 9].includes(tens) ? 'дүгээр' : 'дугаар';
  return 'дугаар';
}

/** Хуулийн нэрийн харьяалахын тийн ялгал: "… хууль" → "… хуулийн". */
export function gen(name: string): string {
  if (/хууль$/u.test(name)) return name.replace(/хууль$/u, 'хуулийн');
  if (/[аэиоуөүяеёю]$/u.test(name)) return `${name}гийн`;
  return `${name}-ийн`;
}

/** Өгөх оршихын тийн ялгал: "… хууль" → "… хуульд". */
export function dat(name: string): string {
  if (/хууль$/u.test(name)) return `${name}д`;
  return `${name}-д`;
}

export const articleLabel = (n: string) => `${n} ${ordinalSuffix(n)} зүйл`;
export const chapterLabel = (n: string) => `${n} ${ordinalSuffix(n)} бүлэг`;
export const clauseLabel = (articleNumber: string, clause: string) => `${articleNumber}.${clause} ${ordinalSuffix(clause)} заалт`;
