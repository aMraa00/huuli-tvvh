import type { Types } from 'mongoose';
import { ExamTemplate, Law } from '../models/index.js';

/**
 * Тагнуулын байгууллагын тухай, Гүйцэтгэх ажлын тухай хуульд төвлөрсөн өргөтгөсөн шалгалтууд.
 * Сервер асах бүрт дуудагдана: зөвхөн байхгүй загварыг үүсгэнэ, админ зассан загварыг дарж бичихгүй.
 */
export async function ensureLawExamTemplates() {
  const laws = await Law.find({ status: 'published' }).select('slug').lean();
  const bySlug = new Map(laws.map((l) => [l.slug, l._id as Types.ObjectId]));
  const id = (slug: string) => bySlug.get(slug);
  const tagnuul = id('tagnuulyn-baiguullagyn-tukhai');
  const guitsetgekh = id('guitsetgekh-ajlyn-tukhai');
  const nuuts = id('toriin-bolon-albany-nuutsyn-tukhai');

  const templates: Record<string, unknown>[] = [];
  if (tagnuul) {
    templates.push({
      slug: 'tagnuulyn-khuul-50',
      title: 'Тагнуулын байгууллагын тухай хууль — өргөтгөсөн (50 асуулт)',
      description: 'Тагнуулын байгууллагын тухай хуулийн бүх бүлгээс 50 асуулт, 50 минут.',
      examType: 'law',
      categories: ['law'],
      topicIds: [tagnuul],
      questionCount: 50,
      duration: 50,
      order: 3.1
    });
  }
  if (guitsetgekh) {
    templates.push({
      slug: 'guitsetgekh-ajil-50',
      title: 'Гүйцэтгэх ажлын тухай хууль — өргөтгөсөн (50 асуулт)',
      description: 'Гүйцэтгэх ажлын тухай хуулийн бүх бүлгээс 50 асуулт, 50 минут.',
      examType: 'law',
      categories: ['law'],
      topicIds: [guitsetgekh],
      questionCount: 50,
      duration: 50,
      order: 4.1
    });
  }
  if (tagnuul && guitsetgekh) {
    const distribution = [
      { label: 'Тагнуулын байгууллагын тухай хууль', category: 'law', topicIds: [tagnuul], count: 25 },
      { label: 'Гүйцэтгэх ажлын тухай хууль', category: 'law', topicIds: [guitsetgekh], count: 25 },
      ...(nuuts ? [{ label: 'Төрийн болон албаны нууцын тухай хууль', category: 'law', topicIds: [nuuts], count: 10 }] : [])
    ];
    templates.push({
      slug: 'tagnuul-guitsetgekh-kholimog',
      title: `Тагнуул, гүйцэтгэх ажлын хуулийн холимог шалгалт (${nuuts ? 60 : 50} асуулт)`,
      description: `Тагнуулын байгууллагын тухай 25, Гүйцэтгэх ажлын тухай 25${nuuts ? ', Төрийн болон албаны нууцын тухай 10' : ''} асуулт. Албан ёсны бүтэц биш — дадлагын загвар.`,
      examType: 'law',
      categories: ['law'],
      structure: 'custom',
      isOfficialStandard: false,
      questionDistribution: distribution,
      questionCount: distribution.reduce((s, d) => s + d.count, 0),
      duration: nuuts ? 60 : 50,
      order: 5.1
    });
  }
  for (const t of templates) {
    await ExamTemplate.updateOne({ slug: t.slug }, { $setOnInsert: { passingScore: 80, difficulty: 'mixed', defaultMode: 'exam', isActive: true, ...t } }, { upsert: true });
  }
  return templates.length;
}
