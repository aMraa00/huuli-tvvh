import type { Types } from 'mongoose';
import { ExamTemplate, Law } from '../models/index.js';

/** Нэмэлт шалгалтын загваруудын slug → асуултын тоо (тестэд ашиглана). */
export const EXTRA_TEMPLATE_COUNTS: Record<string, number> = {
  'undsen-khuul-50': 50,
  'toriin-alba-50': 50,
  'yos-zui-30': 30,
  'tagnuulyn-khuul-50': 50,
  'guitsetgekh-ajil-50': 50,
  'nuutsyn-khuul-50': 50,
  'tagnuul-guitsetgekh-kholimog': 60,
  'bukh-khuul-kholimog': 60,
  'mongol-tuukh-50': 50,
  'tagnuulyn-tuukh-30': 30,
  'tuukh-kholimog-50': 50
};

const LAWS = [
  { slug: 'undsen-khuul', name: 'Монгол Улсын Үндсэн хууль' },
  { slug: 'toriin-albany-tukhai', name: 'Төрийн албаны тухай хууль' },
  { slug: 'toriin-alban-khaagchiin-yos-zuin-tukhai', name: 'Төрийн албан хаагчийн ёс зүйн тухай хууль' },
  { slug: 'tagnuulyn-baiguullagyn-tukhai', name: 'Тагнуулын байгууллагын тухай хууль' },
  { slug: 'guitsetgekh-ajlyn-tukhai', name: 'Гүйцэтгэх ажлын тухай хууль' },
  { slug: 'toriin-bolon-albany-nuutsyn-tukhai', name: 'Төрийн болон албаны нууцын тухай хууль' }
];

/**
 * Хууль, түүхийн нэмэлт (өргөтгөсөн, холимог) шалгалтууд.
 * Сервер асах бүрт дуудагдана: зөвхөн байхгүй загварыг үүсгэнэ, админ зассан загварыг дарж бичихгүй.
 */
