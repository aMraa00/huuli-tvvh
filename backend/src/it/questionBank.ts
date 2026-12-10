/**
 * IT Academy-ийн асуулт, картыг үүсгэнэ.
 *  - Гараар бичсэн асуулт (бүлэг бүрийн questions) → provenance: original_practice
 *  - Лавлах сангаас (товчлол, функц, өргөтгөл, нэр томьёо, дүрс) механикаар → source_based_practice
 *  - Тооцоолж гаргасан (нэгж, тооллын систем) → original_practice
 * Нэг ч асуултыг бодит шалгалтад орсон гэж тэмдэглэхгүй.
 * Сонголтот асуултын зөв хариултын байрлалыг бүлэг бүрт A→B→C→D дарааллаар тэнцвэржүүлнэ.
 */
import type { Types } from 'mongoose';
import { hashSeed, seededShuffle } from '../services/contentGenerator.js';
import { normalizeText } from '../utils/text.js';
import { CHAPTERS } from './chapters/index.js';
import { EXCEL_ERRORS, EXCEL_FUNCTIONS, VERSION_LABEL } from './excelFunctions.js';
import { EXT_CATEGORY_LABEL, FILE_EXTENSIONS } from './fileExtensions.js';
import { DEVICE_KIND_LABEL, DEVICES, ICONS } from './icons.js';
import { SHORTCUT_APPS, SHORTCUTS, normalizeKeys, type ShortcutApp } from './shortcuts.js';
import type { ChapterData, Difficulty, HandQuestion, ItSource } from './types.js';

export interface ItGenQuestion {
  dedupeKey: string;
  generator: string;
  category: 'it';
  topicType: 'it_chapter';
  topicId: Types.ObjectId;
  topicLabel: string;
  provenance: 'source_based_practice' | 'original_practice';
  skill?: string;
  media?: { table?: string[][]; icon?: string };
  questionType: 'single_choice' | 'true_false' | 'fill_blank' | 'short_answer' | 'matching';
  questionText: string;
  options?: { id: string; text: string }[];
  pairs?: { id: string; left: string; right: string }[];
  correctAnswer: unknown;
  acceptedAnswers?: string[];
  explanation: string;
  difficulty: Difficulty;
  sourceReference: Record<string, unknown>;
  tags?: string[];
}

export interface ItGenFlashcard {
  dedupeKey: string;
  generator: string;
  category: 'it';
  topicType: 'it_chapter';
  topicId: Types.ObjectId;
  topicLabel: string;
  front: string;
  back: string;
  explanation?: string;
  difficulty: Difficulty;
  sourceReference: Record<string, unknown>;
}

const APP_CHAPTER: Record<ShortcutApp, string> = { windows: 'windows', word: 'word', excel: 'excel', powerpoint: 'powerpoint', browser: 'internet' };
const LETTERS = ['a', 'b', 'c', 'd'];
const short = (s: string) => hashSeed(normalizeText(s)).toString(36);

function ref(src: ItSource, note?: string) {
  return { title: src.title, url: src.url, publisher: src.publisher, note };
}

