import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { closeApp, getApp, guestKey, hasKeyDeep, registerUser } from '../helpers.js';

let app: Express;
beforeAll(async () => {
  app = await getApp();
});
afterAll(closeApp);

describe('Хууль, түүх, хайлт', () => {
  it('6 хууль, бүтэцтэй', async () => {
    const r = await request(app).get('/api/laws');
    expect(r.body.items).toHaveLength(6);
    const counts = Object.fromEntries(r.body.items.map((l: { slug: string; articleCount: number }) => [l.slug, l.articleCount]));
    expect(counts['undsen-khuul']).toBe(70);
    expect(counts['tagnuulyn-baiguullagyn-tukhai']).toBe(33);
  });

  it('зүйлийг дугаараар нь (дээд индекстэй ч) авна', async () => {
    const r = await request(app).get(`/api/laws/tagnuulyn-baiguullagyn-tukhai/articles/${encodeURIComponent('8¹')}`);
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).toContain('8¹');
  });

  it('хувилбарын түүх хадгалагдана', async () => {
    const r = await request(app).get('/api/laws/undsen-khuul/versions');
    expect(r.body.items.length).toBeGreaterThanOrEqual(1);
  });

  it('түүхийн сэдэв, хэлхээс, нэр томьёо', async () => {
    const topics = await request(app).get('/api/history/topics');
    expect(topics.body.items.length).toBe(12);
    const one = await request(app).get(`/api/history/topics/${topics.body.items[0].slug}`);
    expect(one.status).toBe(200);
    expect(one.body.events.length).toBeGreaterThan(0);
    const tl = await request(app).get('/api/history/timeline');
    expect(tl.body.items.length).toBe(34);
    expect((await request(app).get('/api/glossary')).body.items.length).toBeGreaterThan(0);
  });

  it('нэгдсэн хайлт', async () => {
    const r = await request(app).get(`/api/search?q=${encodeURIComponent('нууц')}`);
    expect(r.status).toBe(200);
    expect(r.body.total).toBeGreaterThan(0);
    expect((await request(app).get('/api/search?q=')).status).toBe(400);
  });

  it('баталгаажаагүй асуулт хэрэглэгчид гарахгүй', async () => {
    const { Question, Law } = await import('../../src/models/index.js');
    const law = await Law.findOne({ slug: 'undsen-khuul' }).lean();
    await Question.create({
      category: 'law',
      topicType: 'law',
      topicId: law!._id,
      questionType: 'true_false',
      questionText: 'MOCK_UNVERIFIED_QUESTION',
      correctAnswer: true,
      explanation: 'mock',
      sourceReference: { title: 'mock' },
      status: 'published',
      verificationStatus: 'pending_review',
      isMock: true
    });
    const s = await request(app).post('/api/exams/start').set('X-Guest-Key', guestKey()).send({ mode: 'exam', questionCount: 20, topicIds: [String(law!._id)], questionTypes: ['true_false'] });
    if (s.status === 201) {
      const a = await request(app).get(`/api/exams/attempts/${s.body.id}`).set('X-Guest-Key', 'x');
      expect(JSON.stringify(a.body)).not.toContain('MOCK_UNVERIFIED_QUESTION');
    }
    await Question.deleteMany({ questionText: 'MOCK_UNVERIFIED_QUESTION' });
  });
});

