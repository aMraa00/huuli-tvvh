import { Schema, model, InferSchemaType } from 'mongoose';
import { CATEGORIES, DIFFICULTIES, QUESTION_TYPES, sourceRefSchema } from './common.js';

export const EXAM_TYPES = ['law', 'history', 'intelligence_history', 'it', 'mixed', 'benchmark', 'daily', 'mistakes', 'adaptive'] as const;

const distributionSchema = new Schema(
  {
    label: { type: String, required: true },
    category: { type: String, enum: CATEGORIES },
    topicIds: [{ type: Schema.Types.ObjectId }],
    count: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const examTemplateSchema = new Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    examType: {
      type: String,
      enum: EXAM_TYPES,
      default: 'mixed'
    },
    categories: [{ type: String, enum: CATEGORIES }],
    /** Жишиг шалгалтын бүтэц: current = хүчин төгөлдөр, historical = өмнөх журам, custom = албан бус */
    structure: { type: String, enum: ['current', 'historical', 'custom'], default: 'custom' },
    sourceNote: { type: String, default: '' },
    topicIds: [{ type: Schema.Types.ObjectId }],
    questionCount: { type: Number, required: true, min: 1, max: 200 },
    /** минутаар; 0 = хугацаагүй */
    duration: { type: Number, default: 0, min: 0, max: 300 },
    passingScore: { type: Number, default: 80, min: 0, max: 100 },
    difficulty: { type: String, enum: [...DIFFICULTIES, 'mixed'], default: 'mixed' },
    questionTypes: [{ type: String, enum: QUESTION_TYPES }],
    questionDistribution: [distributionSchema],
    defaultMode: { type: String, enum: ['practice', 'exam'], default: 'exam' },
    isOfficialStandard: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const snapshotSchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question' },
    questionType: { type: String, enum: QUESTION_TYPES },
    questionText: String,
    options: [{ id: String, text: String, meta: String, _id: false }],
    pairs: [{ id: String, left: String, right: String, _id: false }],
    rightOrder: [String],
    blankContext: { before: String, after: String },
    hint: String,
    correctAnswer: Schema.Types.Mixed,
    acceptedAnswers: [String],
    explanation: String,
    sourceReference: sourceRefSchema,
    lawVersionId: { type: Schema.Types.ObjectId, ref: 'LawVersion' },
    category: String,
    topicId: Schema.Types.ObjectId,
    topicLabel: String,
    difficulty: String,
    provenance: String,
    skill: String,
    media: { table: [[String]], icon: String, _id: false }
  },
  { _id: false }
);

const answerSchema = new Schema(
  {
    index: { type: Number, required: true },
    value: Schema.Types.Mixed,
    isCorrect: Boolean,
    answeredAt: Date
  },
  { _id: false }
);

const examAttemptSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    guestKey: { type: String, index: true, select: false },
    templateId: { type: Schema.Types.ObjectId, ref: 'ExamTemplate' },
    title: { type: String, required: true },
    mode: { type: String, enum: ['practice', 'exam'], required: true },
    config: Schema.Types.Mixed,
    questionSnapshots: [snapshotSchema],
    answers: [answerSchema],
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    incorrectCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    passingScore: { type: Number, default: 80 },
    passed: { type: Boolean, default: false },
    durationSec: { type: Number, default: 0 },
    timeLimitSec: { type: Number, default: 0 },
    topicBreakdown: [{ label: String, category: String, topicId: Schema.Types.ObjectId, total: Number, correct: Number, _id: false }],
    earnedXP: { type: Number, default: 0 },
    startedAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, index: true },
    submittedAt: Date,
    autoSubmitted: { type: Boolean, default: false },
    status: { type: String, enum: ['in_progress', 'submitted', 'expired'], default: 'in_progress', index: true }
  },
  { timestamps: true }
);

examAttemptSchema.index({ userId: 1, status: 1, submittedAt: -1 });

export type ExamTemplateAttrs = InferSchemaType<typeof examTemplateSchema>;
export type ExamAttemptAttrs = InferSchemaType<typeof examAttemptSchema>;
export const ExamTemplate = model('ExamTemplate', examTemplateSchema, 'examTemplates');
export const ExamAttempt = model('ExamAttempt', examAttemptSchema, 'examAttempts');