export function buildItContent(chapterIds: Map<string, Types.ObjectId>) {
  const qs: ItGenQuestion[] = [];
  const fcs: ItGenFlashcard[] = [];
  const bySlug = new Map(CHAPTERS.map((c) => [c.slug, c]));
  const slot = new Map<string, number>();

  const ctx = (slug: string) => {
    const ch = bySlug.get(slug);
    const id = chapterIds.get(slug);
    if (!ch || !id) throw new Error(`IT бүлэг олдсонгүй: ${slug}`);
    return { ch, id };
  };

  /** Зөв хариултыг бүлгийн дараалсан байрлалд (A, B, C, D ...) тавина. */
  function choice(slug: string, correct: string, distractors: string[], seed: string) {
    const seen = new Set([normalizeText(correct)]);
    const ds: string[] = [];
    for (const d of distractors) {
      const k = normalizeText(d);
      if (!d || seen.has(k)) continue;
      seen.add(k);
      ds.push(d);
      if (ds.length === 3) break;
    }
    if (ds.length < 3) return null;
    const n = slot.get(slug) ?? 0;
    slot.set(slug, n + 1);
    const pos = (n + (hashSeed(seed) % 4)) % 4;
    const texts = seededShuffle(ds, seed);
    texts.splice(pos, 0, correct);
    return { options: texts.map((text, i) => ({ id: LETTERS[i], text })), correctId: LETTERS[pos] };
  }

  function push(slug: string, q: Omit<ItGenQuestion, 'category' | 'topicType' | 'topicId' | 'topicLabel'>) {
    const { ch, id } = ctx(slug);
    qs.push({ category: 'it', topicType: 'it_chapter', topicId: id, topicLabel: ch.title, ...q });
  }

  function mc(slug: string, key: string, generator: string, text: string, correct: string, pool: string[], extra: Partial<ItGenQuestion> & { explanation: string; sourceReference: Record<string, unknown> }) {
    const c = choice(slug, correct, seededShuffle(pool, `${key}:pool`), key);
    if (!c) return;
    push(slug, {
      dedupeKey: key,
      generator,
      provenance: 'source_based_practice',
      questionType: 'single_choice',
      questionText: text,
      options: c.options,
      correctAnswer: c.correctId,
      difficulty: 'medium',
      ...extra
    });
  }

  // ------------------------------------------------------------ гараар бичсэн
  for (const ch of CHAPTERS) {
    const src = ref(ch.sources[0], `${ch.number}-р бүлэг: ${ch.title}`);
    for (const h of ch.questions) addHand(ch, h, src);
  }

  function addHand(ch: ChapterData, h: HandQuestion, src: Record<string, unknown>) {
    const media = 'table' in h && h.table ? { table: h.table } : 'icon' in h && h.icon ? { icon: h.icon } : undefined;
    const common = { generator: 'auto:it:manual', provenance: 'original_practice' as const, skill: h.skill, media, difficulty: h.diff ?? 'medium', sourceReference: src };
    if ('tf' in h) {
      push(ch.slug, { ...common, dedupeKey: `it:${ch.slug}:tf:${short(h.tf)}`, questionType: 'true_false', questionText: h.tf, correctAnswer: h.v, explanation: h.e });
    } else if ('fill' in h) {
      push(ch.slug, {
        ...common,
        dedupeKey: `it:${ch.slug}:fill:${short(h.fill)}`,
        questionType: 'short_answer',
        questionText: h.fill,
        correctAnswer: h.a,
        acceptedAnswers: h.alt ?? [],
        explanation: h.e
      });
    } else {
      const key = `it:${ch.slug}:mc:${short(h.q)}`;
      const c = choice(ch.slug, h.a, h.d, key);
      if (!c) throw new Error(`Сонголт дутуу: ${h.q}`);
      push(ch.slug, { ...common, dedupeKey: key, questionType: 'single_choice', questionText: h.q, options: c.options, correctAnswer: c.correctId, explanation: h.e });
    }
  }

  // ------------------------------------------------------------ товчлол
  for (const s of SHORTCUTS) {
    const app = SHORTCUT_APPS[s.app];
    const src = { ...ref({ ...app.source, publisher: s.app === 'browser' ? 'Google' : 'Microsoft' }) };
    const sameApp = SHORTCUTS.filter((o) => o.app === s.app && o.id !== s.id && normalizeText(o.mn) !== normalizeText(s.mn));
    const k = s.id.replace(/[^a-z0-9+:]/g, (c) => `_${c.charCodeAt(0).toString(16)}`);
    const where = s.app === 'browser' ? 'Вэб хөтөчид' : `${app.label}-д`;
    mc(APP_CHAPTER[s.app], `it:sc:k2a:${k}`, 'auto:it:shortcut-action', `${where} ${s.keys} товчлол юу хийх вэ?`, s.mn, sameApp.map((o) => o.mn), {
      skill: 'shortcut',
      difficulty: 'easy',
      explanation: `${s.keys} — ${s.mn} (${s.action}).${s.note ? ' ' + s.note : ''}`,
      sourceReference: src
    });
    mc('shortcuts', `it:sc:a2k:${k}`, 'auto:it:shortcut-keys', `${where} "${s.mn}" үйлдлийн товчлол аль нь вэ?`, s.keys, sameApp.map((o) => o.keys), {
      skill: 'shortcut',
      explanation: `${s.mn} — ${s.keys}.${s.note ? ' ' + s.note : ''}`,
      sourceReference: src
    });
    // «Ctrl+Arrow» гэх мэт ерөнхий сум заасан товчлолыг нэг утгатай бичиж оруулах боломжгүй.
    if (!/arrow/i.test(s.keys)) push('shortcuts', {
      dedupeKey: `it:sc:type:${k}`,
      generator: 'auto:it:shortcut-type',
      provenance: 'source_based_practice',
      skill: 'shortcut_keys',
      questionType: 'short_answer',
      questionText: `${app.label}: "${s.mn}" товчлолыг оруулна уу.`,
      correctAnswer: normalizeKeys(s.keys),
      acceptedAnswers: [s.keys],
      explanation: `${s.keys} — ${s.mn}.`,
      difficulty: 'medium',
      sourceReference: src
    });
    const { id } = ctx(APP_CHAPTER[s.app]);
    fcs.push({ dedupeKey: `it:fc:sc:${k}`, generator: 'auto:it:fc-shortcut', category: 'it', topicType: 'it_chapter', topicId: id, topicLabel: app.label, front: `${app.label}: ${s.keys}`, back: s.mn, explanation: s.note, difficulty: 'easy', sourceReference: src });
  }

  // ------------------------------------------------------------ Excel функц
  const fnSrc = ref({ title: 'Microsoft Support — Excel functions (alphabetical)', url: 'https://support.microsoft.com/en-us/office/excel-functions-alphabetical-b3944572-255d-4efb-bb96-c6d90033e188', publisher: 'Microsoft' });
  for (const f of EXCEL_FUNCTIONS) {
    const k = f.name.toLowerCase();
    const sameGroup = EXCEL_FUNCTIONS.filter((o) => o.name !== f.name && o.group === f.group).map((o) => o.name);
    const others = EXCEL_FUNCTIONS.filter((o) => o.name !== f.name).map((o) => o.name);
    mc('excel', `it:xl:purpose:${k}`, 'auto:it:excel-purpose', `Excel-ийн аль функц: "${f.purpose}"`, f.name, [...sameGroup, ...others], {
      skill: 'excel_function',
      explanation: `${f.name}: ${f.syntax}. ${f.purpose}`,
      sourceReference: fnSrc
    });
    if (!f.volatile && f.example.table.length) {
      const table = toGrid(f.example.table);
      const numeric = /^-?\d+(\.\d+)?$/.test(f.example.result);
      push('excel', {
        dedupeKey: `it:xl:result-fill:${k}`,
        generator: 'auto:it:excel-result',
        provenance: 'source_based_practice',
        skill: 'formula_result',
        media: { table },
        questionType: 'short_answer',
        questionText: `Хүснэгтэд ${f.example.formula} томьёо ямар үр дүн өгөх вэ?`,
        correctAnswer: f.example.result,
        acceptedAnswers: numeric && f.example.result.includes('.') ? [String(Number(Number(f.example.result).toFixed(2)))] : [],
        explanation: `${f.example.formula} → ${f.example.result}.${f.example.explain ? ' ' + f.example.explain : ''} (${f.syntax})`,
        difficulty: 'hard',
        sourceReference: fnSrc
      });
    }
    if (f.version !== 'all') {
      const labels = Object.values(VERSION_LABEL).filter((l) => l !== VERSION_LABEL.all);
      mc('excel', `it:xl:version:${k}`, 'auto:it:excel-version', `${f.name} функц Excel-ийн аль хувилбараас ашиглах боломжтой вэ?`, VERSION_LABEL[f.version], labels, {
        skill: 'excel_version',
        difficulty: 'hard',
        explanation: `${f.name}: ${VERSION_LABEL[f.version]}. Хуучин хувилбарт #NAME? алдаа гарна.`,
        sourceReference: fnSrc
      });
    }
    fcs.push({ dedupeKey: `it:fc:xl:${k}`, generator: 'auto:it:fc-excel', category: 'it', topicType: 'it_chapter', topicId: ctx('excel').id, topicLabel: 'Excel функц', front: f.name, back: `${f.syntax}\n${f.purpose}`, difficulty: 'medium', sourceReference: fnSrc });
  }
  for (const e of EXCEL_ERRORS) {
    const k = e.code.replace(/[^A-Z0-9]/gi, '').toLowerCase() || 'hash';
    mc('excel', `it:xl:err-cause:${k}`, 'auto:it:excel-error', `Excel-д ${e.code} алдаа юунаас үүсдэг вэ?`, e.cause, EXCEL_ERRORS.filter((o) => o.code !== e.code).map((o) => o.cause), {
      skill: 'excel_error',
      explanation: `${e.code}: ${e.cause} Засах: ${e.fix}`,
      sourceReference: fnSrc
    });
    mc('excel', `it:xl:err-code:${k}`, 'auto:it:excel-error', `"${e.example}" нөхцөлд ямар алдаа гарах вэ?`, e.code, EXCEL_ERRORS.filter((o) => o.code !== e.code).map((o) => o.code), {
      skill: 'excel_error',
      explanation: `${e.code}: ${e.cause}`,
      sourceReference: fnSrc
    });
  }

  // ------------------------------------------------------------ файлын өргөтгөл
  const extSrc = ref({ title: 'Microsoft Support — File formats that are supported in Word/Excel/PowerPoint', url: 'https://support.microsoft.com/en-us/office/file-formats-that-are-supported-in-word-a9b2a8e1-de8b-4bf9-bd6f-87b0fa3f3f8b', publisher: 'Microsoft' });
  for (const x of FILE_EXTENSIONS) {
    const k = x.ext.slice(1);
    const others = FILE_EXTENSIONS.filter((o) => o.ext !== x.ext);
    const sameCat = others.filter((o) => o.category === x.category);
    mc('files-folders', `it:ext:meaning:${k}`, 'auto:it:ext-meaning', `"${x.ext}" өргөтгөлтэй файл юу вэ?`, x.mn, [...sameCat, ...others].map((o) => o.mn), {
      skill: 'file_extension',
      difficulty: 'easy',
      explanation: `${x.ext} — ${x.name}: ${x.mn}. Нээх программ: ${x.apps}.`,
      sourceReference: extSrc
    });
    mc('files-folders', `it:ext:which:${k}`, 'auto:it:ext-which', `"${x.mn}" аль өргөтгөлтэй вэ?`, x.ext, [...sameCat, ...others].map((o) => o.ext), {
      skill: 'file_extension',
      explanation: `${x.mn} — ${x.ext} (${x.name}).`,
      sourceReference: extSrc
    });
    mc('files-folders', `it:ext:cat:${k}`, 'auto:it:ext-category', `"${x.ext}" өргөтгөлтэй файл аль ангилалд хамаарах вэ?`, EXT_CATEGORY_LABEL[x.category], Object.values(EXT_CATEGORY_LABEL), {
      skill: 'file_extension',
      difficulty: 'easy',
      explanation: `${x.ext} — ${EXT_CATEGORY_LABEL[x.category]} (${x.name}).`,
      sourceReference: extSrc
    });
    fcs.push({ dedupeKey: `it:fc:ext:${k}`, generator: 'auto:it:fc-ext', category: 'it', topicType: 'it_chapter', topicId: ctx('files-folders').id, topicLabel: 'Файлын өргөтгөл', front: x.ext, back: `${x.name} — ${x.mn}`, explanation: x.risk, difficulty: 'easy', sourceReference: extSrc });
  }
  const risky = FILE_EXTENSIONS.filter((x) => x.risk);
  const safe = FILE_EXTENSIONS.filter((x) => !x.risk && ['image', 'audio', 'document'].includes(x.category) && x.ext !== '.docm');
  for (const r of risky) {
    mc('security', `it:ext:risk:${r.ext.slice(1)}`, 'auto:it:ext-risk', 'Үл таних хүнээс имэйлээр ирсэн дараах хавсралтуудаас аль нь хамгийн их эрсдэлтэй вэ?', r.ext, safe.map((s) => s.ext), {
      skill: 'file_extension',
      explanation: `${r.ext} (${r.name}): ${r.risk}`,
      sourceReference: ref({ title: 'CISA — Recognize and Report Phishing', url: 'https://www.cisa.gov/secure-our-world/recognize-and-report-phishing', publisher: 'CISA' })
    });
  }

  // ------------------------------------------------------------ тоног төхөөрөмжийн ангилал
  const hwSrc = ref(ctx('hardware').ch.sources[0]);
  for (const d of DEVICES) {
    mc('hardware', `it:hw:kind:${short(d.name)}`, 'auto:it:device-kind', `${d.name} ямар төрлийн төхөөрөмж вэ?`, DEVICE_KIND_LABEL[d.kind], Object.values(DEVICE_KIND_LABEL), {
      skill: 'device',
      difficulty: 'easy',
      explanation: `${d.name} — ${DEVICE_KIND_LABEL[d.kind]}.`,
      sourceReference: hwSrc
    });
  }

  const STAGE = { input: 'Оролт (Input)', output: 'Гаралт (Output)', storage: 'Хадгалалт (Storage)' } as const;
  const ipos = [...Object.values(STAGE), 'Боловсруулалт (Processing)'];
  const basicsSrc = ref(ctx('computer-basics').ch.sources[0], 'IPOS загвар');
  for (const d of DEVICES) {
    if (d.kind === 'io') continue;
    mc('computer-basics', `it:ipos:${short(d.name)}`, 'auto:it:ipos', `IPOS загварт ${d.name} аль үйлдэлд хамаарах вэ?`, STAGE[d.kind], ipos, {
      skill: 'device',
      difficulty: 'easy',
      explanation: `${d.name} — ${STAGE[d.kind]}. Боловсруулалтыг процессор (CPU) гүйцэтгэнэ.`,
      sourceReference: basicsSrc
    });
  }

  // ------------------------------------------------------------ дүрс
  for (const ic of ICONS) {
    const same = ICONS.filter((o) => o.icon !== ic.icon && o.group === ic.group).map((o) => o.mn);
    const all = ICONS.filter((o) => o.icon !== ic.icon).map((o) => o.mn);
    mc(ic.chapter, `it:icon:${ic.icon.toLowerCase()}`, 'auto:it:icon', 'Зурган дээрх дүрс ихэвчлэн ямар командыг илэрхийлдэг вэ?', ic.mn, [...same, ...all], {
      skill: 'icon',
      media: { icon: ic.icon },
      difficulty: 'easy',
      explanation: `Энэ дүрс ихэвчлэн "${ic.mn}" (${ic.en}) командыг илэрхийлнэ. Дүрс нь программаас хамааран бага зэрэг өөр харагдаж болох ерөнхий сургалтын дүрслэл.`,
      sourceReference: ref({ title: 'Lucide icons (ISC License) — ерөнхий сургалтын дүрслэл', url: 'https://lucide.dev', publisher: 'Lucide' })
    });
  }

  // ------------------------------------------------------------ нэр томьёо
  for (const ch of CHAPTERS) {
    const src = ref(ch.sources[0], `${ch.number}-р бүлэг: ${ch.title}`);
    const localTerms = ch.terms;
    const allTerms = CHAPTERS.flatMap((c) => c.terms);
    for (const t of localTerms) {
      const k = `it:term:${ch.slug}:${short(t.en)}`;
      const label = t.abbr ? `${t.abbr} (${t.en})` : t.en;
      const pool = [...localTerms, ...allTerms].filter((o) => o.en !== t.en);
      mc(ch.slug, `${k}:mn`, 'auto:it:term-mn', `"${label}" нэр томьёоны утгыг сонгоно уу.`, `${t.mn} — ${t.def}`, pool.map((o) => `${o.mn} — ${o.def}`), {
        skill: 'term',
        difficulty: 'easy',
        explanation: `${label} — ${t.mn}: ${t.def}.`,
        sourceReference: src
      });
      mc(ch.slug, `${k}:def`, 'auto:it:term-def', `"${t.def}" гэсэн тодорхойлолтод тохирох нэр томьёо аль нь вэ?`, label, pool.map((o) => (o.abbr ? `${o.abbr} (${o.en})` : o.en)), {
        skill: 'term',
        explanation: `${label} — ${t.mn}: ${t.def}.`,
        sourceReference: src
      });
      if (t.abbr) {
        const abbrPool = allTerms.filter((o) => o.abbr && o.abbr !== t.abbr).map((o) => o.en);
        mc(ch.slug, `${k}:abbr`, 'auto:it:term-abbr', `${t.abbr} товчлолын бүтэн нэр аль нь вэ?`, t.en, abbrPool, {
          skill: 'term',
          explanation: `${t.abbr} = ${t.en} (${t.mn}).`,
          sourceReference: src
        });
      }
      fcs.push({ dedupeKey: `${k}:fc`, generator: 'auto:it:fc-term', category: 'it', topicType: 'it_chapter', topicId: ctx(ch.slug).id, topicLabel: ch.title, front: label, back: `${t.mn} — ${t.def}`, difficulty: 'easy', sourceReference: src });
    }
    // Нэр томьёоны хослуулах асуулт (IT Match тоглоомд мөн ашиглана)
    const usable = localTerms.filter((t) => t.mn.length <= 60);
    for (let i = 0; i + 4 <= usable.length; i += 4) {
      const group = usable.slice(i, i + 4);
      push(ch.slug, {
        dedupeKey: `it:term:${ch.slug}:match:${i / 4}`,
        generator: 'auto:it:term-match',
        provenance: 'source_based_practice',
        skill: 'term_match',
        questionType: 'matching',
        questionText: `${ch.title}: нэр томьёог Монгол нэртэй нь хослуулна уу.`,
        pairs: group.map((t, j) => ({ id: `p${j}`, left: t.abbr ? `${t.abbr} (${t.en})` : t.en, right: t.mn })),
        correctAnswer: Object.fromEntries(group.map((_, j) => [`p${j}`, `p${j}`])),
        explanation: group.map((t) => `${t.abbr ?? t.en} — ${t.mn}`).join('; '),
        difficulty: 'medium',
        sourceReference: src
      });
    }
  }

  // ------------------------------------------------------------ нэгж, тооллын систем
  buildUnitQuestions(push, mc);

  return { questions: qs, flashcards: fcs };
}

