import { Schema } from 'mongoose';

export const CONTENT_STATUSES = ['draft', 'pending_review', 'verified', 'published', 'archived'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const VERIFICATION_STATUSES = ['unverified', 'auto_derived', 'pending_review', 'verified', 'needs_review', 'rejected'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const CATEGORIES = ['law', 'history', 'intelligence_history', 'it'] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * Асуултын гарал. Шинээр зохиосон асуултыг бодит шалгалтад орсон мэт тэмдэглэхгүйн тулд
 * official/historical-ийг зөвхөн нийтэд нээлттэй, эх сурвалжаар нотлогдсон үед ашиглана.
 */
export const PROVENANCES = ['official_public_sample', 'historical_public_sample', 'source_based_practice', 'original_practice'] as const;
export type Provenance = (typeof PROVENANCES)[number];

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const QUESTION_TYPES = [
  'single_choice',
  'multiple_choice',
  'true_false',
  'fill_blank',
  'ordering',
  'matching',
  'short_answer'
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const sourceRefSchema = new Schema(
  {
    title: { type: String, trim: true },
    url: { type: String, trim: true },
    lawId: { type: Schema.Types.ObjectId, ref: 'Law' },
    lawVersionId: { type: Schema.Types.ObjectId, ref: 'LawVersion' },
    articleId: { type: Schema.Types.ObjectId, ref: 'LawArticle' },
    articleNumber: String,
    clauseNumber: String,
    eventId: { type: Schema.Types.ObjectId, ref: 'HistoryEvent' },
    topicId: { type: Schema.Types.ObjectId, ref: 'HistoryTopic' },
    sourceId: { type: Schema.Types.ObjectId, ref: 'Source' },
    author: String,
    publisher: String,
    publicationYear: Number,
    pageNumber: String,
    note: String,
    accessedAt: Date
  },
  { _id: false }
);

export const citationSchema = new Schema(
  {
    sourceId: { type: Schema.Types.ObjectId, ref: 'Source' },
    title: { type: String, required: true, trim: true },
    author: String,
    publisher: String,
    publicationYear: Number,
    pageNumber: String,
    url: String,
    sourceType: String,
    accessedAt: Date,
    supports: String
  },
  { _id: false }
);
