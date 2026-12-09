import { getPack } from './offlineDb';

/** Офлайн багцын бүтэц — backend `/offline/pack`-тай ижил. */
interface PackLaw {
  _id: string;
  slug: string;
  currentVersionId: string;
  version: Record<string, unknown> | null;
  articles: (Record<string, unknown> & { _id: string; articleNumber: string; articleTitle: string; officialText: string; order: number; chapterTitle: string })[];
  [k: string]: unknown;
}
interface PackHistory {
  topics: (Record<string, unknown> & { _id: string; slug: string; summary?: string; title: string })[];
  events: (Record<string, unknown> & { _id: string; slug: string; topicId: string; category: string; program: string; year: number; title: string; summary: string })[];
}
interface PackGlossary {
  _id: string;
  term: string;
  definition: string;
  lawId?: string;
  [k: string]: unknown;
}
interface PackFlashcard {
  _id: string;
  category: string;
  topicId: string;
  [k: string]: unknown;
}

export const PACK_KEYS = ['laws', 'history', 'glossary', 'flashcards'] as const;
export const OFFLINE_FLAG = '__offline';

const norm = (s: string) => s.toLocaleLowerCase('mn').replace(/\s+/g, ' ').trim();

function lawSummary(l: PackLaw) {
  const { articles: _a, version: _v, ...rest } = l;
  return { ...rest, progress: null };
}

function tocOf(l: PackLaw) {
  return l.articles.map((a) => ({
    _id: a._id,
    articleNumber: a.articleNumber,
    articleTitle: a.articleTitle,
    chapterNumber: a.chapterNumber,
    chapterTitle: a.chapterTitle,
    chapterNote: a.chapterNote,
    partTitle: a.partTitle,
    subChapterTitle: a.subChapterTitle,
    order: a.order,
    repealed: a.repealed
  }));
}

/**
 * Сүлжээгүй үед GET хүсэлтийг IndexedDB-д хадгалсан нийтийн агуулгаас хариулна.
 * Хувийн өгөгдөл, шалгалт, хариутай асуулт энд хамаарахгүй — тэдгээр нь undefined буцаана.
 */
