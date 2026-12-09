/** Албаны уншилга: "3.1.1" → "гуравын нэгийн нэг" (backend-тай ижил логик). */

const ONES = ['тэг', 'нэг', 'хоёр', 'гурав', 'дөрөв', 'тав', 'зургаа', 'долоо', 'найм', 'ес'] as const;
const TENS = ['', 'арав', 'хорь', 'гуч', 'дөч', 'тавь', 'жар', 'дал', 'ная', 'ер'] as const;
const TENS_JOIN = ['', 'арван', 'хорин', 'гучин', 'дөчин', 'тавин', 'жаран', 'далан', 'наян', 'ерэн'] as const;
const SUP: Record<string, string> = { '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁰': '0' };

export function cardinalMn(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n);
  if (n < 10) return ONES[n];
  if (n < 20) return n === 10 ? 'арав' : `арван ${ONES[n - 10]}`;
  if (n < 100) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o === 0 ? TENS[t] : `${TENS_JOIN[t]} ${ONES[o]}`;
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const rest = n % 100;
    const head = h === 1 ? 'зуу' : `${ONES[h]} зуу`;
    return rest === 0 ? head : `${head} ${cardinalMn(rest)}`;
  }
  return String(n);
}

export function genitiveMn(n: number): string {
  if (n === 1) return 'нэгийн';
  if (n === 2) return 'хоёрын';
  if (n === 3) return 'гуравын';
  if (n === 4) return 'дөрвийн';
  if (n === 5) return 'тавын';
  if (n === 6) return 'зургаагийн';
  if (n === 7) return 'долоогийн';
  if (n === 8) return 'наймын';
  if (n === 9) return 'есийн';
  if (n === 10) return 'арвын';
  const base = cardinalMn(n);
  if (base.endsWith('ь')) return `${base.slice(0, -1)}ин`;
  if (/[аэиоуөүяеёю]$/u.test(base)) return `${base}гийн`;
  return `${base}-ийн`;
}

export function ordinalMn(n: number): string {
  if (n === 1) return 'нэгдүгээр';
  if (n === 2) return 'хоёрдугаар';
  if (n === 3) return 'гуравдугаар';
  if (n === 4) return 'дөрөвдүгээр';
  if (n === 5) return 'тавдугаар';
  if (n === 6) return 'зургадугаар';
  if (n === 7) return 'долдугаар';
  if (n === 8) return 'наймдугаар';
  if (n === 9) return 'есдүгээр';
  if (n === 10) return 'аравдугаар';
  const base = cardinalMn(n);
  const last = n % 10;
  const tens = Math.floor(n / 10) % 10;
  const soft = last !== 0 ? [1, 4, 9].includes(last) : tens !== 0 && [4, 9].includes(tens);
  return `${base}${soft ? 'дүгээр' : 'дугаар'}`;
}

function normalizeDigits(label: string): string {
  return label.replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, (c) => SUP[c] ?? c);
}

export function dottedNumberSpeech(label: string): string {
  const raw = normalizeDigits(label).trim().replace(/\.+$/, '');
  if (!/^\d+(?:\.\d+)*$/.test(raw)) return label;
  const parts = raw.split('.').map((p) => Number(p));
  if (parts.some((p) => !Number.isFinite(p))) return label;
  if (parts.length === 1) return cardinalMn(parts[0]);
  return [...parts.slice(0, -1).map(genitiveMn), cardinalMn(parts[parts.length - 1])].join(' ');
}

export function articleSpeech(label: string): string {
  const digits = normalizeDigits(label).replace(/\D/g, '');
  if (!digits) return label;
  return `${ordinalMn(Number(digits))} зүйл`;
}

export function expandDottedNumbersForSpeech(text: string): string {
  return text.replace(/(?<![\d.])(\d{1,3}(?:\.\d{1,3}){1,4})(\.?)(?![\d])/g, (_m, num: string, dot: string) => {
    const spoken = dottedNumberSpeech(num);
    return dot ? `${spoken}. ` : `${spoken} `;
  });
}
