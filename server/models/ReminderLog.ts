import mongoose, { Schema } from 'mongoose';

export interface ReminderLogDocument {
  userId: string;
  localDate: string;
  slot: string;
  sentAt: Date;
}

const reminderLogSchema = new Schema<ReminderLogDocument>(
  {
    userId: { type: String, required: true },
    localDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    slot: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    sentAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);

reminderLogSchema.index({ userId: 1, localDate: 1, slot: 1 }, { unique: true });

export const ReminderLogModel =
  mongoose.models.ReminderLog ||
  mongoose.model<ReminderLogDocument>('ReminderLog', reminderLogSchema);
