import mongoose, { Schema, type Document } from 'mongoose';
import type { CustomGoal, Plan, Settings } from '../../shared/types';

export interface UserDocument extends Document {
  username: string;
  passwordHash: string;
  recoveryHash: string;
  tokenVersion: number;
  name: string;
  timezone: string;
  profileUpdatedAt: number;
  settings: Settings | null;
  settingsUpdatedAt: number;
  plan: Plan | null;
  planUpdatedAt: number;
  customGoals: CustomGoal[];
}

const userSchema = new Schema<UserDocument>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    passwordHash: { type: String, required: true },
    recoveryHash: { type: String, required: true },
    tokenVersion: { type: Number, required: true, default: 0 },
    name: { type: String, required: true, trim: true, maxlength: 30 },
    timezone: { type: String, required: true, default: 'UTC', maxlength: 100 },
    profileUpdatedAt: { type: Number, required: true, default: () => Date.now() },
    settings: { type: Schema.Types.Mixed, default: null },
    settingsUpdatedAt: { type: Number, required: true, default: 0 },
    plan: { type: Schema.Types.Mixed, default: null },
    planUpdatedAt: { type: Number, required: true, default: 0 },
    customGoals: { type: Schema.Types.Mixed, default: () => [] },
  },
  { timestamps: true }
);

export const UserModel =
  mongoose.models.User || mongoose.model<UserDocument>('User', userSchema);
