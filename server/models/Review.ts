import mongoose, { Schema } from 'mongoose';

export interface ReviewDocument {
  _id: string;
  userId: string;
  topic: string;
  stage: number;
  dueDate: string;
  completed: boolean;
  deleted: boolean;
  updatedAt: number;
}

const reviewSchema = new Schema<ReviewDocument>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    topic: { type: String, required: true, maxlength: 120 },
    stage: { type: Number, required: true, min: 0, max: 4 },
    dueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    completed: { type: Boolean, required: true, default: false },
    deleted: { type: Boolean, required: true, default: false },
    updatedAt: { type: Number, required: true },
  },
  { versionKey: false }
);

reviewSchema.index({ userId: 1, dueDate: 1 });

export const ReviewModel =
  mongoose.models.Review || mongoose.model<ReviewDocument>('Review', reviewSchema);
