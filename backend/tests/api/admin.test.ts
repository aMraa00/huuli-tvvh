import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { closeApp, getApp, makeAdmin } from '../helpers.js';

let app: Express;
let h: Record<string, string>;
let lawId: string;

beforeAll(async () => {
  app = await getApp();
  const admin = await makeAdmin(app);
  h = { Authorization: `Bearer ${admin.token}` };
  lawId = (await request(app).get('/api/laws/undsen-khuul')).body.law._id;
});
afterAll(closeApp);

const baseQuestion = () => ({
  category: 'law',
  topicType: 'law',
  topicId: lawId,
  questionType: 'single_choice',
  questionText: 'Админ тест асуулт?',
  options: [
    { id: 'a', text: 'Нэг' },
    { id: 'b', text: 'Хоёр' }
  ],
  correctAnswer: 'a',
  explanation: 'Тайлбар',
  sourceReference: { title: 'Монгол Улсын Үндсэн хууль' }
});

describe('Админ', () => {
  it('статистик бодит тоолол', async () => {
    const r = await request(app).get('/api/admin/stats').set(h);
    expect(r.status).toBe(200);
    expect(r.body.laws).toHaveLength(6);
    expect(r.body.users.admins).toBeGreaterThanOrEqual(1);
    expect(r.body.dailyActive).toHaveLength(14);
  });

  it('асуулт CRUD: баталгаажаагүйг нийтлэхгүй, бүтэц шалгана, аудит бичнэ', async () => {
    expect((await request(app).post('/api/admin/questions').set(h).send({ ...baseQuestion(), status: 'published', verificationStatus: 'pending_review' })).status).toBe(400);
    expect((await request(app).post('/api/admin/questions').set(h).send({ ...baseQuestion(), correctAnswer: 'z' })).status).toBe(400);
    const c = await request(app).post('/api/admin/questions').set(h).send(baseQuestion());
    expect(c.status).toBe(201);
    expect(c.body.item.topicLabel).toBeTruthy();
    const id = c.body.item._id;
    expect((await request(app).patch(`/api/admin/questions/${id}`).set(h).send({ options: [{ id: 'x', text: 'X' }, { id: 'y', text: 'Y' }] })).status).toBe(400);
    const pub = await request(app).patch(`/api/admin/questions/${id}`).set(h).send({ status: 'published', verificationStatus: 'verified' });
    expect(pub.status).toBe(200);
    const del = await request(app).delete(`/api/admin/questions/${id}`).set(h);
    expect(del.status).toBe(200);
    const { Question, AuditLog } = await import('../../src/models/index.js');
    expect((await Question.findById(id).lean())!.status).toBe('archived');
    expect(await AuditLog.countDocuments({ entityId: id })).toBeGreaterThanOrEqual(3);
  });

  it('олноор нийтлэхэд баталгаажаагүйг алгасна', async () => {
    const c = await request(app).post('/api/admin/questions').set(h).send({ ...baseQuestion(), questionText: 'Олноор тест?' });
    const r = await request(app).post('/api/admin/questions/bulk-status').set(h).send({ ids: [c.body.item._id], status: 'published' });
    expect(r.body.modified).toBe(0);
    expect(r.body.skipped).toBe(1);
  });

  it('асуулт импорт: preview → commit, давхардал илрүүлнэ, хянагдах төлөвтэй орно', async () => {
    const items = [
      { category: 'law', topicSlug: 'undsen-khuul', questionType: 'true_false', questionText: 'Импорт тест асуулт нэг?', correctAnswer: true, explanation: 'Тайлбар', sourceTitle: 'Эх' },
      { category: 'law', topicSlug: 'undsen-khuul', questionType: 'true_false', questionText: 'Импорт тест асуулт нэг?', correctAnswer: true, explanation: 'Тайлбар', sourceTitle: 'Эх' },
      { category: 'law', topicSlug: 'baikhgui', questionType: 'true_false', questionText: 'Буруу сэдэв?', correctAnswer: true, explanation: 'x', sourceTitle: 'Эх' },
      { category: 'law', topicSlug: 'undsen-khuul', questionType: 'single_choice', questionText: 'Эх сурвалжгүй?', options: ['a'], correctAnswer: 'a' }
    ];
    const p = await request(app).post('/api/admin/questions/import').set(h).send({ items });
    expect(p.status).toBe(200);
    expect(p.body).toMatchObject({ total: 4, valid: 1, duplicates: 1, invalid: 2, committed: false });
    const c = await request(app).post('/api/admin/questions/import').set(h).send({ items, commit: true });
    expect(c.body.inserted).toBe(1);
    const { Question } = await import('../../src/models/index.js');
    const q = await Question.findOne({ questionText: 'Импорт тест асуулт нэг?' }).lean();
    expect(q).toMatchObject({ status: 'pending_review', verificationStatus: 'pending_review' });
    const again = await request(app).post('/api/admin/questions/import').set(h).send({ items: [items[0]] });
    expect(again.body.duplicates).toBe(1);

    const csv = 'category,topicSlug,questionType,questionText,options,correctAnswer,explanation,sourceTitle\nlaw,undsen-khuul,single_choice,CSV тест асуулт?,Нэг|Хоёр,b,Тайлбар,Эх\n';
    const pc = await request(app).post('/api/admin/questions/import').set(h).attach('file', Buffer.from(csv), 'q.csv');
    expect(pc.body.valid).toBe(1);
    expect(pc.body.rows[0].data.correctAnswer).toBe('b');
  });

  it('хуулийн импорт: нэр таарахгүй бол хадгалахгүй, ижил агуулга бол шинэ хувилбар үүсгэхгүй', async () => {
    const txt = 'МОНГОЛ УЛСЫН ХУУЛЬ\nӨӨР ХУУЛЬ\n1 дүгээр зүйл.Зорилт\n1.1.Текст.';
    const r = await request(app).post(`/api/admin/laws/${lawId}/import`).set(h).attach('file', Buffer.from(txt), 'law.txt').field('commit', 'true');
    expect(r.status).toBe(400);
    const { LawVersion } = await import('../../src/models/index.js');
    expect(await LawVersion.countDocuments({ lawId })).toBe(1);
  });

  it('хувилбар нийтлэх: хуучныг устгахгүй, superseded болгоно', async () => {
    const { Law, LawVersion, LawArticle } = await import('../../src/models/index.js');
    const law = await Law.findOne({ slug: 'guitsetgekh-ajlyn-tukhai' }).lean();
    const current = await LawVersion.findById(law!.currentVersionId).lean();
    const articles = await LawArticle.find({ versionId: current!._id }).sort({ order: 1 }).lean();
    const json = {
      officialName: law!.officialName,
      articles: articles.map((a, i) => ({
        articleNumber: a.articleNumber,
        articleTitle: a.articleTitle,
        chapterNumber: a.chapterNumber,
        chapterTitle: a.chapterTitle,
        clauses: (a.clauses.length ? a.clauses : [{ number: '', text: a.officialText }]).map((c) => ({ number: c.number, text: i === 0 ? `${c.text}` : c.text }))
      }))
    };
    json.articles[1].clauses[0].text += ' (тестийн өөрчлөлт)';
    const p = await request(app).post(`/api/admin/laws/${law!._id}/import`).set(h).attach('file', Buffer.from(JSON.stringify(json)), 'law.json');
    expect(p.status).toBe(200);
    expect(p.body.preview.problems).toEqual([]);
    expect(p.body.preview.diff.changed.length).toBeGreaterThanOrEqual(1);
    const c = await request(app).post(`/api/admin/laws/${law!._id}/import`).set(h).attach('file', Buffer.from(JSON.stringify(json)), 'law.json').field('commit', 'true');
    expect(c.status).toBe(201);

    // Хянагдаж байх үед хэрэглэгчид хуучин хувилбар харагдсаар байна.
    const pub0 = await request(app).get(`/api/laws/${law!.slug}`);
    expect(String(pub0.body.law.currentVersionId ?? pub0.body.version?._id)).toBe(String(current!._id));

    const ok = await request(app).post(`/api/admin/versions/${c.body.versionId}/publish`).set(h);
    expect(ok.status).toBe(200);
    expect(await LawVersion.countDocuments({ lawId: law!._id })).toBe(2);
    expect((await LawVersion.findById(current!._id).lean())!.verificationStatus).toBe('superseded');
    expect(await LawArticle.countDocuments({ versionId: current!._id })).toBe(articles.length);
    const diff = await request(app).get(`/api/admin/versions/${c.body.versionId}/diff`).set(h);
    expect(diff.body.diff.changed.length).toBeGreaterThanOrEqual(1);
  });

  it('хэрэглэгчийн эрх: өөрийгөө доошлуулахгүй', async () => {
    const me = await request(app).get('/api/auth/me').set(h);
    const r = await request(app).patch(`/api/admin/users/${me.body.user._id ?? me.body.user.id}`).set(h).send({ role: 'student' });
    expect(r.status).toBe(400);
  });

  it('шалгалтын загварын хуваарилалт асуултын тоотой тэнцүү байх', async () => {
    const t = (await request(app).get('/api/exams/templates')).body.items.find((x: { slug: string }) => x.slug === 'benchmark-100');
    expect((await request(app).patch(`/api/admin/exam-templates/${t._id}`).set(h).send({ questionCount: 99 })).status).toBe(400);
    expect((await request(app).patch(`/api/admin/exam-templates/${t._id}`).set(h).send({ duration: 100 })).status).toBe(200);
    expect((await request(app).patch(`/api/admin/exam-templates/${t._id}`).set(h).send({ duration: 90 })).status).toBe(200);
  });

  it('түүхийн агуулгын HTML-ийг цэвэрлэнэ', async () => {
    const topic = (await request(app).get('/api/history/topics')).body.items[0];
    const { HistoryTopic } = await import('../../src/models/index.js');
    const t = await HistoryTopic.findOne({ slug: topic.slug }).lean();
    const r = await request(app)
      .patch(`/api/admin/history/topics/${t!._id}`)
      .set(h)
      .send({ sections: [{ heading: 'Тест', body: '<p>Сайн<script>alert(1)</script><img src=x onerror=alert(1)></p>', citations: [] }] });
    expect(r.status).toBe(200);
    expect(r.body.item.sections[0].body).toBe('<p>Сайн</p>');
  });
});
