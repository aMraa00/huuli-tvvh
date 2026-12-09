import type { Request, Response } from 'express';
import { Glossary, HistoryEvent, HistoryTopic, ReadingProgress } from '../models/index.js';
import { notFound } from '../utils/http.js';
import { escapeRegex, normalizeText } from '../utils/text.js';

const PUBLISHED = { status: 'published', verificationStatus: 'verified' };

export async function listTopics(req: Request, res: Response) {
  const filter: Record<string, unknown> = { ...PUBLISHED };
  if (req.query.category === 'history' || req.query.category === 'intelligence_history') filter.category = req.query.category;
  if (req.query.program === 'core' || req.query.program === 'additional') filter.program = req.query.program;
  const topics = await HistoryTopic.find(filter).select('title slug category program period startYear endYear summary keywords order').sort({ program: 1, order: 1 }).lean();
  const counts = await HistoryEvent.aggregate([{ $match: { ...PUBLISHED, topicId: { $in: topics.map((t) => t._id) } } }, { $group: { _id: '$topicId', n: { $sum: 1 } } }]);
  const byTopic = new Map(counts.map((c) => [String(c._id), c.n as number]));
  let progress = new Map<string, number>();
  if (req.user) {
    const rows = await ReadingProgress.find({ userId: req.user.id, contentType: 'history' }).select('contentId progressPercentage').lean();
    progress = new Map(rows.map((r) => [String(r.contentId), r.progressPercentage]));
  }
  res.json({
    items: topics.map((t) => ({ ...t, eventCount: byTopic.get(String(t._id)) ?? 0, progress: progress.get(String(t._id)) ?? null }))
  });
}

export async function getTopic(req: Request, res: Response) {
  const topic = await HistoryTopic.findOne({ slug: req.params.slug, ...PUBLISHED }).select('-searchText').lean();
  if (!topic) throw notFound('Сэдэв олдсонгүй');
  const events = await HistoryEvent.find({ topicId: topic._id, ...PUBLISHED }).select('-searchText').sort({ eventDate: 1, year: 1, order: 1 }).lean();
  const progress = req.user ? await ReadingProgress.findOne({ userId: req.user.id, contentType: 'history', contentId: topic._id }).lean() : null;
  res.json({ topic, events, progress });
}

export async function getEvent(req: Request, res: Response) {
  const event = await HistoryEvent.findOne({ slug: req.params.slug, ...PUBLISHED }).select('-searchText').lean();
  if (!event) throw notFound('Үйл явдал олдсонгүй');
  const topic = await HistoryTopic.findById(event.topicId).select('title slug category program').lean();
  res.json({ event, topic });
}

/** Он цагийн хэлхээс: бүх нийтлэгдсэн үйл явдал (шүүлтүүртэй). */
export async function timeline(req: Request, res: Response) {
  const filter: Record<string, unknown> = { ...PUBLISHED };
  if (req.query.category === 'history' || req.query.category === 'intelligence_history') filter.category = req.query.category;
  if (req.query.program === 'core' || req.query.program === 'additional') filter.program = req.query.program;
  const from = Number(req.query.from);
  const to = Number(req.query.to);
  if (Number.isFinite(from) || Number.isFinite(to)) filter.year = { ...(Number.isFinite(from) ? { $gte: from } : {}), ...(Number.isFinite(to) ? { $lte: to } : {}) };
  const events = await HistoryEvent.find(filter)
    .select('title slug topicId category program year eventDate dateLabel datePrecision calendarNote location summary people keywords memorizeDates')
    .sort({ eventDate: 1, year: 1, order: 1 })
    .lean();
  const topics = await HistoryTopic.find({ _id: { $in: [...new Set(events.map((e) => String(e.topicId)))] } }).select('title slug').lean();
  res.json({ items: events, topics });
}

export async function glossary(req: Request, res: Response) {
  const filter: Record<string, unknown> = { status: 'published' };
  const q = typeof req.query.q === 'string' ? normalizeText(req.query.q) : '';
  if (q) filter.searchText = { $regex: escapeRegex(q) };
  if (typeof req.query.lawId === 'string' && /^[a-f0-9]{24}$/i.test(req.query.lawId)) filter.lawId = req.query.lawId;
  const items = await Glossary.find(filter).select('-searchText').sort({ term: 1 }).limit(500).populate('lawId', 'title slug').lean();
  res.json({ items });
}
