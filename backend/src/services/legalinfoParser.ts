import * as cheerio from 'cheerio';
import crypto from 'node:crypto';

/**
 * legalinfo.mn-ийн хуулийн хуудсыг бүтэцтэй өгөгдөл болгох.
 * Албан ёсны эхийг өөрчлөхгүй — зөвхөн зай, дугаарын тусгай тэмдэглэгээг (8#_1_# → 8¹) хэвшүүлнэ.
 */

export interface ParsedClause {
  number: string;
  text: string;
  kind: 'clause' | 'subclause' | 'paragraph' | 'amendment_note';
  level: number;
  /** legalinfo.mn дээр зураасаар дарагдсан (хүчингүй болсон) заалт */
  struck?: boolean;
}

export interface ParsedArticle {
  order: number;
  partTitle: string;
  chapterNumber: string;
  chapterTitle: string;
  chapterNote: string;
  subChapterTitle: string;
  articleNumber: string;
  articleTitle: string;
  /** Зүйлийн гарчиг зураасаар дарагдсан буюу зүйл бүхэлдээ хүчингүй болсон */
  repealed: boolean;
  nodeId: string;
  clauses: ParsedClause[];
  officialText: string;
  terms: { term: string; definition: string; clauseNumber: string }[];
  contentHash: string;
}

export interface ParsedLaw {
  officialName: string;
  actType: string;
  enactedDate: string | null;
  enactedDateLabel: string;
  place: string;
  editionNote: string;
  legalStatus: 'in_force' | 'repealed' | 'unknown';
  legalStatusNote: string;
  effectiveDate: string | null;
  effectiveDateNote: string;
  lastAmendmentDate: string | null;
  preamble: string[];
  closing: string[];
  amendmentNotes: string[];
  chapterCount: number;
  articleCount: number;
  articles: ParsedArticle[];
  contentHash: string;
}

const SUPERSCRIPT: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

export function normalizeLegalText(s: string): string {
  return s
    .normalize('NFC')
    .replace(/#_(\d+)_#/g, (_m, d: string) => d.split('').map((c) => SUPERSCRIPT[c] ?? c).join(''))
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

const ORDINAL_STEMS: Record<string, number> = {
  нэг: 1, хоёр: 2, гурав: 3, гурв: 3, дөрөв: 4, дөрв: 4, тав: 5, зургаа: 6, зурга: 6, долоо: 7, дол: 7, найм: 8, ес: 9,
  арав: 10, арван: 10, хорь: 20, хорин: 20, гуч: 30, гучин: 30, дөч: 40, дөчин: 40, тавь: 50, тавин: 50,
  жар: 60, жаран: 60, дал: 70, далан: 70, ная: 80, наян: 80, ер: 90, ерэн: 90, зуу: 100, зуун: 100
};

/** "Хорин долдугаар" → 27, "НЭГДҮГЭЭР" → 1 */
export function parseMongolianOrdinal(input: string): number | null {
  const words = input
    .toLocaleLowerCase('mn')
    .replace(/[.,]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return null;
  const last = words[words.length - 1].replace(/(дугаар|дүгээр)$/, '');
  const parts = [...words.slice(0, -1), last].filter(Boolean);
  let total = 0;
  for (const p of parts) {
    const v = ORDINAL_STEMS[p];
    if (v === undefined) return null;
    total += v;
  }
  return total || null;
}

const MONTH_WORDS: Record<string, number> = {
  нэгдүгээр: 1, хоёрдугаар: 2, гуравдугаар: 3, дөрөвдүгээр: 4, тавдугаар: 5, зургадугаар: 6, долдугаар: 7,
  наймдугаар: 8, есдүгээр: 9, аравдугаар: 10, 'арван нэгдүгээр': 11, 'арван хоёрдугаар': 12
};

/** "1999 оны 7 дугаар сарын 8-ны өдөр", "2023 оны 05 сарын 04 өдөр", "1992 оны хоёрдугаар сарын 12-ны" */
export function parseMongolianDate(text: string): { iso: string; label: string } | null {
  const re = /(\d{4})\s*оны\s+(\d{1,2}|арван нэгдүгээр|арван хоёрдугаар|[а-яөүё]+дүгээр|[а-яөүё]+дугаар)\s*(?:дугаар|дүгээр)?\s*сарын\s+(\d{1,2})/i;
  const m = text.match(re);
  if (!m) return null;
  const year = Number(m[1]);
  const monthRaw = m[2].toLocaleLowerCase('mn');
  const month = /^\d+$/.test(monthRaw) ? Number(monthRaw) : MONTH_WORDS[monthRaw] ?? null;
  const day = Number(m[3]);
  if (!month || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { iso, label: m[0] };
}

function sha256(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex');
}

const ARTICLE_DIGIT_RE = /^(\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]*)\s*(?:дугаар|дүгээр)\s+зүйл\s*\.?\s*(.*)$/i;
const ARTICLE_WORD_RE = /^((?:[А-ЯӨҮЁа-яөүё]+\s+)?[А-ЯӨҮЁа-яөүё]+(?:дугаар|дүгээр))\s+зүйл\s*\.?\s*(.*)$/i;
const CLAUSE_RE = /^(\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:\.\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]*)*)\.\s*(.+)$/s;
const SUBCLAUSE_SLASH_RE = /^(\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]*)\/\s*(.+)$/s;
const CHAPTER_RE = /^((?:[А-ЯӨҮЁ]+\s+){0,2}[А-ЯӨҮЁ]+(?:ДУГААР|ДҮГЭЭР)|\d+\s*(?:ДУГААР|ДҮГЭЭР))\s+БҮЛЭГ(?:\s+|$)(.*)$/iu;
const PART_RE = /^([IVXLC]+)\s+ХЭСЭГ$/i;
const SUBCHAPTER_RE = /^(Нэгдүгээр|Хоёрдугаар|Гуравдугаар|Дөрөвдүгээр|Тавдугаар|Зургадугаар|НЭГ|ХОЁР|ГУРАВ|ДӨРӨВ|ТАВ|ЗУРГАА|ДОЛОО)\.\s*\S/u;
const CLOSING_UPPER_RE = /(ИХ ХУРЛЫН ДАРГА|АРДЫН ИХ ХУРАЛ)/u;
const isClosingLine = (text: string) =>
  /^Мэдэгтүн/u.test(text) || (CLOSING_UPPER_RE.test(text) && text === text.toLocaleUpperCase('mn'));
