type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Access = 'public' | 'user' | 'admin';

/** [method, path, tag, summary, access] */
const ENDPOINTS: [Method, string, string, string, Access][] = [
  ['post', '/auth/register', 'Auth', 'Бүртгүүлэх', 'public'],
  ['post', '/auth/login', 'Auth', 'Нэвтрэх (access token + HttpOnly refresh cookie)', 'public'],
  ['post', '/auth/refresh', 'Auth', 'Access token шинэчлэх (refresh rotation, X-CSRF-Token шаардана)', 'public'],
  ['post', '/auth/logout', 'Auth', 'Гарах (X-CSRF-Token)', 'public'],
  ['get', '/auth/me', 'Auth', 'Одоогийн хэрэглэгч', 'user'],
  ['patch', '/auth/me', 'Auth', 'Профайл, тохиргоо засах', 'user'],
  ['post', '/auth/change-password', 'Auth', 'Нууц үг солих', 'user'],

  ['get', '/laws', 'Laws', 'Нийтлэгдсэн хуулиуд', 'public'],
  ['get', '/laws/{slug}', 'Laws', 'Хуулийн дэлгэрэнгүй, бүтэц', 'public'],
  ['get', '/laws/{slug}/articles', 'Laws', 'Одоогийн хувилбарын зүйлүүд', 'public'],
  ['get', '/laws/{slug}/articles/{articleId}', 'Laws', 'Нэг зүйл (ObjectId эсвэл зүйлийн дугаар)', 'public'],
  ['get', '/laws/{slug}/search', 'Laws', 'Хууль доторх хайлт', 'public'],
  ['get', '/laws/{slug}/versions', 'Laws', 'Хувилбарын түүх', 'public'],
  ['get', '/laws/{slug}/versions/{versionId}/articles', 'Laws', 'Хуучин хувилбарын зүйлүүд', 'public'],
  ['get', '/laws/{slug}/concepts', 'Laws', 'Хуулийн нэр томьёо', 'public'],
  ['get', '/laws/{slug}/questions', 'Laws', 'Хуулийн асуултын тоо (хариугүй)', 'public'],

  ['get', '/history/topics', 'History', 'Түүхийн сэдвүүд', 'public'],
  ['get', '/history/topics/{slug}', 'History', 'Сэдэв ба үйл явдлууд', 'public'],
  ['get', '/history/events/{slug}', 'History', 'Үйл явдал', 'public'],
  ['get', '/history/timeline', 'History', 'Он дарааллын хэлхээс', 'public'],
  ['get', '/glossary', 'History', 'Нэр томьёоны толь', 'public'],
  ['get', '/search', 'Search', 'Нэгдсэн хайлт', 'public'],
  ['get', '/search/suggest', 'Search', 'Хайлтын санал', 'public'],

  ['post', '/games/sessions', 'Games', 'Тоглоом эхлүүлэх (зочин X-Guest-Key)', 'public'],
  ['post', '/games/sessions/{id}/answer', 'Games', 'Хариулт (сервер шалгана)', 'public'],
  ['post', '/games/sessions/{id}/finish', 'Games', 'Дуусгах', 'public'],
  ['post', '/games/sessions/sync', 'Games', 'Офлайн тоглолт синк (дахин шалгана)', 'user'],
  ['get', '/games/history', 'Games', 'Тоглолтын түүх', 'user'],

  ['get', '/flashcards', 'Flashcards', 'Карт (due/new/all/mine)', 'public'],
  ['get', '/flashcards/stats', 'Flashcards', 'Давтах картын тоо', 'user'],
  ['post', '/flashcards/{id}/review', 'Flashcards', 'SRS үнэлгээ', 'user'],
  ['post', '/flashcards/sync', 'Flashcards', 'Офлайн үнэлгээ синк', 'user'],
  ['post', '/flashcards/personal', 'Flashcards', 'Хуулийн заалтаас хувийн карт', 'user'],
  ['delete', '/flashcards/personal/{id}', 'Flashcards', 'Хувийн карт устгах', 'user'],

  ['get', '/exams/templates', 'Exams', 'Шалгалтын загварууд', 'public'],
  ['get', '/exams/availability', 'Exams', 'Сонгосон шүүлтүүрээр хэдэн асуулт байгааг', 'public'],
  ['post', '/exams/start', 'Exams', 'Шалгалт эхлүүлэх (зөв хариулт буцаахгүй)', 'public'],
  ['get', '/exams/active', 'Exams', 'Дуусаагүй шалгалт', 'public'],
  ['get', '/exams/attempts', 'Exams', 'Оролдлогын түүх', 'user'],
  ['get', '/exams/attempts/{id}', 'Exams', 'Оролдлого (дууссаны дараа л хариутай)', 'public'],
  ['put', '/exams/attempts/{id}/answers/{index}', 'Exams', 'Хариулт хадгалах', 'public'],
  ['post', '/exams/attempts/{id}/submit', 'Exams', 'Илгээх — оноог сервер тооцно', 'public'],
  ['get', '/exams/attempts/{id}/pdf', 'Exams', 'Үр дүнгийн PDF', 'public'],

  ['get', '/user/dashboard', 'User', 'Хяналтын самбар (бодит өгөгдөл)', 'user'],
  ['get', '/user/progress', 'User', 'Ахицын тайлан ?range=7|30|90', 'user'],
  ['get', '/user/recommendations', 'User', 'Зөвлөмж', 'user'],
  ['get', '/user/mistakes', 'User', 'Алдсан асуултууд', 'user'],
  ['get', '/user/reading-progress', 'User', 'Унших явц', 'user'],
  ['put', '/user/reading-progress', 'User', 'Унших явц хадгалах', 'user'],
  ['post', '/user/activity', 'User', 'Суралцсан хугацаа', 'user'],
  ['get', '/user/bookmarks', 'User', 'Хадгалсан', 'user'],
  ['post', '/user/bookmarks', 'User', 'Хадгалах', 'user'],
  ['delete', '/user/bookmarks/{id}', 'User', 'Хадгалснаас хасах', 'user'],
  ['get', '/user/notes', 'User', 'Тэмдэглэл', 'user'],
  ['post', '/user/notes', 'User', 'Тэмдэглэл нэмэх', 'user'],
  ['patch', '/user/notes/{id}', 'User', 'Тэмдэглэл засах', 'user'],
  ['delete', '/user/notes/{id}', 'User', 'Тэмдэглэл устгах', 'user'],
  ['post', '/user/notes/sync', 'User', 'Офлайн тэмдэглэл синк', 'user'],
  ['get', '/user/study-plans', 'User', 'Суралцах төлөвлөгөө', 'user'],
  ['post', '/user/study-plans', 'User', '7/14/30 хоногийн төлөвлөгөө үүсгэх', 'user'],
  ['patch', '/user/study-plans/{id}/tasks', 'User', 'Даалгавар биелсэн', 'user'],
  ['delete', '/user/study-plans/{id}', 'User', 'Төлөвлөгөө цуцлах', 'user'],
  ['get', '/user/notifications', 'User', 'Мэдэгдэл', 'user'],
  ['post', '/user/notifications/{id}/read', 'User', 'Уншсан', 'user'],
  ['post', '/user/notifications/read-all', 'User', 'Бүгдийг уншсан', 'user'],
  ['get', '/offline/pack', 'Offline', 'Офлайн багц (?parts=laws,history,glossary,flashcards)', 'public'],

  ['get', '/admin/stats', 'Admin', 'Статистик', 'admin'],
  ['get', '/admin/reports', 'Admin', 'Тайлан', 'admin'],
  ['get', '/admin/laws', 'Admin', 'Бүх хууль', 'admin'],
  ['post', '/admin/laws', 'Admin', 'Хууль бүртгэх (мета)', 'admin'],
  ['patch', '/admin/laws/{id}', 'Admin', 'Хуулийн мета засах', 'admin'],
  ['post', '/admin/laws/{id}/archive', 'Admin', 'Архивлах', 'admin'],
  ['post', '/admin/laws/{id}/restore', 'Admin', 'Сэргээх', 'admin'],
  ['get', '/admin/laws/{id}/versions', 'Admin', 'Хувилбарууд', 'admin'],
  ['post', '/admin/laws/{id}/check-update', 'Admin', 'legalinfo.mn-тэй тулгах', 'admin'],
  ['post', '/admin/laws/check-all', 'Admin', 'Бүгдийг тулгах (дэвсгэрт)', 'admin'],
  ['post', '/admin/laws/{id}/import', 'Admin', 'HTML/JSON/TXT импорт (preview → commit)', 'admin'],
  ['get', '/admin/versions/{id}/articles', 'Admin', 'Хувилбарын зүйлүүд', 'admin'],
  ['get', '/admin/versions/{id}/diff', 'Admin', 'Хувилбарын ялгаа', 'admin'],
  ['post', '/admin/versions/{id}/publish', 'Admin', 'Хувилбар нийтлэх', 'admin'],
  ['post', '/admin/versions/{id}/reject', 'Admin', 'Хувилбар татгалзах', 'admin'],
  ['patch', '/admin/articles/{id}', 'Admin', 'Хялбаршуулсан тайлбар, түлхүүр үг', 'admin'],
  ['get', '/admin/updates', 'Admin', 'Шинэчлэлтийн бүртгэл', 'admin'],
  ['get', '/admin/updates/{id}', 'Admin', 'Шинэчлэлтийн дэлгэрэнгүй', 'admin'],
  ['post', '/admin/questions/import', 'Admin', 'Асуулт импорт (JSON/CSV)', 'admin'],
  ['post', '/admin/flashcards/import', 'Admin', 'Карт импорт (JSON/CSV)', 'admin'],
  ['get', '/admin/users', 'Admin', 'Хэрэглэгчид', 'admin'],
  ['patch', '/admin/users/{id}', 'Admin', 'Эрх, төлөв', 'admin'],
  ['get', '/admin/audit-logs', 'Admin', 'Аудитын бүртгэл', 'admin'],
  ['get', '/admin/audit-logs/{id}', 'Admin', 'Аудитын дэлгэрэнгүй', 'admin'],
  ['post', '/admin/generate', 'Admin', 'Албан эхээс асуулт, карт үүсгэх', 'admin']
];

