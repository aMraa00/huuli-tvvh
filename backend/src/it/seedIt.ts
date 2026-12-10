import { createHash } from 'node:crypto';
import mongoose, { type Types } from 'mongoose';
import { ExamTemplate, Flashcard, ItChapter, Question } from '../models/index.js';
import { persist } from '../services/contentGenerator.js';
import { normalizeText } from '../utils/text.js';
import { CHAPTERS } from './chapters/index.js';
import { buildItContent } from './questionBank.js';

/** 18 бүлгийг кодонд тодорхойлсон агуулгаар шинэчилнэ (агуулгын эх нь repo дахь өгөгдөл). */
export async function seedItChapters() {
  const ids = new Map<string, Types.ObjectId>();
  for (const ch of CHAPTERS) {
    const { questions: _q, ...content } = ch;
    const searchText = normalizeText(
      [ch.title, ch.summary, ...ch.sections.map((s) => `${s.heading} ${s.body}`), ...ch.terms.map((t) => `${t.abbr ?? ''} ${t.en} ${t.mn} ${t.def}`)].join(' ')
    );
    const doc = await ItChapter.findOneAndUpdate(
      { slug: ch.slug },
      { $set: { ...content, searchText, contentUpdatedAt: new Date(), sources: ch.sources.map((s) => ({ ...s, accessedAt: new Date('2026-12-01') })) }, $setOnInsert: { status: 'published' } },
      { upsert: true, new: true }
    );
    ids.set(ch.slug, doc._id);
  }
  return ids;
}

export async function seedItTemplates(ids: Map<string, Types.ObjectId>) {
  const id = (slug: string) => ids.get(slug)!;
  const templates: Record<string, unknown>[] = [
    {
      slug: 'it-quick',
      title: 'МТ: Хурдан дадлага (10 асуулт, 10 минут)',
      description: 'Бүх бүлгээс санамсаргүй 10 асуулт. Дадлагын горимд хариу шууд харагдана.',
      examType: 'it',
      categories: ['it'],
      questionCount: 10,
      duration: 10,
      defaultMode: 'practice',
      order: 20
    },
    {
      slug: 'it-mixed',
      title: 'МТ: Холимог шалгалт',
      description: 'Бүх 18 бүлгээс. Асуултын тоо, хугацаа, хүндрэлийг шалгалт эхлэхээс өмнө өөрчилж болно.',
      examType: 'it',
      categories: ['it'],
      questionCount: 30,
      duration: 30,
      order: 21
    },
    {
      slug: 'it-custom-15',
      title: 'Custom Practice Exam — МТ 15 асуулт',
      description:
        'Өмнөх журмын шалгалтад мэдээллийн технологийн 15 асуулт ордог байсан гэсэн мэдээлэлд суурилсан ДАДЛАГЫН загвар. Албан ёсны бүтэц, асуултын агуулга баталгаажаагүй тул албан ёсны шалгалт гэж үзэхгүй. Хүчин төгөлдөр журмыг csc.gov.mn-ээс шалгана уу.',
      examType: 'it',
      categories: ['it'],
      structure: 'custom',
      sourceNote: 'Албан ёсны эх сурвалжаар баталгаажаагүй. Админ өөрчилж болно.',
      questionCount: 15,
      duration: 15,
      isOfficialStandard: false,
      order: 22
    },
    {
      slug: 'it-practical',
      title: 'МТ: Практик ур чадварын шалгалт (100 асуулт)',
      description: 'Албан ёсны бүтэц БИШ. Word 25, Excel 35, Windows 15, PowerPoint 10, цахим шуудан 5, аюулгүй байдал 10 асуулт. Админ хуваарилалтыг өөрчилж болно.',
      examType: 'it',
      categories: ['it'],
      structure: 'custom',
      questionCount: 100,
      duration: 90,
      isOfficialStandard: false,
      questionDistribution: [
        { label: 'Word', category: 'it', topicIds: [id('word')], count: 25 },
        { label: 'Excel', category: 'it', topicIds: [id('excel')], count: 35 },
        { label: 'Windows', category: 'it', topicIds: [id('windows'), id('files-folders')], count: 15 },
        { label: 'PowerPoint', category: 'it', topicIds: [id('powerpoint')], count: 10 },
        { label: 'Цахим шуудан', category: 'it', topicIds: [id('email')], count: 5 },
        { label: 'Аюулгүй байдал', category: 'it', topicIds: [id('security')], count: 10 }
      ],
      order: 23
    },
    {
      slug: 'it-adaptive',
      title: 'МТ: Сул талд төвлөрсөн шалгалт (adaptive)',
      description: 'Таны алдсан асуулт (~40%), алдаа ихтэй бүлэг (~30%), үлдсэнийг ерөнхий сангаас сонгоно. Түүх байхгүй бол ерөнхий сангаас.',
      examType: 'adaptive',
      categories: ['it'],
      questionCount: 20,
      duration: 20,
      order: 24
    },
    {
      slug: 'it-mistakes',
      title: 'МТ: Алдсан асуултын давтлага',
      description: 'Мэдээллийн технологийн хэсэгт алдсан асуултуудаас.',
      examType: 'mistakes',
      categories: ['it'],
      questionCount: 20,
      duration: 0,
      defaultMode: 'practice',
      order: 25
    },
    ...CHAPTERS.map((ch) => ({
      slug: `it-ch-${ch.slug}`,
      title: `МТ ${ch.number}. ${ch.title}`,
      description: `${ch.number}-р бүлгийн асуултууд.`,
      examType: 'it',
      categories: ['it'],
      topicIds: [id(ch.slug)],
      questionCount: 20,
      duration: 20,
      order: 30 + ch.number
    }))
  ];
  for (const t of templates) {
    await ExamTemplate.updateOne({ slug: t.slug }, { $setOnInsert: { passingScore: 80, difficulty: 'mixed', defaultMode: 'exam', isActive: true, ...t } }, { upsert: true });
  }
  return templates.length;
}

/** Кодонд байгаа МТ агуулгын хэш. Агуулга өөрчлөгдөх бүрт шинэ утгатай болно. */
export function itContentHash() {
  return createHash('sha256').update(JSON.stringify(CHAPTERS)).digest('hex').slice(0, 16);
}

/**
 * Сервер асах үед: өгөгдлийн санд бичигдсэн хэш кодынхоос ялгаатай (эсвэл бүлэг дутуу) бол л seedIt ажиллуулна.
 * Shell руу хандах боломжгүй хостинг (Render free) дээр гараар seed хийх шаардлагагүй болгоно.
 */
export async function ensureItSeeded() {
  const marks = mongoose.connection.collection<{ _id: string; hash: string; at: Date }>('seedMarks');
  const hash = itContentHash();
  const [mark, count] = await Promise.all([marks.findOne({ _id: 'it' }), ItChapter.countDocuments()]);
  if (mark?.hash === hash && count >= CHAPTERS.length) return { skipped: true as const, hash };
  const result = await seedIt();
  await marks.updateOne({ _id: 'it' }, { $set: { hash, at: new Date() } }, { upsert: true });
  return { skipped: false as const, hash, ...result };
}

export async function seedIt() {
  const ids = await seedItChapters();
  const { questions, flashcards } = buildItContent(ids);
  const q = await persist(Question, questions, 'it:');
  const f = await persist(Flashcard, flashcards, 'it:');
  const templates = await seedItTemplates(ids);
  return { chapters: ids.size, questions: q, flashcards: f, templates, generated: { questions: questions.length, flashcards: flashcards.length } };
}