/** example.table-ийг баганын үсэг, мөрийн дугаартай сүлжээ болгоно (асуултын хүснэгт). */
export function toGrid(table: (string | number)[][]): string[][] {
  const width = Math.max(...table.map((r) => r.length));
  const head = ['', ...Array.from({ length: width }, (_, i) => String.fromCharCode(65 + i))];
  return [head, ...table.map((r, i) => [String(i + 1), ...Array.from({ length: width }, (_, j) => String(r[j] ?? ''))])];
}

type Push = (slug: string, q: Omit<ItGenQuestion, 'category' | 'topicType' | 'topicId' | 'topicLabel'>) => void;
type Mc = (
  slug: string,
  key: string,
  generator: string,
  text: string,
  correct: string,
  pool: string[],
  extra: Partial<ItGenQuestion> & { explanation: string; sourceReference: Record<string, unknown> }
) => void;

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : String(Number(n.toFixed(3))));

function buildUnitQuestions(push: Push, mc: Mc) {
  const S = 'units-number-systems';
  const src = { title: 'NIST — Prefixes for binary multiples', url: 'https://physics.nist.gov/cuu/Units/binary.html', publisher: 'NIST', note: '1 KB = 1024 байт гэсэн уламжлалт тооцоо' };
  const base = { provenance: 'original_practice' as const, sourceReference: src };

  // Нэгж хөрвүүлэх (1024)
  const conv: [number, string, string, number][] = [
    [1, 'GB', 'MB', 1024],
    [2, 'GB', 'MB', 1024],
    [4, 'GB', 'MB', 1024],
    [8, 'GB', 'MB', 1024],
    [0.5, 'GB', 'MB', 1024],
    [1, 'MB', 'KB', 1024],
    [3, 'MB', 'KB', 1024],
    [1, 'TB', 'GB', 1024],
    [2, 'TB', 'GB', 1024],
    [2, 'KB', 'байт', 1024],
    [4, 'KB', 'байт', 1024],
    [2048, 'MB', 'GB', 1 / 1024],
    [5120, 'MB', 'GB', 1 / 1024],
    [3072, 'KB', 'MB', 1 / 1024],
    [16, 'байт', 'бит', 8],
    [4, 'байт', 'бит', 8],
    [64, 'бит', 'байт', 1 / 8]
  ];
  for (const [v, from, to, f] of conv) {
    const r = v * f;
    const wrong = [v * (f >= 1 ? 1000 : 1 / 1000), v * (f >= 1 ? f * 8 : f / 8), v * (f >= 1 ? f / 2 : f * 2), r + (f >= 1 ? 24 : 1)].map(fmt);
    mc(S, `it:unit:conv:${v}${from}${to}`, 'auto:it:unit-convert', `${fmt(v)} ${from} хэдэн ${to} вэ? (1 KB = 1024 байт, 1 байт = 8 бит гэж тооцно)`, fmt(r), wrong, {
      ...base,
      skill: 'unit_calc',
      difficulty: 'easy',
      explanation: `${fmt(v)} ${from} × ${f >= 1 ? fmt(f) : '1/' + fmt(1 / f)} = ${fmt(r)} ${to}.`
    });
  }
  // Татах хугацаа (аравтын угтвар)
  const dl: [number, number][] = [
    [100, 80],
    [50, 100],
    [200, 40],
    [25, 20],
    [500, 100],
    [10, 8]
  ];
  for (const [mb, mbps] of dl) {
    const sec = (mb * 8) / mbps;
    mc(S, `it:unit:dl:${mb}:${mbps}`, 'auto:it:unit-download', `${mb} МБ файлыг ${mbps} Mbps хурдтай холболтоор онолын хувьд хэдэн секундэд татах вэ? (1 МБ = 8 Мбит гэж тооцно)`, fmt(sec), [sec * 8, sec / 8, mb / mbps, sec + 2].map(fmt), {
      ...base,
      skill: 'unit_calc',
      difficulty: 'hard',
      explanation: `${mb} МБ × 8 = ${mb * 8} Мбит; ${mb * 8} ÷ ${mbps} = ${fmt(sec)} секунд.`
    });
  }
  // Багтаамж
  const cap: [number, number][] = [
    [4, 16],
    [2, 8],
    [5, 10],
    [256, 1]
  ];
  for (const [itemMb, gb] of cap) {
    const n = Math.floor((gb * 1024) / itemMb);
    mc(S, `it:unit:cap:${itemMb}:${gb}`, 'auto:it:unit-capacity', `Нэг файл ${itemMb} MB бол ${gb} GB санах ойд хамгийн ихдээ хэдэн файл багтах вэ? (1 GB = 1024 MB)`, fmt(n), [Math.floor((gb * 1000) / itemMb), n * 2, Math.floor(n / 2), n + 4].map(fmt), {
      ...base,
      skill: 'unit_calc',
      difficulty: 'medium',
      explanation: `${gb} GB = ${gb * 1024} MB; ${gb * 1024} ÷ ${itemMb} = ${fmt(n)}.`
    });
  }

  // Тооллын систем
  const toBase = (n: number, b: number) => n.toString(b).toUpperCase();
  const near = (n: number) => [n + 1, n - 1, n + 2, n * 2, n + 8].filter((x) => x > 0 && x !== n);
  const nsSrc = { ...src, title: 'Тооллын систем — 14-р бүлэг', note: 'Тооцоолж гаргасан дасгал' };
  const nsBase = { provenance: 'original_practice' as const, sourceReference: nsSrc };
  const decs = [5, 6, 9, 10, 12, 13, 18, 25, 31, 37, 45, 64, 100, 127, 200, 255];
  for (const n of decs) {
    mc(S, `it:ns:d2b:${n}`, 'auto:it:numsys', `Аравтын ${n} тоог хоёртын системд хөрвүүлнэ үү.`, toBase(n, 2), near(n).map((x) => toBase(x, 2)), {
      ...nsBase,
      skill: 'number_system',
      difficulty: n > 60 ? 'hard' : 'medium',
      explanation: `${n}₁₀ = ${toBase(n, 2)}₂ (2-т дараалан хувааж үлдэгдлийг доороос дээш уншина).`
    });
    push(S, {
      ...nsBase,
      dedupeKey: `it:ns:b2d-fill:${n}`,
      generator: 'auto:it:numsys',
      skill: 'number_system',
      questionType: 'short_answer',
      questionText: `Хоёртын ${toBase(n, 2)} тоог аравтын системд хөрвүүлнэ үү.`,
      correctAnswer: String(n),
      explanation: `${toBase(n, 2)}₂ = ${binaryExpansion(n)} = ${n}₁₀.`,
      difficulty: n > 60 ? 'hard' : 'medium'
    });
  }
  const hexes = [10, 11, 15, 16, 26, 31, 42, 160, 171, 200, 255];
  for (const n of hexes) {
    mc(S, `it:ns:d2h:${n}`, 'auto:it:numsys', `Аравтын ${n} тоог арван зургаатын системд хөрвүүлнэ үү.`, toBase(n, 16), near(n).map((x) => toBase(x, 16)), {
      ...nsBase,
      skill: 'number_system',
      difficulty: 'hard',
      explanation: `${n} = ${Math.floor(n / 16)}·16 + ${n % 16} → ${toBase(n, 16)}₁₆.`
    });
    mc(S, `it:ns:h2d:${n}`, 'auto:it:numsys', `Арван зургаатын ${toBase(n, 16)} тоо аравтын системд хэд вэ?`, String(n), near(n).map(String), {
      ...nsBase,
      skill: 'number_system',
      difficulty: 'hard',
      explanation: `${toBase(n, 16)}₁₆ = ${Math.floor(n / 16)}·16 + ${n % 16} = ${n}.`
    });
  }
  const octs = [8, 9, 15, 20, 64];
  for (const n of octs) {
    mc(S, `it:ns:d2o:${n}`, 'auto:it:numsys', `Аравтын ${n} тоог наймтын системд хөрвүүлнэ үү.`, toBase(n, 8), near(n).map((x) => toBase(x, 8)), {
      ...nsBase,
      skill: 'number_system',
      difficulty: 'hard',
      explanation: `${n}₁₀ = ${toBase(n, 8)}₈.`
    });
  }
  const bins = [0b10110010, 0b11110000, 0b1010, 0b111111];
  for (const n of bins) {
    mc(S, `it:ns:b2h:${n}`, 'auto:it:numsys', `Хоёртын ${toBase(n, 2)} тоог арван зургаатын системд хөрвүүлнэ үү.`, toBase(n, 16), near(n).map((x) => toBase(x, 16)), {
      ...nsBase,
      skill: 'number_system',
      difficulty: 'hard',
      explanation: `Баруунаас 4 битээр бүлэглэнэ: ${toBase(n, 2).padStart(Math.ceil(toBase(n, 2).length / 4) * 4, '0').match(/.{4}/g)!.join(' ')} → ${toBase(n, 16)}₁₆.`
    });
  }
  const bits = [1, 2, 4, 8, 10, 16];
  for (const b of bits) {
    mc(S, `it:ns:bits:${b}`, 'auto:it:numsys', `${b} битээр хэдэн ялгаатай утга илэрхийлэх вэ?`, fmt(2 ** b), [2 ** b - 1, b * 2, 2 ** (b + 1), b ** 2 + 1].map(fmt), {
      ...nsBase,
      skill: 'number_system',
      difficulty: 'medium',
      explanation: `2^${b} = ${fmt(2 ** b)}.`
    });
  }
}

function binaryExpansion(n: number) {
  const bits = n.toString(2);
  return bits
    .split('')
    .map((b, i) => (b === '1' ? 2 ** (bits.length - 1 - i) : 0))
    .filter(Boolean)
    .join(' + ');
}