const isUpperHeading = (text: string) => /[А-ЯӨҮЁ]/u.test(text) && text === text.toLocaleUpperCase('mn') && text.length <= 300;

/** "ЁС ЗҮЙН ХЭМ ХЭМЖЭЭ/Энэ бүлгийг ... тооцсон./" → гарчиг ба тэмдэглэл */
function splitHeadingNote(text: string): { title: string; note: string } {
  const i = text.indexOf('/');
  if (i <= 0) return { title: text.trim(), note: '' };
  return { title: text.slice(0, i).trim(), note: text.slice(i).trim() };
}
const AMEND_DATE_RE = /(\d{4})\s*оны\s+(\d{1,2})\s*(?:дугаар|дүгээр)?\s*сарын\s+(\d{1,2})/g;

function isAmendmentNote(text: string, style: string): boolean {
  if (/italic/i.test(style) && text.startsWith('/')) return true;
  return /^\/.*(хуулиар|тогтоолоор|шийдвэрээр|Үндсэн хуульд|дүгнэлтээр).*\/?\.?$/i.test(text) && text.startsWith('/');
}

function extractTerm(text: string): { term: string; definition: string } | null {
  const t = text.replace(/[“”„«»]/g, '"');
  const m = t.match(/^"([^"]{2,120})"\s+гэж\s+(.+?)[;.]?$/s);
  if (!m) return null;
  return { term: m[1].trim(), definition: m[2].trim() };
}

export function detectLegalStatus($: cheerio.CheerioAPI, officialName: string): { status: ParsedLaw['legalStatus']; note: string } {
  let status = 'unknown' as ParsedLaw['legalStatus'];
  $('form.sanal-form .check').each((_i, el) => {
    const label = normalizeLegalText($(el).find('label').first().text());
    if (label.toLocaleLowerCase('mn') !== officialName.toLocaleLowerCase('mn')) return;
    const src = $(el).find('img').attr('src') || '';
    if (/huchingui/i.test(src)) status = 'repealed';
    else if (/huchintei/i.test(src)) status = 'in_force';
  });
  const note =
    status === 'in_force'
      ? 'legalinfo.mn хуудсан дээр "Хүчинтэй эрх зүйн акт" тэмдэглэгээтэй.'
      : status === 'repealed'
        ? 'legalinfo.mn хуудсан дээр "Хүчингүй эрх зүйн акт" тэмдэглэгээтэй.'
        : 'Хүчин төгөлдөр байдлыг эх сурвалжаас автоматаар тодорхойлж чадсангүй — Admin шалгах шаардлагатай.';
  return { status, note };
}

