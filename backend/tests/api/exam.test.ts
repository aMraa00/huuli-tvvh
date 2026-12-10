import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { closeApp, getApp, guestKey, hasKeyDeep, registerUser } from '../helpers.js';
import { EXTRA_TEMPLATE_COUNTS } from '../../src/services/lawExamTemplates.js';

let app: Express;
let token: string;
const auth = () => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  app = await getApp();
  token = (await registerUser(app)).token;
});
afterAll(closeApp);

const SECRET_KEYS = ['correctAnswer', 'acceptedAnswers', 'explanation', 'rightOrder', 'pairs', 'isCorrect'];

describe('Шалгалт', () => {
  it('benchmark: 100 асуулт, 90 минут, 60/25/15, хариугүй', async () => {
    const t = await request(app).get('/api/exams/templates');
    const bench = t.body.items.find((x: { slug: string }) => x.slug === 'benchmark-100');
    expect(bench).toMatchObject({ questionCount: 100, duration: 90, passingScore: 80, isOfficialStandard: false });

    const s = await request(app).post('/api/exams/start').set(auth()).send({ templateId: bench._id, mode: 'exam' });
    expect(s.status).toBe(201);
    expect(hasKeyDeep(s.body, SECRET_KEYS)).toBe(false);

    const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(auth());
    expect(a.body.questions).toHaveLength(100);
    expect(a.body.timeLimitSec).toBe(5400);
    expect(hasKeyDeep(a.body, SECRET_KEYS)).toBe(false);
    const byCat: Record<string, number> = {};
    for (const q of a.body.questions) byCat[q.category] = (byCat[q.category] ?? 0) + 1;
    expect(byCat).toEqual({ law: 60, history: 25, intelligence_history: 15 });
    await request(app).post(`/api/exams/attempts/${s.body.id}/submit`).set(auth());
  });

  it('хууль, түүхийн нэмэлт загвар бүр бүтэн асуулттай эхэлнэ', async () => {
    const t = await request(app).get('/api/exams/templates');
    const bySlug = (slug: string) => t.body.items.find((x: { slug: string }) => x.slug === slug);
    for (const [slug, n] of Object.entries(EXTRA_TEMPLATE_COUNTS)) {
      const tpl = bySlug(slug);
      expect(tpl, slug).toBeTruthy();
      const s = await request(app).post('/api/exams/start').set(auth()).send({ templateId: tpl._id, mode: 'exam' });
      expect(s.status, slug).toBe(201);
      expect(s.body.shortages ?? [], slug).toEqual([]);
      const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(auth());
      expect(a.body.questions, slug).toHaveLength(n);
      const cats = new Set(a.body.questions.map((q: { category: string }) => q.category));
      expect(cats.has('it'), slug).toBe(false);
      await request(app).post(`/api/exams/attempts/${s.body.id}/submit`).set(auth());
    }
    const mix = bySlug('tuukh-kholimog-50');
    const s = await request(app).post('/api/exams/start').set(auth()).send({ templateId: mix._id, mode: 'exam' });
    const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(auth());
    const byCat: Record<string, number> = {};
    for (const q of a.body.questions) byCat[q.category] = (byCat[q.category] ?? 0) + 1;
    expect(byCat).toEqual({ history: 35, intelligence_history: 15 });
    await request(app).post(`/api/exams/attempts/${s.body.id}/submit`).set(auth());
  });

  it('захиалгат шалгалтад тодорхой хууль сонгож болно', async () => {
    const laws = await request(app).get('/api/laws');
    const law = laws.body.items.find((l: { slug: string }) => l.slug === 'guitsetgekh-ajlyn-tukhai');
    const s = await request(app).post('/api/exams/start').set(auth()).send({ mode: 'practice', examType: 'law', questionCount: 40, categories: ['law'], topicIds: [law._id] });
    expect(s.status).toBe(201);
    const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(auth());
    expect(a.body.questions).toHaveLength(40);
    await request(app).post(`/api/exams/attempts/${s.body.id}/submit`).set(auth());
  });

  it('оноог сервер тооцно; клиентээс илгээсэн оноонд итгэхгүй', async () => {
    const s = await request(app).post('/api/exams/start').set(auth()).send({ mode: 'exam', questionCount: 5, categories: ['law'], questionTypes: ['true_false'] });
    expect(s.status).toBe(201);
    const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(auth());
    for (const q of a.body.questions) {
      const r = await request(app).put(`/api/exams/attempts/${s.body.id}/answers/${q.index}`).set(auth()).send({ value: true });
      expect(r.status).toBe(200);
      expect(hasKeyDeep(r.body, SECRET_KEYS)).toBe(false);
    }
    const sub = await request(app).post(`/api/exams/attempts/${s.body.id}/submit`).set(auth()).send({ score: 999, percentage: 100, passed: true });
    expect(sub.status).toBe(200);

    const { ExamAttempt } = await import('../../src/models/index.js');
    const doc = await ExamAttempt.findById(s.body.id).lean();
    const correct = doc!.answers.filter((x) => x.isCorrect).length;
    expect(sub.body.score ?? sub.body.correctCount).toBe(correct);
    expect(sub.body.percentage).toBe(Math.round((correct / 5) * 1000) / 10);

    const full = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(auth());
    expect(hasKeyDeep(full.body, ['correctAnswer'])).toBe(true);

    const late = await request(app).put(`/api/exams/attempts/${s.body.id}/answers/0`).set(auth()).send({ value: false });
    expect(late.status).toBe(400);

    const pdf = await request(app).get(`/api/exams/attempts/${s.body.id}/pdf`).set(auth());
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
  });

  it('хугацаа дууссан шалгалтыг сервер автоматаар дуусгана', async () => {
    const s = await request(app).post('/api/exams/start').set(auth()).send({ mode: 'exam', questionCount: 3, duration: 1, categories: ['history'] });
    const { ExamAttempt } = await import('../../src/models/index.js');
    await ExamAttempt.updateOne({ _id: s.body.id }, { $set: { expiresAt: new Date(Date.now() - 60_000) } });
    const late = await request(app).put(`/api/exams/attempts/${s.body.id}/answers/0`).set(auth()).send({ value: 'a' });
    expect(late.status).toBe(400);
    const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(auth());
    expect(a.body.status).toBe('expired');
  });

  it('дадлагын горим: даруй хариу өгч, нэг асуултад нэг удаа', async () => {
    const s = await request(app).post('/api/exams/start').set(auth()).send({ mode: 'practice', questionCount: 3, categories: ['history'] });
    const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(auth());
    const q = a.body.questions[0];
    const r = await request(app).put(`/api/exams/attempts/${s.body.id}/answers/0`).set(auth()).send({ value: q.options?.[0]?.id ?? 'x' });
    expect(r.status).toBe(200);
    expect(typeof r.body.feedback.isCorrect).toBe('boolean');
    expect(r.body.feedback.explanation).toBeTruthy();
    const again = await request(app).put(`/api/exams/attempts/${s.body.id}/answers/0`).set(auth()).send({ value: 'x' });
    expect(again.status).toBe(400);
  });

  it('бусдын шалгалтад хандахгүй; зочин 20 асуултаар хязгаарлагдана', async () => {
    const s = await request(app).post('/api/exams/start').set(auth()).send({ mode: 'exam', questionCount: 3, categories: ['law'] });
    const other = await registerUser(app);
    expect([403, 404]).toContain((await request(app).get(`/api/exams/attempts/${s.body.id}`).set('Authorization', `Bearer ${other.token}`)).status);
    expect([403, 404]).toContain((await request(app).get(`/api/exams/attempts/${s.body.id}`).set('X-Guest-Key', guestKey())).status);

    const g = await request(app).post('/api/exams/start').set('X-Guest-Key', guestKey()).send({ mode: 'exam', questionCount: 100 });
    expect(g.status).toBe(201);
    expect(g.body.questionCount).toBeLessThanOrEqual(20);
  });

  it('дуусаагүй шалгалтын асуултын хариу тоглоом, дадлага, Q&A, алдааны жагсаалтаар задрахгүй', async () => {
    const u = await registerUser(app);
    const H = { Authorization: `Bearer ${u.token}` };
    const s = await request(app).post('/api/exams/start').set(H).send({ mode: 'exam', questionCount: 40, categories: ['history'], questionTypes: ['fill_blank'] });
    expect(s.status).toBe(201);
    const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set(H);
    const examIds = new Set(a.body.questions.map((q: { questionId: string }) => q.questionId));

    for (let i = 0; i < 3; i++) {
      const g = await request(app).post('/api/games/sessions').set(H).send({ gameType: 'fill_blank', category: 'history', count: 20 });
      if (g.status !== 201) continue;
      for (const q of g.body.questions) expect(examIds.has(q.key)).toBe(false);
    }
    const p = await request(app).post('/api/exams/start').set(H).send({ mode: 'practice', questionCount: 40, categories: ['history'], questionTypes: ['fill_blank'] });
    if (p.status === 201) {
      const pa = await request(app).get(`/api/exams/attempts/${p.body.id}`).set(H);
      for (const q of pa.body.questions) expect(examIds.has(q.questionId)).toBe(false);
    }

    const law = await request(app).post('/api/exams/start').set(H).send({ mode: 'exam', questionCount: 5, topicIds: [(await request(app).get('/api/laws/undsen-khuul')).body.law._id], questionTypes: ['single_choice'] });
    const la = await request(app).get(`/api/exams/attempts/${law.body.id}`).set(H);
    const locked = await request(app).get(`/api/laws/undsen-khuul/questions/${la.body.questions[0].questionId}/answer`).set(H);
    expect(locked.status).toBe(403);
    const list = await request(app).get('/api/laws/undsen-khuul/questions?limit=5');
    expect(hasKeyDeep(list.body, ['correctAnswer', 'explanation'])).toBe(false);
    await request(app).post(`/api/exams/attempts/${law.body.id}/submit`).set(H);
    const open = await request(app).get(`/api/laws/undsen-khuul/questions/${la.body.questions[0].questionId}/answer`).set(H);
    expect(open.status).toBe(200);
    expect(open.body.item.correctAnswer).toBeDefined();
  });

  it('асуулт хүрэлцэхгүй бол дутагдлыг мэдээлнэ (зохиомол асуулт нэмэхгүй)', async () => {
    const av = await request(app).get('/api/exams/availability?categories=intelligence_history&questionTypes=matching');
    expect(av.status).toBe(200);
    const available = av.body.available ?? av.body.total;
    const s = await request(app).post('/api/exams/start').set(auth()).send({ mode: 'exam', questionCount: 200, categories: ['intelligence_history'], questionTypes: ['matching'] });
    if (s.status === 201) {
      expect(s.body.questionCount).toBe(available);
      expect(s.body.shortages.length).toBeGreaterThan(0);
    } else {
      expect(s.status).toBe(400);
    }
  });
});
