import { Schema, model, InferSchemaType } from 'mongoose';
import { CONTENT_STATUSES } from './common.js';

const lawSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    officialName: { type: String, required: true, trim: true },
    shortName: { type: String, trim: true },
    category: {
      type: String,
      enum: ['constitution', 'civil_service', 'intelligence', 'operative', 'secrets', 'ethics', 'other'],
      default: 'other'
    },
    actType: { type: String, default: 'Монгол Улсын хууль' },
    description: { type: String, default: '' },
    sourceUrl: { type: String, required: true },
    sourceLawId: { type: String, index: true },
    currentVersionId: { type: Schema.Types.ObjectId, ref: 'LawVersion' },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft', index: true },
    legalStatus: { type: String, enum: ['in_force', 'repealed', 'unknown'], default: 'unknown' },
    legalStatusNote: String,
    enactedDate: Date,
    enactedDateLabel: String,
    effectiveDate: Date,
    effectiveDateNote: String,
    lastAmendmentDate: Date,
    chapterCount: { type: Number, default: 0 },
    articleCount: { type: Number, default: 0 },
    keyConcepts: [{ type: String }],
    /** Даалгаварт өгсөн нэр ба эх сурвалж дээрх бодит нэрийн зөрүүний тайлбар */
    requestedLabel: { type: String, default: '' },
    labelMismatchNote: { type: String, default: '' },
    verifiedAt: Date,
    lastCheckedAt: Date,
    lastCheckStatus: { type: String, enum: ['ok', 'changed', 'failed', 'never'], default: 'never' },
    order: { type: Number, default: 0 },
    searchText: { type: String, select: false }
  },
  { timestamps: true }
);

lawSchema.index({ title: 'text', officialName: 'text', description: 'text' }, { default_language: 'none' });

export type LawAttrs = InferSchemaType<typeof lawSchema>;
export const Law = model('Law', lawSchema);
