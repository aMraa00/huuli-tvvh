import { Router } from 'express';
import { Flashcard, Glossary, HistoryEvent, HistoryTopic, Law, LawArticle, LawVersion } from '../models/index.js';
import { asyncHandler } from '../utils/http.js';

export const offlineRoutes = Router();

const PARTS = ['laws', 'history', 'glossary', 'flashcards'] as const;

/**
 * Офлайн багц: хууль, түүх, нэр томьёо, карт. Шалгалтын сантай давхцах асуулт (хариутай)
 * илгээхгүй — шалгалт, хослуулах, нөхөх дасгал зөвхөн онлайн. Офлайнаар он дарааллын
 * тоглоом (түүхийн үйл явдлаас) тоглож, синк хийх үед сервер дахин шалгана.
 */
offlineRoutes.get(
  '/pack',
  asyncHandler(async (req, res) => {
    const requested = typeof req.query.parts === 'string' ? req.query.parts.split(',') : [...PARTS];
    const parts = new Set(requested.filter((p): p is (typeof PARTS)[number] => (PARTS as readonly string[]).includes(p)));
    const out: Record<string, unknown> = { generatedAt: new Date().toISOString() };

    if (parts.has('laws')) {
      const laws = await Law.find({ status: 'published', currentVersionId: { $ne: null } })
        .select('title slug officialName shortName category actType description sourceUrl currentVersionId legalStatus legalStatusNote enactedDate effectiveDate lastAmendmentDate articleCount chapterCount order labelMismatchNote')
        .sort({ order: 1 })
        .lean();
      const versions = await LawVersion.find({ _id: { $in: laws.map((l) => l.currentVersionId) } })
        .select('versionNumber publishedAt fetchedAt contentHash preamble closing amendmentNotes editionNote effectiveDateNote')
        .lean();
      const vMap = new Map(versions.map((v) => [String(v._id), v]));
      const articles = await LawArticle.find({ versionId: { $in: laws.map((l) => l.currentVersionId) } })
        .select('lawId versionId chapterNumber chapterTitle chapterNote partTitle subChapterTitle articleNumber articleTitle repealed officialText clauses simplifiedExplanation simplifiedStatus keywords terms order')
        .sort({ order: 1 })
        .lean();
      out.laws = laws.map((l) => ({
        ...l,
        version: vMap.get(String(l.currentVersionId)) ?? null,
        articles: articles
          .filter((a) => String(a.lawId) === String(l._id))
          .map((a) => ({ ...a, simplifiedExplanation: a.simplifiedStatus === 'published' ? a.simplifiedExplanation : '' }))
      }));
    }

    if (parts.has('history')) {
      const [topics, events] = await Promise.all([
        HistoryTopic.find({ status: 'published', verificationStatus: 'verified' }).sort({ order: 1 }).lean(),
        HistoryEvent.find({ status: 'published', verificationStatus: 'verified' }).sort({ year: 1, order: 1 }).lean()
      ]);
      out.history = { topics, events };
    }

    if (parts.has('glossary')) {
      out.glossary = await Glossary.find({ status: 'published' }).select('term slug definition category lawId articleId articleNumber clauseNumber sourceTitle sourceUrl').sort({ term: 1 }).lean();
    }

    if (parts.has('flashcards')) {
      out.flashcards = await Flashcard.find({ status: 'published', verificationStatus: { $in: ['verified', 'auto_derived'] }, isMock: false, createdFromUserId: null })
        .select('category topicType topicId topicLabel front back explanation difficulty sourceReference')
        .lean();
    }

    res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
    res.json(out);
  })
);
