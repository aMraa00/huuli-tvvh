import { Schema, model, InferSchemaType } from 'mongoose';
import { CATEGORIES, CONTENT_STATUSES, DIFFICULTIES, PROVENANCES, QUESTION_TYPES, VERIFICATION_STATUSES, sourceRefSchema } from './common.js';

const questionSchema = new Schema(
  {
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    topicType: { type: String, enum: ['law', 'history_topic', 'it_chapter'], required: true },
    provenance: { type: String, enum: PROVENANCES },
    /** IT асуултын дэд төрөл: shortcut, formula_result, unit_calc, icon ... (тоглоом, шүүлтүүрт) */
    skill: { type: String, index: true },
    /** Асуултад хамаарах хүснэгт (Excel) эсвэл дүрс (icon id) */
    media: { table: [[String]], icon: String, _id: false },
    topicId: { type: Schema.Types.ObjectId, required: true, index: true },
    topicLabel: { type: String, default: '' },
    questionType: { type: String, enum: QUESTION_TYPES, required: true, index: true },
    questionText: { type: String, required: true },
    /** Сонголт, дараалуулах элемент: [{ id, text, meta }] */
    options: [{ id: { type: String, required: true }, text: { type: String, required: true }, meta: String, _id: false }],
    /** Хослуулах асуулт: [{ id, left, right }] */
    pairs: [{ id: { type: String, required: true }, left: String, right: String, _id: false }],
    /**
     * single_choice: option id; multiple_choice: option id[]; true_false: boolean;
     * fill_blank/short_answer: string; ordering: option id[] (зөв дараалал); matching: { [pairId]: pairId }
     */
    correctAnswer: { type: Schema.Types.Mixed, required: true },
    acceptedAnswers: [String],
    blankContext: { before: String, after: String },
    hint: String,
    explanation: { type: String, required: true },
    difficulty: { type: String, enum: DIFFICULTIES, default: 'medium', index: true },
    sourceReference: { type: sourceRefSchema, required: true },
    lawVersionId: { type: Schema.Types.ObjectId, ref: 'LawVersion' },
    verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: 'unverified' },
    verificationNote: String,
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft', index: true },
    generator: { type: String, default: 'manual' },
    dedupeKey: { type: String, unique: true, sparse: true },
    tags: [String],
    isMock: { type: Boolean, default: false, index: true },
    stats: { attempts: { type: Number, default: 0 }, correct: { type: Number, default: 0 } },
    searchText: { type: String, select: false }
  },
  { timestamps: true }
);

questionSchema.index({ status: 1, category: 1, topicId: 1, difficulty: 1, questionType: 1 });
questionSchema.index({ questionText: 'text', explanation: 'text' }, { default_language: 'none' });

export type QuestionAttrs = InferSchemaType<typeof questionSchema>;
export const Question = model('Question', questionSchema);
