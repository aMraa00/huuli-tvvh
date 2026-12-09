/**
 * Албаны уншилгын тоо: "3.1.1" → "гуравын нэгийн нэг"
 * (завсрын түвшин харьяалахын тийн ялгал, сүүлчийнх үндсэн тоо).
 */

const ONES = ['тэг', 'нэг', 'хоёр', 'гурав', 'дөрөв', 'тав', 'зургаа', 'долоо', 'найм', 'ес'] as const;
const TENS = ['', 'арав', 'хорь', 'гуч', 'дөч', 'тавь', 'жар', 'дал', 'ная', 'ер'] as const;
const TENS_JOIN = ['', 'арван', 'хорин', 'гучин', 'дөчин', 'тавин', 'жаран', 'далан', 'наян', 'ерэн'] as const;

const SUP: Record<string, string> = {
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁰': '0'
};

/** 0–999 → монгол үг (унших). */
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

/** Харьяалахын тийн ялгал: нэг→нэгийн, гурав→гуравын, хоёр→хоёрын. */
export function genitiveMn(n: number): string {
  const base = cardinalMn(n);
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
  if (base.endsWith('ь')) return `${base.slice(0, -1)}ин`;
  if (/[аэиоуөүяеёю]$/u.test(base)) return `${base}гийн`;
  return `${base}-ийн`;
}

/** Дэс тоо унших: 8 → наймдугаар */
export function ordinalMn(n: number): string {
  const base = cardinalMn(n);
  const last = n % 10;
  const tens = Math.floor(n / 10) % 10;
  let soft = false;
  if (last !== 0) soft = [1, 4, 9].includes(last);
  else if (tens !== 0) soft = [4, 9].includes(tens);
  // эгшиг зохицол: дүгээр / дугаар
  const suffix = soft ? 'дүгээр' : 'дугаар';
  // "нэг" + "дүгээр" → нэгдүгээр; "найм" + "дугаар" → наймдугаар
  if (base === 'нэг') return 'нэгдүгээр';
  if (base === 'хоёр') return 'хоёрдугаар';
  if (base === 'гурав') return 'гуравдугаар';
  if (base === 'дөрөв') return 'дөрөвдүгээр';
  if (base === 'тав') return 'тавдугаар';
  if (base === 'зургаа') return 'зургадугаар';
  if (base === 'долоо') return 'долдугаар';
  if (base === 'найм') return 'наймдугаар';
  if (base === 'ес') return 'есдүгээр';
  if (base === 'арав') return 'аравдугаар';
  return `${base}${suffix}`;
}

function normalizeDigits(label: string): string {
  return label.replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, (c) => SUP[c] ?? c);
}

/**
 * "3.1.1" / "3.1.1." / "1.2" → "гуравын нэгийн нэг"
 * Нэг түвшин ("3") → зүгээр "гурав" (дэд заалтын дугаар).
 */
export function dottedNumberSpeech(label: string): string {
  const raw = normalizeDigits(label).trim().replace(/\.+$/, '');
  if (!/^\d+(?:\.\d+)*$/.test(raw)) return label;
  const parts = raw.split('.').map((p) => Number(p));
  if (parts.some((p) => !Number.isFinite(p))) return label;
  if (parts.length === 1) return cardinalMn(parts[0]);
  const head = parts.slice(0, -1).map(genitiveMn);
  const last = cardinalMn(parts[parts.length - 1]);
  return [...head, last].join(' ');
}

/** Зүйлийн дугаар унших: "8" / "8¹" → "наймдугаар зүйл" */
export function articleSpeech(label: string): string {
  const digits = normalizeDigits(label).replace(/\D/g, '');
  if (!digits) return label;
  return `${ordinalMn(Number(digits))} зүйл`;
}

/**
 * Текстэн доторх заалтын дугаарлалтыг (1.2.3) албаны уншилгын үгээр сольн.
 * Бутархай мэт харагдахгүй, зөвхөн 1–4 түвшний цэгтэй дугаарыг өөрчилнө.
 */
export function expandDottedNumbersForSpeech(text: string): string {
  return text.replace(/(?<![\d.])(\d{1,3}(?:\.\d{1,3}){1,4})(\.?)(?![\d])/g, (_m, num: string, dot: string) => {
    const spoken = dottedNumberSpeech(num);
    // Заалтын дугаарын дараа албаны дроп үлдээнэ
    return dot ? `${spoken}. ` : `${spoken} `;
  });
}
