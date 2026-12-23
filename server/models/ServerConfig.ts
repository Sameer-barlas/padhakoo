import mongoose, { Schema } from 'mongoose';

export interface ServerConfigDocument {
  _id: string;
  jwtSecret: string;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
  createdAt: Date;
}

const serverConfigSchema = new Schema<ServerConfigDocument>(
  {
    _id: { type: String, required: true },
    jwtSecret: { type: String, required: true },
    vapidPublicKey: { type: String, required: true },
    vapidPrivateKey: { type: String, required: true },
    vapidSubject: { type: String, required: true, default: 'mailto:padhakoo@example.com' },
  },
  { timestamps: true }
);

export const ServerConfigModel =
  mongoose.models.ServerConfig ||
  mongoose.model<ServerConfigDocument>('ServerConfig', serverConfigSchema);
