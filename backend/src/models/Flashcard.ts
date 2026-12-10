import { Schema, model, InferSchemaType } from 'mongoose';
import { CATEGORIES, CONTENT_STATUSES, DIFFICULTIES, VERIFICATION_STATUSES, sourceRefSchema } from './common.js';

const flashcardSchema = new Schema(
  {
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    topicType: { type: String, enum: ['law', 'history_topic', 'it_chapter'], required: true },
    topicId: { type: Schema.Types.ObjectId, required: true, index: true },
    topicLabel: { type: String, default: '' },
    front: { type: String, required: true },
    back: { type: String, required: true },
    explanation: { type: String, default: '' },
    difficulty: { type: String, enum: DIFFICULTIES, default: 'medium' },
    sourceReference: { type: sourceRefSchema, required: true },
    lawVersionId: { type: Schema.Types.ObjectId, ref: 'LawVersion' },
    verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: 'unverified' },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft', index: true },
    generator: { type: String, default: 'manual' },
    dedupeKey: { type: String, unique: true, sparse: true },
    isMock: { type: Boolean, default: false },
    createdFromUserId: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

const userFlashcardProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    flashcardId: { type: Schema.Types.ObjectId, ref: 'Flashcard', required: true },
    easeFactor: { type: Number, default: 2.5 },
    /** минутаар */
    interval: { type: Number, default: 0 },
    step: { type: Number, default: 0 },
    repetitionCount: { type: Number, default: 0 },
    lapses: { type: Number, default: 0 },
    lastRating: { type: String, enum: ['again', 'hard', 'good', 'easy'] },
    nextReviewAt: { type: Date, default: () => new Date() },
    lastReviewedAt: Date,
    masteryLevel: { type: Number, default: 0, min: 0, max: 5 }
  },
  { timestamps: true }
);

userFlashcardProgressSchema.index({ userId: 1, flashcardId: 1 }, { unique: true });
userFlashcardProgressSchema.index({ userId: 1, nextReviewAt: 1 });

export type FlashcardAttrs = InferSchemaType<typeof flashcardSchema>;
export const Flashcard = model('Flashcard', flashcardSchema);
export const UserFlashcardProgress = model('UserFlashcardProgress', userFlashcardProgressSchema, 'userFlashcardProgress');