const CRUD = [
  ['history/topics', 'Түүхийн сэдэв'],
  ['history/events', 'Түүхийн үйл явдал'],
  ['questions', 'Асуулт'],
  ['flashcards', 'Карт'],
  ['exam-templates', 'Шалгалтын загвар'],
  ['sources', 'Эх сурвалж'],
  ['glossary', 'Нэр томьёо'],
  ['notifications', 'Мэдэгдэл']
] as const;
for (const [path, label] of CRUD) {
  ENDPOINTS.push(
    ['get', `/admin/${path}`, 'Admin CRUD', `${label}: жагсаалт (?q, ?page, ?limit, шүүлтүүр)`, 'admin'],
    ['post', `/admin/${path}`, 'Admin CRUD', `${label}: үүсгэх`, 'admin'],
    ['get', `/admin/${path}/{id}`, 'Admin CRUD', `${label}: дэлгэрэнгүй`, 'admin'],
    ['patch', `/admin/${path}/{id}`, 'Admin CRUD', `${label}: засах`, 'admin'],
    ['delete', `/admin/${path}/{id}`, 'Admin CRUD', `${label}: архивлах/устгах`, 'admin'],
    ['post', `/admin/${path}/bulk-status`, 'Admin CRUD', `${label}: олноор төлөв өөрчлөх`, 'admin']
  );
}

const paths: Record<string, Record<string, unknown>> = {};
for (const [method, path, tag, summary, access] of ENDPOINTS) {
  const params = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' } }));
  paths[path] ??= {};
  paths[path][method] = {
    tags: [tag],
    summary,
    parameters: params,
    security: access === 'public' ? [] : [{ bearerAuth: [] }],
    ...(['post', 'put', 'patch'].includes(method) ? { requestBody: { content: { 'application/json': { schema: { type: 'object' } } } } } : {}),
    responses: {
      200: { description: 'Амжилттай' },
      400: { description: 'Хүсэлт буруу', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
      ...(access !== 'public' ? { 401: { description: 'Нэвтрэх шаардлагатай' } } : {}),
      ...(access === 'admin' ? { 403: { description: 'Эрхгүй' } } : {}),
      404: { description: 'Олдсонгүй' }
    }
  };
}

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'STATE ACADEMY API',
    version: '1.0.0',
    description:
      'Хууль, түүх судлах, шалгалтад бэлтгэх системийн REST API. Шалгалтын зөв хариулт илгээх хүртэл буцаагдахгүй; оноог зөвхөн сервер тооцно.'
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: { type: 'object', properties: { message: { type: 'string' }, details: {} } }
    }
  },
  paths
};