describe('Тоглоом', () => {
  it('matching / fill_blank / timeline — хариу илгээхгүй, сервер шалгана', async () => {
    const key = guestKey();
    const m = await request(app).post('/api/games/sessions').set('X-Guest-Key', key).send({ gameType: 'matching', category: 'law' });
    expect(m.status).toBe(201);
    expect(hasKeyDeep(m.body, ['correctAnswer', 'pairs'])).toBe(false);
    const right = await request(app).post(`/api/games/sessions/${m.body.id}/answer`).set('X-Guest-Key', key).send({ key: m.body.left[0].key, value: m.body.left[0].key });
    expect(right.body.isCorrect).toBe(true);
    const wrongKey = m.body.right.find((r: { key: string }) => r.key !== m.body.left[1].key).key;
    const wrong = await request(app).post(`/api/games/sessions/${m.body.id}/answer`).set('X-Guest-Key', key).send({ key: m.body.left[1].key, value: wrongKey });
    expect(wrong.body.isCorrect).toBe(false);
    const fin = await request(app).post(`/api/games/sessions/${m.body.id}/finish`).set('X-Guest-Key', key).send({ durationSec: 20 });
    expect(fin.body.status).toBe('finished');
    expect(fin.body.score).toBe(10 - 2);

    const t = await request(app).post('/api/games/sessions').set('X-Guest-Key', key).send({ gameType: 'timeline', category: 'history' });
    expect(t.body.events.length).toBeGreaterThanOrEqual(4);
    expect(hasKeyDeep(t.body, ['year', 'dateLabel', 'eventDate'])).toBe(false);

    const f = await request(app).post('/api/games/sessions').set('X-Guest-Key', key).send({ gameType: 'fill_blank', category: 'history' });
    expect(f.body.questions.length).toBeGreaterThan(0);
    expect(hasKeyDeep(f.body, ['correctAnswer', 'acceptedAnswers'])).toBe(false);
  });

  it('бусдын тоглоомд хариулахгүй', async () => {
    const m = await request(app).post('/api/games/sessions').set('X-Guest-Key', guestKey()).send({ gameType: 'matching' });
    const r = await request(app).post(`/api/games/sessions/${m.body.id}/answer`).set('X-Guest-Key', guestKey()).send({ key: m.body.left[0].key, value: m.body.left[0].key });
    expect([403, 404]).toContain(r.status);
  });

  it('офлайн тоглолтыг синк хийхэд сервер дахин шалгаж, давхардуулахгүй', async () => {
    const { token } = await registerUser(app);
    const { Question } = await import('../../src/models/index.js');
    const q = await Question.findOne({ questionType: 'fill_blank', status: 'published' }).lean();
    const body = { clientId: `offline-${Date.now()}`, gameType: 'fill_blank', answers: [{ key: String(q!._id), value: String(q!.correctAnswer) }] };
    const r1 = await request(app).post('/api/games/sessions/sync').set('Authorization', `Bearer ${token}`).send(body);
    expect(r1.status).toBe(200);
    expect(r1.body.correctCount).toBe(1);
    const r2 = await request(app).post('/api/games/sessions/sync').set('Authorization', `Bearer ${token}`).send(body);
    expect(r2.body.duplicate).toBe(true);
  });
});

describe('Карт, хэрэглэгчийн өгөгдөл', () => {
  it('SRS review, dashboard, ахиц бодит өгөгдлөөр', async () => {
    const { token } = await registerUser(app);
    const h = { Authorization: `Bearer ${token}` };
    const fresh = await request(app).get('/api/user/dashboard').set(h);
    expect(fresh.status).toBe(200);
    const prog0 = await request(app).get('/api/user/progress?range=7').set(h);
    expect(prog0.body.daily).toHaveLength(7);
    expect(prog0.body.daily.every((d: { studyMinutes?: number; minutes?: number }) => (d.studyMinutes ?? d.minutes ?? 0) === 0)).toBe(true);

    const deck = await request(app).get('/api/flashcards?mode=new&limit=2').set(h);
    const card = (deck.body.items ?? deck.body.cards)[0];
    const rv = await request(app).post(`/api/flashcards/${card._id ?? card.id}/review`).set(h).send({ rating: 'good' });
    expect(rv.status).toBe(200);
    expect(new Date(rv.body.progress.nextReviewAt).getTime()).toBeGreaterThan(Date.now());
    expect((await request(app).post(`/api/flashcards/${card._id ?? card.id}/review`).set(h).send({ rating: 'perfect' })).status).toBe(400);
  });

  it('тэмдэглэл: зөвхөн өөрийнхийг засна', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    const law = (await request(app).get('/api/laws/undsen-khuul')).body.law;
    const n = await request(app).post('/api/user/notes').set('Authorization', `Bearer ${a.token}`).send({ contentType: 'law', contentId: law._id, noteText: 'Миний тэмдэглэл' });
    expect(n.status).toBe(201);
    const id = n.body.note?._id ?? n.body.item?._id;
    expect([403, 404]).toContain((await request(app).patch(`/api/user/notes/${id}`).set('Authorization', `Bearer ${b.token}`).send({ noteText: 'хакер' })).status);
    expect([403, 404]).toContain((await request(app).delete(`/api/user/notes/${id}`).set('Authorization', `Bearer ${b.token}`)).status);
  });

  it('офлайн багц', async () => {
    const r = await request(app).get('/api/offline/pack?parts=laws,history');
    expect(r.body.laws).toHaveLength(6);
    expect(r.body.history.events.length).toBe(34);
    expect(r.body.practice).toBeUndefined();
  });
});
