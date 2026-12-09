import { Schema, model, InferSchemaType } from 'mongoose';

const lawVersionSchema = new Schema(
  {
    lawId: { type: Schema.Types.ObjectId, ref: 'Law', required: true, index: true },
    versionNumber: { type: Number, required: true },
    enactedDate: Date,
    effectiveDate: Date,
    amendmentDate: Date,
    sourceUrl: { type: String, required: true },
    contentHash: { type: String, required: true },
    verificationStatus: {
      type: String,
      enum: ['pending_review', 'verified', 'rejected', 'superseded'],
      default: 'pending_review'
    },
    origin: { type: String, enum: ['legalinfo_fetch', 'admin_import', 'manual'], default: 'legalinfo_fetch' },
    fetchedAt: Date,
    publishedAt: Date,
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    articleCount: { type: Number, default: 0 },
    chapterCount: { type: Number, default: 0 },
    amendmentNotes: [{ type: String }],
    preamble: [{ type: String }],
    closing: [{ type: String }],
    editionNote: String,
    effectiveDateNote: String,
    notes: String
  },
  { timestamps: true }
);

lawVersionSchema.index({ lawId: 1, versionNumber: 1 }, { unique: true });

export type LawVersionAttrs = InferSchemaType<typeof lawVersionSchema>;
export const LawVersion = model('LawVersion', lawVersionSchema, 'lawVersions');