export function parseLegalinfoHtml(html: string): ParsedLaw {
  const $ = cheerio.load(html);
  const container = $('.maincontenter').first();
  if (!container.length) throw new Error('legalinfo.mn хуудасны бүтэц танигдсангүй (.maincontenter олдсонгүй)');

  const nodes = container
    .find('.responsive_mobile')
    .toArray()
    .map((el) => {
      const $el = $(el);
      $el.find('sup').each((_i, s) => {
        const $s = $(s);
        const digits = $s.text().trim();
        if (/^\d+$/.test(digits)) $s.replaceWith(digits.split('').map((c) => SUPERSCRIPT[c]).join(''));
      });
      const full = normalizeLegalText($el.text());
      const struckText = normalizeLegalText($el.find('s, strike, del').text());
      return {
        id: $el.attr('id') || '',
        parentId: $el.attr('data-parentid') || '',
        pp: Number($el.attr('data-pp') || 0),
        style: $el.attr('style') || '',
        text: full,
        struck: struckText.length > 0 && struckText.length >= full.length * 0.8
      };
    })
    .filter((n) => n.text.length > 0);

  if (!nodes.length) throw new Error('Хуулийн эх хоосон байна');

  const header: string[] = [];
  const preamble: string[] = [];
  const closing: string[] = [];
  const amendmentNotes: string[] = [];
  const articles: ParsedArticle[] = [];

  let partTitle = '';
  let chapterNumber = '';
  let chapterTitle = '';
  let chapterNote = '';
  let subChapterTitle = '';
  let pendingHeading: 'part' | 'chapter' | null = null;
  let current: ParsedArticle | null = null;
  let inClosing = false;
  let sawStructure = false;

  const finishArticle = () => {
    if (!current) return;
    current.officialText = current.clauses
      .map((c) => (c.kind === 'amendment_note' ? c.text : c.number && c.kind !== 'paragraph' ? `${formatClauseNumber(c)}${c.text}` : c.text))
      .join('\n');
    current.contentHash = sha256(`${current.articleNumber}|${current.articleTitle}|${current.officialText}`);
    articles.push(current);
    current = null;
  };

  for (const node of nodes) {
    const { text } = node;

    if (inClosing) {
      closing.push(text);
      continue;
    }

    // Зарим хуульд бүлгийн гарчиг data-pp=0 бүхий дараагийн мөрөнд байдаг.
    if (pendingHeading && node.pp !== 1 && !CLAUSE_RE.test(text) && !CHAPTER_RE.test(text) && !PART_RE.test(text) && isUpperHeading(text)) {
      const { title, note } = splitHeadingNote(text);
      if (pendingHeading === 'part') partTitle = `${partTitle}. ${title}`;
      else {
        chapterTitle = title;
        if (note) {
          chapterNote = note;
          amendmentNotes.push(note);
        }
      }
      pendingHeading = null;
      continue;
    }

    if (node.pp === 2) {
      sawStructure = true;
      const part = text.match(PART_RE);
      const chap = text.match(CHAPTER_RE);
      if (part) {
        finishArticle();
        partTitle = text;
        pendingHeading = 'part';
        continue;
      }
      if (chap) {
        finishArticle();
        const raw = chap[1].replace(/\s+/g, ' ').trim();
        const n = /^\d/.test(raw) ? Number.parseInt(raw, 10) : parseMongolianOrdinal(raw);
        chapterNumber = n ? String(n) : raw;
        const { title, note } = splitHeadingNote(chap[2] ?? '');
        chapterTitle = title;
        chapterNote = note;
        if (note) amendmentNotes.push(note);
        subChapterTitle = '';
        pendingHeading = title ? null : 'chapter';
        continue;
      }
      pendingHeading = null;
      if (SUBCHAPTER_RE.test(text)) {
        finishArticle();
        subChapterTitle = text;
        continue;
      }
      finishArticle();
      if (!chapterTitle) chapterTitle = splitHeadingNote(text).title;
      else subChapterTitle = text;
      continue;
    }

    const articleMatch =
      node.pp === 1
        ? text.match(ARTICLE_DIGIT_RE) || text.match(ARTICLE_WORD_RE)
        : !node.parentId
          ? text.match(ARTICLE_DIGIT_RE)
          : null;
    if (articleMatch) {
      finishArticle();
      sawStructure = true;
      pendingHeading = null;
      const rawNum = articleMatch[1];
      let articleNumber = rawNum;
      if (!/^\d/.test(rawNum)) {
        const n = parseMongolianOrdinal(rawNum);
        if (n) articleNumber = String(n);
      }
      // "Төрийн албан хаагчийн нийтлэг эрх/Энэ зүйлийн гарчигт ... нэмсэн/" → гарчиг ба тэмдэглэл
      const titleParts = splitHeadingNote(articleMatch[2].replace(/^\.\s*/, '').trim());
      if (titleParts.note) amendmentNotes.push(titleParts.note);
      current = {
        order: articles.length + 1,
        partTitle,
        chapterNumber,
        chapterTitle,
        chapterNote,
        subChapterTitle,
        articleNumber,
        articleTitle: titleParts.title,
        repealed: node.struck,
        nodeId: node.id,
        clauses: titleParts.note ? [{ number: '', text: titleParts.note, kind: 'amendment_note', level: 0 }] : [],
        officialText: '',
        terms: [],
        contentHash: ''
      };
      continue;
    }

    if (node.pp === 1 && SUBCHAPTER_RE.test(text)) {
      finishArticle();
      subChapterTitle = text;
      continue;
    }

    if (!sawStructure) {
      if (node.parentId === '' && header.length < 6 && !text.startsWith('-') && !/[:;,]$/.test(text) && preamble.length === 0) header.push(text);
      else preamble.push(text);
      continue;
    }

    if (articles.length > 0 || current) {
      if (isClosingLine(text) && !CLAUSE_RE.test(text)) {
        finishArticle();
        inClosing = true;
        closing.push(text);
        continue;
      }
    }

    if (!current) {
      if (isAmendmentNote(text, node.style)) amendmentNotes.push(text);
      else preamble.push(text);
      continue;
    }

    if (isAmendmentNote(text, node.style)) {
      current.clauses.push({ number: '', text, kind: 'amendment_note', level: 0 });
      amendmentNotes.push(text);
      continue;
    }

    const cm = text.match(CLAUSE_RE);
    if (cm) {
      const number = cm[1];
      const level = number.split('.').length - 1;
      const kind: ParsedClause['kind'] = level >= 2 ? 'subclause' : 'clause';
      current.clauses.push({ number, text: cm[2].trim(), kind, level, ...(node.struck ? { struck: true } : {}) });
      const term = node.struck ? null : extractTerm(cm[2].trim());
      if (term) current.terms.push({ ...term, clauseNumber: number });
      continue;
    }
    const sm = text.match(SUBCLAUSE_SLASH_RE);
    if (sm) {
      current.clauses.push({ number: `${sm[1]}/`, text: sm[2].trim(), kind: 'subclause', level: 1, ...(node.struck ? { struck: true } : {}) });
      continue;
    }
    current.clauses.push({ number: '', text, kind: 'paragraph', level: 0, ...(node.struck ? { struck: true } : {}) });
  }
  finishArticle();

  if (!articles.length) throw new Error('Хуулийн зүйл танигдсангүй');

  const actType = header[0] ?? '';
  const dateNode = header.find((h) => parseMongolianDate(h));
  const enacted = dateNode ? parseMongolianDate(dateNode) : null;
  const place = header.find((h) => /хот$/i.test(h)) ?? '';
  const officialName =
    header.filter((h) => h !== actType && h !== dateNode && h !== place && !h.startsWith('/')).pop() ?? actType;
  const editionNote = [...header, ...preamble].find((p) => /^\/Шинэчилсэн найруулга\/$/i.test(p)) ?? '';
  const cleanPreamble = preamble.filter((p) => p !== editionNote);

  const effective = findEffectiveDate(articles);
  const lastAmendment = findLastAmendment(amendmentNotes);
  const { status, note } = detectLegalStatus($, officialName);
  const chapters = new Set(articles.map((a) => `${a.partTitle}|${a.chapterNumber}`).filter((k) => !k.endsWith('|')));

  const contentHash = sha256(articles.map((a) => a.contentHash).join('|'));

  return {
    officialName,
    actType,
    enactedDate: enacted?.iso ?? null,
    enactedDateLabel: dateNode ?? '',
    place,
    editionNote,
    legalStatus: status,
    legalStatusNote: note,
    effectiveDate: effective.iso,
    effectiveDateNote: effective.note,
    lastAmendmentDate: lastAmendment,
    preamble: cleanPreamble,
    closing,
    amendmentNotes,
    chapterCount: chapters.size,
    articleCount: articles.length,
    articles,
    contentHash
  };
}