export async function resolveOffline(url: string, params?: Record<string, unknown>): Promise<unknown | undefined> {
  const [path, qs] = url.split('?');
  const query = new URLSearchParams(qs ?? '');
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== null) query.set(k, String(v));
  const parts = path.replace(/^\/+|\/+$/g, '').split('/');

  try {
    if (parts[0] === 'laws') {
      const laws = await getPack<PackLaw[]>('laws');
      if (!laws) return undefined;
      if (parts.length === 1) return { items: laws.map(lawSummary), [OFFLINE_FLAG]: true };
      const law = laws.find((l) => l.slug === decodeURIComponent(parts[1]));
      if (!law) return undefined;
      if (parts.length === 2) return { law: lawSummary(law), version: law.version, toc: tocOf(law), progress: null, [OFFLINE_FLAG]: true };
      if (parts[2] === 'articles' && parts.length === 3) return { lawId: law._id, versionId: law.currentVersionId, items: law.articles, [OFFLINE_FLAG]: true };
      if (parts[2] === 'articles' && parts[3]) {
        const id = decodeURIComponent(parts[3]);
        const idx = law.articles.findIndex((a) => a._id === id || a.articleNumber === id);
        if (idx < 0) return undefined;
        const pick = (a?: PackLaw['articles'][number]) => (a ? { _id: a._id, articleNumber: a.articleNumber, articleTitle: a.articleTitle } : null);
        return { law: lawSummary(law), article: law.articles[idx], prev: pick(law.articles[idx - 1]), next: pick(law.articles[idx + 1]), isCurrentVersion: true, [OFFLINE_FLAG]: true };
      }
      if (parts[2] === 'search') {
        const q = norm(query.get('q') ?? '');
        if (!q) return { items: [] };
        const items = law.articles
          .filter((a) => a.articleNumber === q || norm(`${a.articleTitle} ${a.officialText}`).includes(q))
          .slice(0, 100)
          .map((a) => {
            const text = a.officialText;
            const i = norm(text).indexOf(q);
            const start = Math.max(0, i - 60);
            return { _id: a._id, articleNumber: a.articleNumber, articleTitle: a.articleTitle, chapterTitle: a.chapterTitle, order: a.order, snippet: i >= 0 ? `${start > 0 ? '…' : ''}${text.slice(start, start + 220)}…` : text.slice(0, 200) };
          });
        return { items, [OFFLINE_FLAG]: true };
      }
      if (parts[2] === 'concepts') {
        const glossary = (await getPack<PackGlossary[]>('glossary')) ?? [];
        return { keyConcepts: [], terms: glossary.filter((g) => String(g.lawId) === law._id), [OFFLINE_FLAG]: true };
      }
      return undefined;
    }

    if (parts[0] === 'history') {
      const h = await getPack<PackHistory>('history');
      if (!h) return undefined;
      const cat = query.get('category');
      const prog = query.get('program');
      const byFilter = <T extends { category: unknown; program: unknown }>(x: T) => (!cat || x.category === cat) && (!prog || x.program === prog);
      if (parts[1] === 'topics' && !parts[2]) {
        return {
          items: h.topics.filter((t) => byFilter(t as never)).map((t) => ({ ...t, eventCount: h.events.filter((e) => e.topicId === t._id).length, progress: null })),
          [OFFLINE_FLAG]: true
        };
      }
      if (parts[1] === 'topics' && parts[2]) {
        const topic = h.topics.find((t) => t.slug === decodeURIComponent(parts[2]));
        if (!topic) return undefined;
        return { topic, events: h.events.filter((e) => e.topicId === topic._id), progress: null, [OFFLINE_FLAG]: true };
      }
      if (parts[1] === 'events' && parts[2]) {
        const event = h.events.find((e) => e.slug === decodeURIComponent(parts[2]));
        if (!event) return undefined;
        const topic = h.topics.find((t) => t._id === event.topicId) ?? null;
        return { event, topic, [OFFLINE_FLAG]: true };
      }
      if (parts[1] === 'timeline') {
        const from = Number(query.get('from'));
        const to = Number(query.get('to'));
        const items = h.events.filter(
          (e) => byFilter(e) && (!query.get('from') || !Number.isFinite(from) || e.year >= from) && (!query.get('to') || !Number.isFinite(to) || e.year <= to)
        );
        const topicIds = new Set(items.map((e) => e.topicId));
        return { items, topics: h.topics.filter((t) => topicIds.has(t._id)).map((t) => ({ _id: t._id, title: t.title, slug: t.slug })), [OFFLINE_FLAG]: true };
      }
      return undefined;
    }

    if (parts[0] === 'glossary') {
      const g = await getPack<PackGlossary[]>('glossary');
      if (!g) return undefined;
      const laws = (await getPack<PackLaw[]>('laws')) ?? [];
      const q = norm(query.get('q') ?? '');
      const lawId = query.get('lawId');
      const items = g
        .filter((x) => (!q || norm(`${x.term} ${x.definition}`).includes(q)) && (!lawId || String(x.lawId) === lawId))
        .map((x) => {
          const law = laws.find((l) => l._id === String(x.lawId));
          return { ...x, lawId: law ? { _id: law._id, title: law.title, slug: law.slug } : x.lawId };
        });
      return { items, [OFFLINE_FLAG]: true };
    }

    if (parts[0] === 'flashcards' && parts.length === 1) {
      const cards = await getPack<PackFlashcard[]>('flashcards');
      if (!cards) return undefined;
      const cat = query.get('category');
      const topicId = query.get('topicId');
      const limit = Math.min(100, Number(query.get('limit')) || 20);
      const pool = cards.filter((c) => (!cat || c.category === cat) && (!topicId || c.topicId === topicId));
      const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, limit);
      return { cards: shuffled.map((c) => ({ ...c, progress: null })), dueCount: 0, newCount: pool.length, [OFFLINE_FLAG]: true };
    }
  } catch {
    return undefined;
  }
  return undefined;
}
