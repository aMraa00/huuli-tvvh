/**
 * Монгол кирилл текстийг хайлт, хариулт шалгахад нэг хэлбэрт оруулах.
 * Ө, Ү, Ё зэрэг үсгийг өөр үсэгтэй адилтгахгүй — зөвхөн Unicode хэлбэр,
 * том жижиг үсэг, зай, хашилтыг нэгтгэнэ.
 */
const LATIN_LOOKALIKES: Record<string, string> = {
  a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в'
};

export function normalizeText(input: unknown): string {
  if (input === null || input === undefined) return '';
  return String(input)
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[«»“”„"]/g, '"')
    .replace(/[‘’‛`]/g, "'")
    .replace(/[‐‑‒–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('mn');
}

/** Хариулт шалгах: өгүүлбэрийн төгсгөлийн цэг, таслалыг үл хайхрах. */
export function normalizeAnswer(input: unknown): string {
  return normalizeText(input).replace(/^[\s.,;:!?/]+|[\s.,;:!?/]+$/g, '');
}

/**
 * Хэрэглэгч кирилл үгэнд латин ижил хэлбэрийн үсэг хольж бичсэн бол засна
 * (зөвхөн кирилл үсэг давамгайлсан үгэнд).
 */
export function fixMixedScript(input: string): string {
  return input
    .split(/(\s+)/)
    .map((word) => {
      const cyr = (word.match(/[\u0400-\u04FF]/g) || []).length;
      const lat = (word.match(/[a-z]/gi) || []).length;
      if (cyr > 0 && lat > 0 && cyr >= lat) {
        return word.replace(/[a-z]/gi, (ch) => LATIN_LOOKALIKES[ch.toLowerCase()] ?? ch);
      }
      return word;
    })
    .join('');
}

export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function slugify(input: string): string {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'ye', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l',
    м: 'm', н: 'n', о: 'o', ө: 'u', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'kh', ц: 'ts',
    ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya'
  };
  return normalizeText(input)
    .split('')
    .map((c) => map[c] ?? c)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function toPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
