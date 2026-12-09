import { Schema, model, InferSchemaType } from 'mongoose';

const clauseSchema = new Schema(
  {
    number: { type: String, default: '' },
    text: { type: String, required: true },
    kind: { type: String, enum: ['clause', 'subclause', 'paragraph', 'amendment_note'], default: 'paragraph' },
    level: { type: Number, default: 0 },
    /** Эх сурвалж дээр зураасаар дарагдсан (хүчингүй болсон) заалт */
    struck: { type: Boolean, default: false }
  },
  { _id: true }
);

const lawArticleSchema = new Schema(
  {
    lawId: { type: Schema.Types.ObjectId, ref: 'Law', required: true },
    versionId: { type: Schema.Types.ObjectId, ref: 'LawVersion', required: true },
    chapterNumber: { type: String, default: '' },
    chapterTitle: { type: String, default: '' },
    chapterNote: { type: String, default: '' },
    partTitle: { type: String, default: '' },
    subChapterTitle: { type: String, default: '' },
    articleNumber: { type: String, required: true },
    articleTitle: { type: String, default: '' },
    repealed: { type: Boolean, default: false },
    officialText: { type: String, required: true },
    clauses: [clauseSchema],
    simplifiedExplanation: { type: String, default: '' },
    simplifiedStatus: { type: String, enum: ['none', 'draft', 'pending_review', 'verified', 'published'], default: 'none' },
    keywords: [{ type: String }],
    terms: [{ term: String, definition: String, clauseNumber: String, _id: false }],
    order: { type: Number, required: true },
    contentHash: { type: String },
    sourceReference: {
      url: String,
      nodeId: String,
      retrievedAt: Date
    },
    searchText: { type: String, select: false }
  },
  { timestamps: true }
);

lawArticleSchema.index({ versionId: 1, order: 1 });
lawArticleSchema.index({ versionId: 1, articleNumber: 1 }, { unique: true });
lawArticleSchema.index({ lawId: 1, versionId: 1 });
lawArticleSchema.index(
  { articleTitle: 'text', officialText: 'text', keywords: 'text' },
  { default_language: 'none', weights: { articleTitle: 5, keywords: 3, officialText: 1 } }
);

export type LawArticleAttrs = InferSchemaType<typeof lawArticleSchema>;
export const LawArticle = model('LawArticle', lawArticleSchema, 'lawArticles');
