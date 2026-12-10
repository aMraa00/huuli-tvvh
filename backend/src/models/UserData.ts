import { Schema, model, InferSchemaType } from 'mongoose';

const gameSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    guestKey: { type: String, select: false },
    gameType: { type: String, enum: ['flashcards', 'matching', 'timeline', 'fill_blank', 'quiz'], required: true },
    category: { type: String, enum: ['law', 'history', 'intelligence_history', 'it', 'mixed'], default: 'mixed' },
    skills: [String],
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    topicId: Schema.Types.ObjectId,
    items: [{ key: String, questionId: Schema.Types.ObjectId, eventId: Schema.Types.ObjectId, _id: false }],
    answers: [
      { key: String, value: Schema.Types.Mixed, isCorrect: Boolean, answeredAt: Date, _id: false }
    ],
    score: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    incorrectCount: { type: Number, default: 0 },
    bestStreak: { type: Number, default: 0 },
    hintsUsed: { type: Number, default: 0 },
    duration: { type: Number, default: 0 },
    earnedXP: { type: Number, default: 0 },
    offline: { type: Boolean, default: false },
    clientId: { type: String },
    status: { type: String, enum: ['active', 'finished'], default: 'active' },
    finishedAt: Date
  },
  { timestamps: true }
);
gameSessionSchema.index({ userId: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } });

const readingProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contentType: { type: String, enum: ['law', 'history', 'it'], required: true },
    contentId: { type: Schema.Types.ObjectId, required: true },
    versionId: Schema.Types.ObjectId,
    lastPosition: { articleId: String, scrollRatio: Number, label: String },
    completedItems: [String],
    totalItems: { type: Number, default: 0 },
    progressPercentage: { type: Number, default: 0 },
    lastReadAt: { type: Date, default: () => new Date() }
  },
  { timestamps: true }
);
readingProgressSchema.index({ userId: 1, contentType: 1, contentId: 1 }, { unique: true });
readingProgressSchema.index({ userId: 1, lastReadAt: -1 });

const bookmarkSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contentType: { type: String, enum: ['law', 'article', 'history_topic', 'history_event', 'glossary', 'it_chapter'], required: true },
    contentId: { type: Schema.Types.ObjectId, required: true },
    articleId: { type: Schema.Types.ObjectId, default: null },
    title: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    link: { type: String, default: '' }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
bookmarkSchema.index({ userId: 1, contentType: 1, contentId: 1, articleId: 1 }, { unique: true });

const noteSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contentType: { type: String, enum: ['law', 'history_topic', 'history_event', 'it_chapter'], default: 'law' },
    contentId: { type: Schema.Types.ObjectId, required: true },
    articleId: { type: Schema.Types.ObjectId, default: null },
    title: { type: String, default: '' },
    link: { type: String, default: '' },
    selectedText: { type: String, default: '', maxlength: 5000 },
    noteText: { type: String, default: '', maxlength: 10000 },
    highlightColor: { type: String, enum: ['none', 'yellow', 'green', 'blue', 'pink'], default: 'none' },
    clientId: String
  },
  { timestamps: true }
);
noteSchema.index({ userId: 1, contentId: 1 });
noteSchema.index({ userId: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } });

const dailyActivitySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    studySeconds: { type: Number, default: 0 },
    studyMinutes: { type: Number, default: 0 },
    completedCards: { type: Number, default: 0 },
    completedExams: { type: Number, default: 0 },
    completedGames: { type: Number, default: 0 },
    articlesRead: { type: Number, default: 0 },
    correctAnswers: { type: Number, default: 0 },
    totalAnswers: { type: Number, default: 0 },
    earnedXP: { type: Number, default: 0 }
  },
  { timestamps: true }
);
dailyActivitySchema.index({ userId: 1, date: 1 }, { unique: true });

const studyPlanSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    days: { type: Number, enum: [7, 14, 30], required: true },
    startDate: { type: String, required: true },
    status: { type: String, enum: ['active', 'completed', 'cancelled'], default: 'active' },
    items: [
      {
        day: Number,
        date: String,
        tasks: [
          {
            key: String,
            type: { type: String, enum: ['read_law', 'read_history', 'flashcards', 'exam', 'game', 'mistakes'] },
            label: String,
            link: String,
            targetId: String,
            done: { type: Boolean, default: false },
            _id: false
          }
        ],
        _id: false
      }
    ]
  },
  { timestamps: true }
);

/** Хэрэглэгчийн алдсан асуулт — зөв хариулах хүртэл давтлагын жагсаалтад үлдэнэ. */
const userMistakeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    category: String,
    topicId: Schema.Types.ObjectId,
    topicLabel: String,
    wrongCount: { type: Number, default: 0 },
    correctStreak: { type: Number, default: 0 },
    lastWrongAt: Date,
    lastSource: { type: String, enum: ['exam', 'game'], default: 'exam' },
    resolved: { type: Boolean, default: false }
  },
  { timestamps: true }
);
userMistakeSchema.index({ userId: 1, questionId: 1 }, { unique: true });
userMistakeSchema.index({ userId: 1, resolved: 1, lastWrongAt: -1 });

export const UserMistake = model('UserMistake', userMistakeSchema, 'userMistakes');

export type GameSessionAttrs = InferSchemaType<typeof gameSessionSchema>;
export const GameSession = model('GameSession', gameSessionSchema, 'gameSessions');
export const ReadingProgress = model('ReadingProgress', readingProgressSchema, 'readingProgress');
export const Bookmark = model('Bookmark', bookmarkSchema);
export const Note = model('Note', noteSchema);
export const DailyActivity = model('DailyActivity', dailyActivitySchema, 'dailyActivity');
export const StudyPlan = model('StudyPlan', studyPlanSchema, 'studyPlans');