export function formatClauseNumber(c: { number: string; kind: string }): string {
  if (!c.number) return '';
  return c.number.endsWith('/') ? `${c.number}` : `${c.number}.`;
}

function findEffectiveDate(articles: ParsedArticle[]): { iso: string | null; note: string } {
  const EFFECT_RE = /(дагаж мөрдөнө|хүчин төгөлдөр болно|хүчин төгөлдөр болгосугай|мөрдөж эхэлнэ)/i;
  // Хуулийг бүхэлд нь хамаарах заалтыг ("Энэ хуулийг ... дагаж мөрдөнө") тодорхой заалтуудын тусгай хугацаанаас түрүүлж авна.
  for (let i = articles.length - 1; i >= Math.max(0, articles.length - 4); i--) {
    for (const c of articles[i].clauses) {
      if (!/^(Энэ хуулийг|Монгол Улсын Үндсэн хуулийг)\s/u.test(c.text) || !EFFECT_RE.test(c.text)) continue;
      const d = parseMongolianDate(c.text);
      if (d)
        return {
          iso: d.iso,
          note: `${articles[i].articleNumber} дүгээр зүйлийн ${c.number || ''} хэсэгт заасан огноо. Хуулийн зарим заалт өөр хугацаанаас мөрдөгдөж болзошгүй тул эхийг шалгана уу.`
        };
    }
  }
  for (let i = articles.length - 1; i >= Math.max(0, articles.length - 4); i--) {
    for (const c of articles[i].clauses) {
      if (EFFECT_RE.test(c.text)) {
        const d = parseMongolianDate(c.text);
        if (d) {
          return {
            iso: d.iso,
            note: `${articles[i].articleNumber} дүгээр зүйлийн ${c.number || ''} хэсэгт заасан огноо. Хуулийн зарим заалт өөр хугацаанаас мөрдөгдөж болзошгүй тул эхийг шалгана уу.`
          };
        }
        return { iso: null, note: `Хуулийн ${articles[i].articleNumber} дүгээр зүйлд заасан: "${c.text.slice(0, 200)}"` };
      }
    }
  }
  return { iso: null, note: 'Дагаж мөрдөж эхэлсэн огноог хуулийн эхэд тусгайлан заагаагүй тул автоматаар тогтоох боломжгүй.' };
}

