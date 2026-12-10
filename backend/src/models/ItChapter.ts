import { Schema, model, InferSchemaType } from 'mongoose';
import { CONTENT_STATUSES } from './common.js';

const itSourceSchema = new Schema(
  {
    title: { type: String, required: true },
    url: String,
    publisher: String,
    accessedAt: Date
  },
  { _id: false }
);

/** Компьютер ба мэдээллийн технологийн нэг бүлэг (хичээл). */
const itChapterSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true },
    number: { type: Number, required: true, index: true },
    title: { type: String, required: true, trim: true },
    icon: { type: String, default: 'Monitor' },
    summary: { type: String, default: '' },
    objectives: [String],
    sections: [{ key: String, heading: { type: String, required: true }, body: { type: String, default: '' }, _id: false }],
    terms: [{ abbr: String, en: { type: String, required: true }, mn: { type: String, required: true }, def: String, _id: false }],
    tables: [{ title: String, headers: [String], rows: [[String]], _id: false }],
    steps: [{ title: { type: String, required: true }, items: [String], _id: false }],
    examples: [String],
    mistakes: [String],
    memorize: [String],
    formulas: [{ name: String, syntax: String, example: String, note: String, _id: false }],
    examSummary: [String],
    conclusion: { type: String, default: '' },
    /** Аль программ/хувилбарт хамаарах (жишээ: "Windows 10, Windows 11") */
    versionNote: { type: String, default: '' },
    /** Холбогдох лавлах сангийн ангилал (shortcut app, excel function group) */
    shortcutApps: [String],
    labLinks: [{ to: String, label: String, _id: false }],
    lawSlugs: [String],
    targetQuestionCount: { type: Number, default: 0 },
    sources: [itSourceSchema],
    contentUpdatedAt: Date,
    status: { type: String, enum: CONTENT_STATUSES, default: 'published', index: true },
    searchText: { type: String, select: false }
  },
  { timestamps: true }
);

export type ItChapterAttrs = InferSchemaType<typeof itChapterSchema>;
export const ItChapter = model('ItChapter', itChapterSchema, 'itChapters');
