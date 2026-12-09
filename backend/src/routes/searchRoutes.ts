import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import { searchSchema } from '../validators/index.js';
import { Glossary, HistoryEvent, HistoryTopic, Law, LawArticle, Question } from '../models/index.js';
import { escapeRegex, fixMixedScript, normalizeText } from '../utils/text.js';
import { publicQuestionFilter } from '../services/questionService.js';

export const searchRoutes = Router();

function snippet(text: string, norm: string, size = 220) {
  const idx = normalizeText(text).indexOf(norm);
  if (idx < 0) return text.slice(0, size);
  const start = Math.max(0, idx - 70);
  return `${start > 0 ? '…' : ''}${text.slice(start, start + size)}${start + size < text.length ? '…' : ''}`;
}

searchRoutes.get(
  '/',
  validate(searchSchema, 'query'),
  asyncHandler(async (req, res) => {
    const { q, type, lawId, category, year, limit } = req.query as unknown as { q: string; type: string; lawId?: string; category?: string; year?: number; limit: number };
    const norm = normalizeText(fixMixedScript(q));
    const rx = { $regex: escapeRegex(norm) };
    const want = (t: string) => type === 'all' || type === t;
    const publishedLaws = await Law.find({ status: 'published', ...(lawId ? { _id: lawId } : {}) }).select('title slug currentVersionId enactedDate shortName').lean();
    const versionIds = publishedLaws.map((l) => l.currentVersionId);
    const lawById = new Map(publishedLaws.map((l) => [String(l._id), l]));
    const results: Record<string, unknown[]> = {};

    // Зүйлийн дугаар: "25", "25 дугаар зүйл", "8¹"
    const numberMatch = norm.match(/^(\d+[¹²³⁴⁵⁶⁷⁸⁹⁰]*)\s*(?:-?р|дугаар|дүгээр)?\s*(?:зүйл)?$/u);

    if (want('law') && (!category || category === 'law')) {
      results.laws = publishedLaws
        .filter((l) => normalizeText(`${l.title} ${l.shortName ?? ''}`).includes(norm) || (year && l.enactedDate && new Date(l.enactedDate).getFullYear() === year))
        .map((l) => ({ id: l._id, title: l.title, slug: l.slug, link: `/laws/${l.slug}` }));
    }
    if (want('article') && (!category || category === 'law')) {
      const filter: Record<string, unknown> = { versionId: { $in: versionIds } };
      if (numberMatch) filter.articleNumber = numberMatch[1];
      else filter.searchText = rx;
      const rows = await LawArticle.find(filter).select('lawId articleNumber articleTitle officialText chapterTitle order').sort({ lawId: 1, order: 1 }).limit(limit).lean();
      results.articles = rows.map((a) => {
        const law = lawById.get(String(a.lawId));
        return {
          id: a._id,
          lawTitle: law?.title,
          articleNumber: a.articleNumber,
          articleTitle: a.articleTitle,
          snippet: snippet(a.officialText, norm),
          link: `/laws/${law?.slug}/articles/${a._id}`
        };
      });
    }
    if (want('history') && category !== 'law') {
      const ef: Record<string, unknown> = { status: 'published', verificationStatus: 'verified' };
      if (category) ef.category = category;
      if (year) ef.year = year;
      if (!(year && norm === String(year))) ef.searchText = rx;
      const [events, topics] = await Promise.all([
        HistoryEvent.find(ef).select('title slug dateLabel summary year category').sort({ eventDate: 1 }).limit(limit).lean(),
        HistoryTopic.find({ status: 'published', verificationStatus: 'verified', searchText: rx, ...(category ? { category } : {}) }).select('title slug period summary').limit(10).lean()
      ]);
      results.historyTopics = topics.map((t) => ({ id: t._id, title: t.title, period: t.period, snippet: snippet(t.summary ?? '', norm), link: `/history/${t.slug}` }));
      results.historyEvents = events.map((e) => ({ id: e._id, title: e.title, dateLabel: e.dateLabel, snippet: snippet(e.summary, norm), link: `/history/events/${e.slug}` }));
    }
    if (want('glossary') && (!category || category === 'law')) {
      const rows = await Glossary.find({ status: 'published', searchText: rx, ...(lawId ? { lawId } : {}) }).select('term definition sourceTitle lawId').limit(limit).lean();
      results.glossary = rows.map((g) => ({ id: g._id, term: g.term, definition: g.definition, source: g.sourceTitle, link: `/glossary?q=${encodeURIComponent(g.term)}` }));
    }
    if (type === 'question') {
      const rows = await Question.find(publicQuestionFilter({ questionText: { $regex: escapeRegex(q), $options: 'i' }, ...(category ? { category } : {}) }))
        .select('questionText topicLabel category')
        .limit(limit)
        .lean();
      results.questions = rows.map((x) => ({ id: x._id, questionText: x.questionText, topicLabel: x.topicLabel }));
    }
    const total = Object.values(results).reduce((s, r) => s + r.length, 0);
    res.json({ q, normalized: norm, total, results });
  })
);

searchRoutes.get(
  '/suggest',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? normalizeText(fixMixedScript(req.query.q)) : '';
    if (q.length < 2) return res.json({ items: [] });
    const rx = new RegExp(escapeRegex(q), 'i');
    const [laws, events, terms] = await Promise.all([
      Law.find({ status: 'published' }).select('title slug').lean(),
      HistoryEvent.find({ status: 'published', verificationStatus: 'verified', searchText: { $regex: escapeRegex(q) } }).select('title slug').limit(5).lean(),
      Glossary.find({ status: 'published', searchText: { $regex: escapeRegex(q) } }).select('term').limit(5).lean()
    ]);
    res.json({
      items: [
        ...laws.filter((l) => rx.test(normalizeText(l.title))).map((l) => ({ type: 'law', label: l.title, link: `/laws/${l.slug}` })),
        ...events.map((e) => ({ type: 'event', label: e.title, link: `/history/events/${e.slug}` })),
        ...[...new Set(terms.map((t) => t.term))].map((t) => ({ type: 'term', label: t, link: `/search?q=${encodeURIComponent(t)}` }))
      ].slice(0, 10)
    });
  })
);
