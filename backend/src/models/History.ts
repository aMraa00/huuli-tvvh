import { Schema, model, InferSchemaType } from 'mongoose';
import { CONTENT_STATUSES, citationSchema } from './common.js';

const VERIFICATION = ['unverified', 'pending_review', 'verified', 'needs_review', 'rejected'] as const;

const historyTopicSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: { type: String, enum: ['history', 'intelligence_history'], default: 'history' },
    program: { type: String, enum: ['core', 'additional'], default: 'core', index: true },
    period: { type: String, default: '' },
    startYear: Number,
    endYear: Number,
    summary: { type: String, default: '' },
    sections: [
      {
        key: String,
        heading: { type: String, required: true },
        body: { type: String, default: '' },
        citations: [citationSchema]
      }
    ],
    keywords: [String],
    sources: [citationSchema],
    verificationStatus: { type: String, enum: VERIFICATION, default: 'pending_review' },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft', index: true },
    order: { type: Number, default: 0 },
    searchText: { type: String, select: false }
  },
  { timestamps: true }
);

const historyEventSchema = new Schema(
  {
    topicId: { type: Schema.Types.ObjectId, ref: 'HistoryTopic', index: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: { type: String, enum: ['history', 'intelligence_history'], default: 'history', index: true },
    program: { type: String, enum: ['core', 'additional'], default: 'core' },
    year: { type: Number, required: true, index: true },
    eventDate: Date,
    dateLabel: { type: String, required: true },
    datePrecision: { type: String, enum: ['day', 'month', 'year'], default: 'year' },
    calendarNote: String,
    location: { type: String, default: '' },
    summary: { type: String, required: true },
    content: { type: String, default: '' },
    causes: [String],
    outcomes: [String],
    significance: { type: String, default: '' },
    people: [{ name: { type: String, required: true }, role: String, _id: false }],
    images: [{ url: String, caption: String, credit: String, license: String, _id: false }],
    keywords: [String],
    memorizeDates: [{ label: String, date: String, _id: false }],
    sources: [citationSchema],
    verificationStatus: { type: String, enum: VERIFICATION, default: 'pending_review' },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft', index: true },
    order: { type: Number, default: 0 },
    searchText: { type: String, select: false }
  },
  { timestamps: true }
);

historyEventSchema.index({ year: 1, eventDate: 1, order: 1 });
historyEventSchema.index({ title: 'text', summary: 'text', keywords: 'text' }, { default_language: 'none' });

export type HistoryTopicAttrs = InferSchemaType<typeof historyTopicSchema>;
export type HistoryEventAttrs = InferSchemaType<typeof historyEventSchema>;
export const HistoryTopic = model('HistoryTopic', historyTopicSchema, 'historyTopics');
export const HistoryEvent = model('HistoryEvent', historyEventSchema, 'historyEvents');
