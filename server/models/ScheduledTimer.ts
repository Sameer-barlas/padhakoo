import mongoose, { Schema, type Document } from 'mongoose';
import type { TechniqueId } from '../../shared/types';

export type ScheduledTimerStatus = 'pending' | 'processing' | 'sent' | 'cancelled';

export interface ScheduledTimerDocument extends Document {
  alarmKey: string;
  userId: string | null;
  deviceId: string | null;
  endpoint: string | null;
  keys: {
    p256dh: string;
    auth: string;
  } | null;
  cancelTokenHash: string | null;
  timerKey: string;
  phase: 'focus' | 'break';
  technique: TechniqueId;
  topic: string;
  plannedDurationSec: number;
  hasBreakAfter: boolean;
  breakMinutes: number;
  isLongBreak: boolean;
  endsAt: number;
  fireAt: number;
  status: ScheduledTimerStatus;
  attempts: number;
  sentAt: Date | null;
  expiresAt: Date;
}

const scheduledTimerSchema = new Schema<ScheduledTimerDocument>(
  {
    alarmKey: { type: String, required: true, unique: true },
    userId: { type: String, default: null, index: true },
    deviceId: { type: String, default: null },
    endpoint: { type: String, default: null },
    keys: {
      type: {
        p256dh: { type: String, required: true },
        auth: { type: String, required: true },
      },
      default: null,
      _id: false,
    },
    cancelTokenHash: { type: String, default: null },
    timerKey: { type: String, required: true },
    phase: { type: String, enum: ['focus', 'break'], required: true },
    technique: {
      type: String,
      enum: ['easy', 'pomodoro', '52-17', 'deep', 'flowtime', 'recall', 'feynman', 'custom'],
      required: true,
    },
    topic: { type: String, default: '', maxlength: 80 },
    plannedDurationSec: { type: Number, required: true, min: 1, max: 14400 },
    hasBreakAfter: { type: Boolean, default: true },
    breakMinutes: { type: Number, default: 5, min: 0, max: 60 },
    isLongBreak: { type: Boolean, default: false },
    endsAt: { type: Number, required: true },
    fireAt: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'sent', 'cancelled'],
      required: true,
      default: 'pending',
    },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

scheduledTimerSchema.index({ status: 1, fireAt: 1 });
scheduledTimerSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ScheduledTimerModel =
  mongoose.models.ScheduledTimer ||
  mongoose.model<ScheduledTimerDocument>('ScheduledTimer', scheduledTimerSchema);
