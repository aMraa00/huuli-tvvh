import { Schema, model, InferSchemaType, HydratedDocument } from 'mongoose';

export const ROLES = ['student', 'admin'] as const;
export type Role = (typeof ROLES)[number];

const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200 },
    passwordHash: { type: String, required: true, select: false },
    avatar: { type: String, default: '' },
    role: { type: String, enum: ROLES, default: 'student', index: true },
    isActive: { type: Boolean, default: true },
    dailyGoal: {
      minutes: { type: Number, default: 20, min: 5, max: 480 },
      cards: { type: Number, default: 15, min: 0, max: 500 }
    },
    totalXP: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastActiveDate: { type: String, default: null },
    lastLoginAt: Date,
    preferences: {
      readerTheme: { type: String, enum: ['light', 'dark', 'sepia'], default: 'light' },
      fontSize: { type: Number, default: 18, min: 16, max: 26 },
      lineHeight: { type: Number, default: 1.7, min: 1.2, max: 2.4 },
      sound: { type: Boolean, default: true },
      animations: { type: Boolean, default: true },
      ttsRate: { type: Number, default: 1, min: 0.5, max: 2 }
    }
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  }
});

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs>;
export const User = model('User', userSchema);
