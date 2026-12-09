/**
 * Ажиллаж буй API-г төгсгөлөөс төгсгөл хүртэл шалгах скрипт.
 *   npx tsx scripts/smoke.ts [http://localhost:4000/api]
 * Админы шалгалт ADMIN_EMAIL, ADMIN_PASSWORD орчны хувьсагч байвал ажиллана.
 */
import 'dotenv/config';

const BASE = process.argv[2] ?? 'http://localhost:4000/api';
let failures = 0;
let passes = 0;

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

class Client {
  token = '';
  cookies = new Map<string, string>();
  guestKey = '';
  async req(method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<{ status: number; data: Json; headers: Headers }> {
    const headers: Record<string, string> = { ...extra };
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    if (this.guestKey) headers['X-Guest-Key'] = this.guestKey;
    if (this.cookies.size) headers.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    const res = await fetch(BASE + path, { method, headers, body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const [k, ...v] = kv.split('=');
      this.cookies.set(k.trim(), v.join('='));
    }
    const ct = res.headers.get('content-type') ?? '';
    const data = ct.includes('json') ? await res.json() : await res.arrayBuffer();
    return { status: res.status, data, headers: res.headers };
  }
}

function check(name: string, cond: unknown, info?: unknown) {
  if (cond) {
    passes++;
    console.log(`  ✓ ${name}`);
  } else {
    failures++;
    console.log(`  ✗ ${name}`, info !== undefined ? JSON.stringify(info).slice(0, 600) : '');
  }
}

const hasKeyDeep = (obj: unknown, keys: string[]): boolean => {
  if (!obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) return obj.some((x) => hasKeyDeep(x, keys));
  return Object.entries(obj).some(([k, v]) => keys.includes(k) || hasKeyDeep(v, keys));
};

async function answerFor(q: Json): Promise<unknown> {
  switch (q.questionType) {
    case 'single_choice':
      return q.options?.[0]?.id ?? null;
    case 'multiple_choice':
      return [q.options?.[0]?.id];
    case 'true_false':
      return true;
    case 'ordering':
      return (q.options ?? []).map((o: Json) => o.id);
    case 'matching':
      return Object.fromEntries((q.left ?? []).map((p: Json, i: number) => [p.id, q.right?.[i]?.id ?? p.id]));
    default:
      return 'тест';
  }
}

async function main() {
  console.log(`API: ${BASE}`);
  const guest = new Client();
  guest.guestKey = `smoke_guest_${Date.now()}_abcdef`;

  console.log('\n[Нийтийн]');
  const health = await guest.req('GET', '/health');
  check('health', health.status === 200 && health.data.db === 'connected', health.data);
  const laws = await guest.req('GET', '/laws');
  check('6 хууль', laws.data.items?.length === 6, laws.data.items?.map((l: Json) => l.slug));
  const slug = laws.data.items?.[0]?.slug;
  const law = await guest.req('GET', `/laws/${slug}`);
  check('хуулийн дэлгэрэнгүй', law.status === 200 && law.data.law?.officialName, Object.keys(law.data));
  const arts = await guest.req('GET', `/laws/${slug}/articles`);
  check('зүйлүүд', (arts.data.items?.length ?? 0) > 10, Object.keys(arts.data));
  const art = await guest.req('GET', `/laws/${slug}/articles/1`);
  check('1 дүгээр зүйл (дугаараар)', art.status === 200, art.data);
  const lawSearch = await guest.req('GET', `/laws/${slug}/search?q=${encodeURIComponent('эрх')}`);
  check('хууль доторх хайлт', lawSearch.status === 200, lawSearch.data);
  const versions = await guest.req('GET', `/laws/${slug}/versions`);
  check('хувилбарууд', versions.status === 200 && (versions.data.items?.length ?? 0) >= 1, versions.data);
  const topics = await guest.req('GET', '/history/topics');
  check('түүхийн сэдвүүд', (topics.data.items?.length ?? 0) >= 12, topics.data.items?.length);
  const topic = await guest.req('GET', `/history/topics/${topics.data.items?.[0]?.slug}`);
  check('сэдэв + үйл явдал', topic.status === 200 && Array.isArray(topic.data.events), Object.keys(topic.data));
  const timeline = await guest.req('GET', '/history/timeline');
  check('хэлхээс', (timeline.data.items?.length ?? 0) >= 30, Object.keys(timeline.data));
  const gloss = await guest.req('GET', '/glossary');
  check('нэр томьёо', (gloss.data.items?.length ?? 0) > 0, Object.keys(gloss.data));
  const search = await guest.req('GET', `/search?q=${encodeURIComponent('тагнуул')}`);
  check('нэгдсэн хайлт', search.status === 200 && (search.data.total ?? 0) > 0, Object.keys(search.data));
  const search2 = await guest.req('GET', `/search?q=${encodeURIComponent('5 дугаар зүйл')}`);
  check('зүйлийн дугаараар хайх', search2.status === 200, search2.data);
  const docs = await guest.req('GET', '/openapi.json');
  check('OpenAPI', docs.status === 200 && Object.keys(docs.data.paths ?? {}).length > 50);
  const nf = await guest.req('GET', '/nope');
  check('404 JSON', nf.status === 404 && nf.data.error?.message);

  console.log('\n[Зочин тоглоом / шалгалт]');
  for (const gameType of ['matching', 'fill_blank', 'timeline'] as const) {
    const g = await guest.req('POST', '/games/sessions', { gameType, category: gameType === 'timeline' ? 'history' : 'mixed' });
    check(`${gameType} эхлэв`, g.status === 201, g.data);
    check(`${gameType} хариу ирээгүй`, !hasKeyDeep(g.data, ['correctAnswer', 'acceptedAnswers', 'answer']), g.data);
    const sid = g.data.id;
    let a: Awaited<ReturnType<Client['req']>> | null = null;
    if (gameType === 'fill_blank') a = await guest.req('POST', `/games/sessions/${sid}/answer`, { key: g.data.questions[0].key, value: g.data.questions[0].options[0].text });
    if (gameType === 'timeline') a = await guest.req('POST', `/games/sessions/${sid}/answer`, { key: 'order', value: g.data.events.map((x: Json) => x.key) });
    if (gameType === 'matching') a = await guest.req('POST', `/games/sessions/${sid}/answer`, { key: g.data.left[0].key, value: g.data.left[0].key });
    check(`${gameType} хариу серверт шалгагдав`, a?.status === 200 && typeof a.data.isCorrect === 'boolean', a?.data);
    if (gameType === 'matching') check('хослол зөв (ижил түлхүүр)', a?.data.isCorrect === true, a?.data);
    const f = await guest.req('POST', `/games/sessions/${sid}/finish`, { durationSec: 30 });
    check(`${gameType} дууслаа`, f.status === 200 && f.data.status === 'finished', f.data);
  }
  const deck = await guest.req('GET', '/flashcards?mode=new&limit=5');
  check('зочны карт', deck.status === 200 && (deck.data.items?.length ?? deck.data.cards?.length ?? 0) > 0, Object.keys(deck.data));
  const tooMany = await guest.req('POST', '/exams/start', { mode: 'exam', questionCount: 100, categories: ['law'] });
  check('зочин 20-оос их асуулт авахгүй', tooMany.status === 201 && tooMany.data.questionCount <= 20, tooMany.data);

  console.log('\n[Бүртгэл / нэвтрэлт]');
  const user = new Client();
  const email = `smoke${Date.now()}@example.mn`;
  const reg = await user.req('POST', '/auth/register', { fullName: 'Тест Хэрэглэгч', email, password: 'Smoke12345' });
  check('бүртгэл', reg.status === 201 && reg.data.accessToken, reg.data);
  user.token = reg.data.accessToken;
  check('refresh cookie HttpOnly', user.cookies.has('sa_refresh') && user.cookies.has('sa_csrf'));
  const weak = await new Client().req('POST', '/auth/register', { fullName: 'A B', email: `w${Date.now()}@example.mn`, password: 'short' });
  check('сул нууц үг татгалзав', weak.status === 400);
  const dupReg = await new Client().req('POST', '/auth/register', { fullName: 'A B', email, password: 'Smoke12345' });
  check('давхар имэйл 409', dupReg.status === 409, dupReg.data);
  const me = await user.req('GET', '/auth/me');
  check('/me', me.status === 200 && me.data.user?.email === email, me.data);
  const noCsrf = await user.req('POST', '/auth/refresh');
  check('CSRF-гүй refresh татгалзав', noCsrf.status === 403, noCsrf.data);
  const oldRefresh = user.cookies.get('sa_refresh');
  const ref = await user.req('POST', '/auth/refresh', undefined, { 'X-CSRF-Token': user.cookies.get('sa_csrf') ?? '' });
  check('refresh rotation', ref.status === 200 && ref.data.accessToken && user.cookies.get('sa_refresh') !== oldRefresh, ref.data);
  user.token = ref.data.accessToken;
  const badLogin = await new Client().req('POST', '/auth/login', { email, password: 'Wrong12345' });
  check('буруу нууц үг 401', badLogin.status === 401);

  console.log('\n[Шалгалт]');
  const templates = await user.req('GET', '/exams/templates');
  const bench = templates.data.items?.find((t: Json) => t.slug === 'benchmark-100');
  check('benchmark загвар', bench && bench.questionCount === 100 && bench.duration === 90 && bench.passingScore === 80, bench);
  const avail = await user.req('GET', '/exams/availability?categories=law');
  check('availability', avail.status === 200, avail.data);
  const start = await user.req('POST', '/exams/start', { templateId: bench?._id, mode: 'exam' });
  check('benchmark эхлэв', start.status === 201, start.data);
  const aid = start.data.id;
  const attempt = (await user.req('GET', `/exams/attempts/${aid}`)).data;
  const qs: Json[] = attempt.questions ?? [];
  check('серверийн цаг, үлдсэн хугацаа', attempt.timeLimitSec === 5400 && attempt.remainingSec > 5300, { t: attempt.timeLimitSec, r: attempt.remainingSec });
  check('100 асуулт', qs.length === 100, qs.length);
  check('эхлэхэд зөв хариулт байхгүй', !hasKeyDeep(attempt, ['correctAnswer', 'acceptedAnswers', 'explanation', 'rightOrder', 'pairs']), qs[0]);
  const byCat = qs.reduce((m: Record<string, number>, q) => ((m[q.category] = (m[q.category] ?? 0) + 1), m), {});
  check('60/25/15 хуваарилалт', byCat.law === 60 && byCat.history === 25 && byCat.intelligence_history === 15, byCat);
  for (let i = 0; i < 5; i++) {
    const r = await user.req('PUT', `/exams/attempts/${aid}/answers/${i}`, { value: await answerFor(qs[i]) });
    if (i === 0) check('хариулт хадгалав', r.status === 200, r.data);
    if (i === 0) check('exam горимд хариу илгээхгүй', !hasKeyDeep(r.data, ['correctAnswer', 'isCorrect', 'explanation']), r.data);
  }
  const mid = await user.req('GET', `/exams/attempts/${aid}`);
  check('явцад хариугүй', !hasKeyDeep(mid.data, ['correctAnswer', 'acceptedAnswers']), Object.keys(mid.data));
  const forged = await user.req('POST', `/exams/attempts/${aid}/submit`, { score: 100, percentage: 100, passed: true });
  check('илгээв', forged.status === 200, forged.data);
  const result = forged.data.attempt ?? forged.data;
  check('клиентийн оноонд итгээгүй', result.percentage < 100 && result.passed === false, { p: result.percentage, passed: result.passed });
  const full = await user.req('GET', `/exams/attempts/${aid}`);
  check('дууссаны дараа зөв хариу харагдана', hasKeyDeep(full.data, ['correctAnswer']) || hasKeyDeep(full.data, ['correct']), Object.keys(full.data));
  const again = await user.req('PUT', `/exams/attempts/${aid}/answers/6`, { value: 'a' });
  check('дууссан шалгалтад хариулахгүй', again.status >= 400, again.data);
  const pdf = await user.req('GET', `/exams/attempts/${aid}/pdf`);
  check('PDF', pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf' && (pdf.data as ArrayBuffer).byteLength > 2000, pdf.status);
  const other = new Client();
  other.guestKey = `other_guest_${Date.now()}_xyz123`;
  const steal = await other.req('GET', `/exams/attempts/${aid}`);
  check('бусдын оролдлогыг харахгүй', steal.status === 404 || steal.status === 403, steal.status);

  const prac = await user.req('POST', '/exams/start', { mode: 'practice', questionCount: 5, categories: ['history'] });
  check('practice эхлэв', prac.status === 201, prac.data);
  const pa = (await user.req('GET', `/exams/attempts/${prac.data.id}`)).data;
  const p0 = await user.req('PUT', `/exams/attempts/${pa.id ?? pa._id}/answers/0`, { value: await answerFor(pa.questions[0]) });
  check('practice даруй хариу өгнө', p0.status === 200 && typeof (p0.data.feedback?.isCorrect ?? p0.data.isCorrect) === 'boolean', p0.data);
  const p0b = await user.req('PUT', `/exams/attempts/${pa.id ?? pa._id}/answers/0`, { value: await answerFor(pa.questions[0]) });
  check('practice дахин хариулахгүй', p0b.status >= 400, p0b.data);
  await user.req('POST', `/exams/attempts/${pa.id ?? pa._id}/submit`);

  console.log('\n[Карт / хэрэглэгчийн өгөгдөл]');
  const ud = await user.req('GET', '/flashcards?mode=new&limit=3');
  const card = (ud.data.items ?? ud.data.cards)?.[0];
  const rv = await user.req('POST', `/flashcards/${card?._id ?? card?.id}/review`, { rating: 'good' });
  check('SRS review', rv.status === 200 && rv.data.progress?.nextReviewAt, rv.data);
  const artId = art.data.article?._id ?? art.data.item?._id;
  const lawId = law.data.law?._id;
  const bm = await user.req('POST', '/user/bookmarks', { contentType: 'article', contentId: artId, title: 'Тест' });
  check('bookmark', bm.status === 201 || bm.status === 200, bm.data);
  const note = await user.req('POST', '/user/notes', { contentType: 'law', contentId: lawId, articleId: artId, noteText: 'Миний тэмдэглэл', highlightColor: 'yellow' });
  check('тэмдэглэл', note.status === 201, note.data);
  const rp = await user.req('PUT', '/user/reading-progress', { contentType: 'law', contentId: lawId, itemId: artId });
  check('унших явц', rp.status === 200, rp.data);
  const act = await user.req('POST', '/user/activity', { studySeconds: 120 });
  check('activity', act.status === 200, act.data);
  const dash = await user.req('GET', '/user/dashboard');
  check('dashboard', dash.status === 200, dash.data);
  const prog = await user.req('GET', '/user/progress?range=7');
  check('progress', prog.status === 200 && Array.isArray(prog.data.daily), Object.keys(prog.data));
  const rec = await user.req('GET', '/user/recommendations');
  check('recommendations', rec.status === 200, rec.data);
  const mis = await user.req('GET', '/user/mistakes');
  check('mistakes', mis.status === 200, mis.data);
  const plan = await user.req('POST', '/user/study-plans', { days: 7 });
  check('7 хоногийн төлөвлөгөө', plan.status === 201 || plan.status === 200, plan.data);
  const notif = await user.req('GET', '/user/notifications');
  check('мэдэгдэл', notif.status === 200, notif.data);
  const pack = await user.req('GET', '/offline/pack');
  check('офлайн багц (хариутай асуултгүй)', pack.status === 200 && pack.data.laws?.length === 6 && !hasKeyDeep(pack.data, ['correctAnswer']), Object.keys(pack.data));
  const forbidden = await user.req('GET', '/admin/stats');
  check('оюутан admin руу орохгүй', forbidden.status === 403, forbidden.status);
  const anon = await new Client().req('GET', '/user/dashboard');
  check('нэвтрээгүй 401', anon.status === 401);
  const inj = await new Client().req('POST', '/auth/login', { email: { $ne: null }, password: { $ne: null } });
  check('NoSQL injection татгалзав', inj.status === 400, inj.data);

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    console.log('\n[Админ]');
    const admin = new Client();
    const al = await admin.req('POST', '/auth/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
    check('админ нэвтрэв', al.status === 200, al.data);
    admin.token = al.data.accessToken;
    const st = await admin.req('GET', '/admin/stats');
    check('stats', st.status === 200 && st.data.users?.total >= 1, st.data);
    const aq = await admin.req('GET', '/admin/questions?limit=2&category=law');
    check('асуултын жагсаалт', aq.status === 200 && aq.data.total > 0, aq.data);
    const unverifiedPublish = await admin.req('POST', '/admin/questions', {
      category: 'law',
      topicType: 'law',
      topicId: lawId,
      questionType: 'true_false',
      questionText: 'Смоук тест: энэ асуулт нийтлэгдэх ёсгүй?',
      correctAnswer: true,
      explanation: 'Тест',
      sourceReference: { title: 'Тест' },
      status: 'published',
      verificationStatus: 'pending_review'
    });
    check('баталгаажаагүйг нийтлэхгүй', unverifiedPublish.status === 400, unverifiedPublish.data);
    const created = await admin.req('POST', '/admin/questions', {
      category: 'law',
      topicType: 'law',
      topicId: lawId,
      questionType: 'single_choice',
      questionText: 'Смоук тест асуулт (draft)?',
      options: [
        { id: 'a', text: 'Нэг' },
        { id: 'b', text: 'Хоёр' }
      ],
      correctAnswer: 'a',
      explanation: 'Тест',
      sourceReference: { title: 'Тест' },
      status: 'draft'
    });
    check('асуулт үүсгэв', created.status === 201, created.data);
    const badAns = await admin.req('PATCH', `/admin/questions/${created.data.item?._id}`, { correctAnswer: 'z' });
    check('буруу зөв хариулт татгалзав', badAns.status === 400, badAns.data);
    const del = await admin.req('DELETE', `/admin/questions/${created.data.item?._id}`);
    check('архивлав', del.status === 200);
    const fd = new FormData();
    fd.append('file', new Blob([JSON.stringify([{ category: 'law', topicSlug: slug, questionType: 'true_false', questionText: 'Импорт тест асуулт?', correctAnswer: true, explanation: 'Тайлбар', sourceTitle: 'Эх' }, { category: 'law', topicSlug: 'missing', questionType: 'true_false', questionText: 'x' }])], { type: 'application/json' }), 'q.json');
    const imp = await admin.req('POST', '/admin/questions/import', fd);
    check('импорт preview', imp.status === 200 && imp.data.valid === 1 && imp.data.invalid === 1, imp.data);
    const lawsA = await admin.req('GET', '/admin/laws');
    check('админ хуулийн жагсаалт', lawsA.data.items?.length === 6, lawsA.data);
    const vers = await admin.req('GET', `/admin/laws/${lawId}/versions`);
    check('хувилбарууд', vers.data.items?.length >= 1);
    const users = await admin.req('GET', '/admin/users?limit=5');
    check('хэрэглэгчид', users.status === 200 && users.data.total >= 2);
    const self = await admin.req('PATCH', `/admin/users/${al.data.user?._id ?? al.data.user?.id}`, { role: 'student' });
    check('өөрийгөө доошлуулахгүй', self.status === 400, self.data);
    const logs = await admin.req('GET', '/admin/audit-logs?limit=5');
    check('аудит', logs.status === 200 && logs.data.total > 0, logs.data);
    const upd = await admin.req('GET', '/admin/updates');
    check('шинэчлэлтийн бүртгэл', upd.status === 200);
    const tpl = await admin.req('PATCH', `/admin/exam-templates/${bench?._id}`, { questionCount: 99 });
    check('загварын хуваарилалт шалгав', tpl.status === 400, tpl.data);
  }

  console.log(`\nНийт: ${passes} амжилттай, ${failures} алдаа`);
  process.exit(failures ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
