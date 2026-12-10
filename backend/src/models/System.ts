import { Schema, model } from 'mongoose';
import { CONTENT_STATUSES } from './common.js';

const sourceSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    author: { type: String, default: '' },
    publisher: { type: String, default: '' },
    publicationYear: Number,
    pageNumber: { type: String, default: '' },
    url: { type: String, default: '' },
    sourceType: {
      type: String,
      enum: ['official_law', 'government', 'book', 'archive', 'academic', 'international', 'encyclopedia', 'other'],
      default: 'other'
    },
    accessedAt: Date,
    verifiedAt: Date,
    verificationStatus: { type: String, enum: ['unverified', 'pending_review', 'verified', 'rejected'], default: 'unverified' },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);
sourceSchema.index({ title: 1, url: 1 }, { unique: true });

const glossarySchema = new Schema(
  {
    term: { type: String, required: true, trim: true },
    slug: { type: String, required: true },
    definition: { type: String, required: true },
    category: { type: String, enum: ['law', 'history', 'intelligence_history', 'it'], default: 'law' },
    lawId: { type: Schema.Types.ObjectId, ref: 'Law' },
    lawVersionId: { type: Schema.Types.ObjectId, ref: 'LawVersion' },
    articleId: { type: Schema.Types.ObjectId, ref: 'LawArticle' },
    articleNumber: String,
    clauseNumber: String,
    sourceTitle: String,
    sourceUrl: String,
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft', index: true },
    verificationStatus: { type: String, default: 'auto_derived' },
    searchText: { type: String, select: false }
  },
  { timestamps: true, collection: 'glossary' }
);
glossarySchema.index({ slug: 1, lawId: 1 }, { unique: true });

const notificationSchema = new Schema(
  {
    audience: { type: String, enum: ['all', 'admins', 'user'], required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    type: { type: String, enum: ['law_update', 'content', 'system', 'reminder'], default: 'system' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: '' },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

const contentUpdateSchema = new Schema(
  {
    lawId: { type: Schema.Types.ObjectId, ref: 'Law', required: true, index: true },
    status: {
      type: String,
      enum: ['fetch_failed', 'no_change', 'change_detected', 'approved', 'rejected'],
      required: true
    },
    trigger: { type: String, enum: ['cron', 'manual', 'import'], default: 'cron' },
    previousVersionId: { type: Schema.Types.ObjectId, ref: 'LawVersion' },
    newVersionId: { type: Schema.Types.ObjectId, ref: 'LawVersion' },
    previousHash: String,
    newHash: String,
    diff: {
      added: [{ articleNumber: String, articleTitle: String, _id: false }],
      removed: [{ articleNumber: String, articleTitle: String, _id: false }],
      changed: [{ articleNumber: String, articleTitle: String, before: String, after: String, _id: false }]
    },
    error: String,
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    affectedQuestions: { type: Number, default: 0 },
    affectedFlashcards: { type: Number, default: 0 }
  },
  { timestamps: true, collection: 'contentUpdates' }
);

const refreshTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    replacedByHash: String,
    userAgent: String,
    ip: String
  },
  { timestamps: true, collection: 'refreshTokens' }
);
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorEmail: String,
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: String,
    summary: String,
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    ip: String
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'auditLogs' }
);
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });

export const Source = model('Source', sourceSchema);
export const Glossary = model('Glossary', glossarySchema);
export const Notification = model('Notification', notificationSchema);
export const ContentUpdate = model('ContentUpdate', contentUpdateSchema);
export const RefreshToken = model('RefreshToken', refreshTokenSchema);
export const AuditLog = model('AuditLog', auditLogSchema);
