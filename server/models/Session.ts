import mongoose, { Schema } from 'mongoose';
import type { TechniqueId } from '../../shared/types';

export interface SessionDocument {
  _id: string;
  userId: string;
  startedAt: number;
  endedAt: number;
  localDate: string;
  focusSeconds: number;
  technique: TechniqueId;
  topic: string;
}

const sessionSchema = new Schema<SessionDocument>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    startedAt: { type: Number, required: true },
    endedAt: { type: Number, required: true },
    localDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    focusSeconds: { type: Number, required: true, min: 1, max: 14400 },
    technique: {
      type: String,
      required: true,
      enum: ['easy', 'pomodoro', '52-17', 'deep', 'flowtime', 'recall', 'feynman', 'custom'],
    },
    topic: { type: String, default: '', maxlength: 80 },
  },
  { versionKey: false }
);

sessionSchema.index({ userId: 1, localDate: 1 });

export const SessionModel =
  mongoose.models.Session || mongoose.model<SessionDocument>('Session', sessionSchema);