/**
 * Нэмэлт өөрчлөлтийн тэмдэглэл бүрийн эхний огноо нь өөрчлөлт оруулсан хуулийн огноо байдаг
 * ("/Энэ хэсгийг 2019 оны ... -ний өдрийн хуулиар .../"). Дараагийн огноонууд нь ихэвчлэн
 * мөрдөж эхлэх хугацаа тул тооцохгүй; ирээдүйн огноог мөн хасна.
 */
function findLastAmendment(notes: string[], today = new Date().toISOString().slice(0, 10)): string | null {
  let max: string | null = null;
  for (const n of notes) {
    const m = [...n.matchAll(AMEND_DATE_RE)][0];
    if (!m) continue;
    const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    if (iso > today) continue;
    if (!max || iso > max) max = iso;
  }
  return max;
}

export interface ArticleDiff {
  added: { articleNumber: string; articleTitle: string }[];
  removed: { articleNumber: string; articleTitle: string }[];
  changed: { articleNumber: string; articleTitle: string; before: string; after: string }[];
}

export function diffArticles(
  before: { articleNumber: string; articleTitle: string; officialText: string }[],
  after: { articleNumber: string; articleTitle: string; officialText: string }[]
): ArticleDiff {
  const b = new Map(before.map((a) => [a.articleNumber, a]));
  const a = new Map(after.map((x) => [x.articleNumber, x]));
  const diff: ArticleDiff = { added: [], removed: [], changed: [] };
  for (const [num, art] of a) {
    const prev = b.get(num);
    if (!prev) diff.added.push({ articleNumber: num, articleTitle: art.articleTitle });
    else if (prev.officialText !== art.officialText || prev.articleTitle !== art.articleTitle)
      diff.changed.push({ articleNumber: num, articleTitle: art.articleTitle, before: prev.officialText, after: art.officialText });
  }
  for (const [num, art] of b) if (!a.has(num)) diff.removed.push({ articleNumber: num, articleTitle: art.articleTitle });
  return diff;
}
