import mongoose, { Schema } from 'mongoose';

export interface PushSubscriptionDocument {
  endpoint: string;
  userId: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

const pushSubscriptionSchema = new Schema<PushSubscriptionDocument>(
  {
    endpoint: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
  },
  { timestamps: true }
);

export const PushSubscriptionModel =
  mongoose.models.PushSubscription ||
  mongoose.model<PushSubscriptionDocument>('PushSubscription', pushSubscriptionSchema);