export async function ensureExtraExamTemplates() {
  const laws = await Law.find({ status: 'published' }).select('slug').lean();
  const bySlug = new Map(laws.map((l) => [l.slug, l._id as Types.ObjectId]));
  const id = (slug: string) => bySlug.get(slug);

  const single = (slug: string, lawSlug: string, title: string, count: number, order: number) => {
    const lawId = id(lawSlug);
    if (!lawId) return null;
    return {
      slug,
      title,
      description: `${LAWS.find((l) => l.slug === lawSlug)?.name ?? ''}-ийн бүх бүлгээс ${count} асуулт, ${count} минут.`,
      examType: 'law',
      categories: ['law'],
      topicIds: [lawId],
      questionCount: count,
      duration: count,
      order
    };
  };

  const templates = [
    single('undsen-khuul-50', 'undsen-khuul', 'Үндсэн хууль — өргөтгөсөн (50 асуулт)', 50, 1.1),
    single('toriin-alba-50', 'toriin-albany-tukhai', 'Төрийн албаны тухай хууль — өргөтгөсөн (50 асуулт)', 50, 2.1),
    single('yos-zui-30', 'toriin-alban-khaagchiin-yos-zuin-tukhai', 'Төрийн албан хаагчийн ёс зүйн тухай хууль (30 асуулт)', 30, 2.2),
    single('tagnuulyn-khuul-50', 'tagnuulyn-baiguullagyn-tukhai', 'Тагнуулын байгууллагын тухай хууль — өргөтгөсөн (50 асуулт)', 50, 3.1),
    single('guitsetgekh-ajil-50', 'guitsetgekh-ajlyn-tukhai', 'Гүйцэтгэх ажлын тухай хууль — өргөтгөсөн (50 асуулт)', 50, 4.1),
    single('nuutsyn-khuul-50', 'toriin-bolon-albany-nuutsyn-tukhai', 'Төрийн болон албаны нууцын тухай хууль — өргөтгөсөн (50 асуулт)', 50, 5.1)
  ].filter((t): t is NonNullable<typeof t> => !!t) as Record<string, unknown>[];

  const tagnuul = id('tagnuulyn-baiguullagyn-tukhai');
  const guitsetgekh = id('guitsetgekh-ajlyn-tukhai');
  const nuuts = id('toriin-bolon-albany-nuutsyn-tukhai');
  if (tagnuul && guitsetgekh && nuuts) {
    templates.push({
      slug: 'tagnuul-guitsetgekh-kholimog',
      title: 'Тагнуул, гүйцэтгэх ажлын хуулийн холимог шалгалт (60 асуулт)',
      description: 'Тагнуулын байгууллагын тухай 25, Гүйцэтгэх ажлын тухай 25, Төрийн болон албаны нууцын тухай 10 асуулт. Албан ёсны бүтэц биш — дадлагын загвар.',
      examType: 'law',
      categories: ['law'],
      structure: 'custom',
      isOfficialStandard: false,
      questionDistribution: [
        { label: 'Тагнуулын байгууллагын тухай хууль', category: 'law', topicIds: [tagnuul], count: 25 },
        { label: 'Гүйцэтгэх ажлын тухай хууль', category: 'law', topicIds: [guitsetgekh], count: 25 },
        { label: 'Төрийн болон албаны нууцын тухай хууль', category: 'law', topicIds: [nuuts], count: 10 }
      ],
      questionCount: 60,
      duration: 60,
      order: 5.2
    });
  }

  const allLaws = LAWS.map((l) => ({ ...l, _id: id(l.slug) })).filter((l) => l._id);
  if (allLaws.length === LAWS.length) {
    templates.push({
      slug: 'bukh-khuul-kholimog',
      title: 'Бүх хуулийн холимог шалгалт (60 асуулт)',
      description: '6 хууль тус бүрээс 10 асуулт: Үндсэн хууль, Төрийн алба, Ёс зүй, Тагнуулын байгууллага, Гүйцэтгэх ажил, Төрийн нууц.',
      examType: 'law',
      categories: ['law'],
      structure: 'custom',
      isOfficialStandard: false,
      questionDistribution: allLaws.map((l) => ({ label: l.name, category: 'law', topicIds: [l._id], count: 10 })),
      questionCount: 60,
      duration: 60,
      order: 5.3
    });
  }

  templates.push(
    {
      slug: 'mongol-tuukh-50',
      title: 'Монголын түүх — өргөтгөсөн (50 асуулт)',
      description: 'Монголын түүхийн бүх сэдвээс 50 асуулт, 50 минут.',
      examType: 'history',
      categories: ['history'],
      questionCount: 50,
      duration: 50,
      order: 6.1
    },
    {
      slug: 'tagnuulyn-tuukh-30',
      title: 'Тагнуулын байгууллагын түүх — өргөтгөсөн (30 асуулт)',
      description: 'Тагнуулын байгууллагын түүхийн бүх сэдвээс 30 асуулт, 30 минут.',
      examType: 'intelligence_history',
      categories: ['intelligence_history'],
      questionCount: 30,
      duration: 30,
      order: 7.1
    },
    {
      slug: 'tuukh-kholimog-50',
      title: 'Түүхийн холимог шалгалт (50 асуулт)',
      description: 'Монголын түүх 35, Тагнуулын байгууллагын түүх 15 асуулт. Албан ёсны бүтэц биш — дадлагын загвар.',
      examType: 'history',
      categories: ['history', 'intelligence_history'],
      structure: 'custom',
      isOfficialStandard: false,
      questionDistribution: [
        { label: 'Монголын түүх', category: 'history', count: 35 },
        { label: 'Тагнуулын байгууллагын түүх', category: 'intelligence_history', count: 15 }
      ],
      questionCount: 50,
      duration: 50,
      order: 7.2
    }
  );

  for (const t of templates) {
    await ExamTemplate.updateOne({ slug: t.slug }, { $setOnInsert: { passingScore: 80, difficulty: 'mixed', defaultMode: 'exam', isActive: true, ...t } }, { upsert: true });
  }
  return templates.length;
}
