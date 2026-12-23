import crypto from 'node:crypto';
import dotenv from 'dotenv';
import * as webpush from 'web-push';
import { ServerConfigModel } from './models/ServerConfig';

dotenv.config();

export const env = {
  PORT: Number(process.env.PORT || 3000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  MONGODB_URI: (process.env.MONGODB_URI || '').trim(),
  JWT_SECRET: (process.env.JWT_SECRET || '').trim(),
  CRON_SECRET: (process.env.CRON_SECRET || '').trim(),
  VAPID_PUBLIC_KEY: (process.env.VAPID_PUBLIC_KEY || '').trim(),
  VAPID_PRIVATE_KEY: (process.env.VAPID_PRIVATE_KEY || '').trim(),
  VAPID_SUBJECT: (process.env.VAPID_SUBJECT || '').trim(),
};

interface RuntimeSecrets {
  jwtSecret: string;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
}

let cachedSecrets: RuntimeSecrets | null = null;

/**
 * Loads or auto-generates JWT + VAPID keys inside MongoDB so users ONLY need MONGODB_URI.
 * Explicit environment variables always take precedence if provided.
 */
export async function ensureRuntimeSecrets(): Promise<RuntimeSecrets> {
  const existingDoc = await ServerConfigModel.findById('padhakoo-secrets').lean().exec();

  if (existingDoc) {
    cachedSecrets = {
      jwtSecret: env.JWT_SECRET || existingDoc.jwtSecret,
      vapidPublicKey: env.VAPID_PUBLIC_KEY || existingDoc.vapidPublicKey,
      vapidPrivateKey: env.VAPID_PRIVATE_KEY || existingDoc.vapidPrivateKey,
      vapidSubject: env.VAPID_SUBJECT || existingDoc.vapidSubject || 'mailto:padhakoo@example.com',
    };
    return cachedSecrets;
  }

  const generatedVapid = webpush.generateVAPIDKeys();
  const generatedJwt = crypto.randomBytes(32).toString('hex');

  const doc = {
    _id: 'padhakoo-secrets',
    jwtSecret: env.JWT_SECRET || generatedJwt,
    vapidPublicKey: env.VAPID_PUBLIC_KEY || generatedVapid.publicKey,
    vapidPrivateKey: env.VAPID_PRIVATE_KEY || generatedVapid.privateKey,
    vapidSubject: env.VAPID_SUBJECT || 'mailto:padhakoo@example.com',
  };

  try {
    await ServerConfigModel.updateOne(
      { _id: 'padhakoo-secrets' },
      { $setOnInsert: doc },
      { upsert: true }
    ).exec();
  } catch {
    // Race condition safe; fetch again below
  }

  const finalDoc = (await ServerConfigModel.findById('padhakoo-secrets').lean().exec()) ?? doc;
  cachedSecrets = {
    jwtSecret: env.JWT_SECRET || finalDoc.jwtSecret,
    vapidPublicKey: env.VAPID_PUBLIC_KEY || finalDoc.vapidPublicKey,
    vapidPrivateKey: env.VAPID_PRIVATE_KEY || finalDoc.vapidPrivateKey,
    vapidSubject: env.VAPID_SUBJECT || finalDoc.vapidSubject || 'mailto:padhakoo@example.com',
  };
  return cachedSecrets;
}

export function getJwtSecret(): string {
  return env.JWT_SECRET || cachedSecrets?.jwtSecret || '';
}

export function getVapidConfig(): { publicKey: string; privateKey: string; subject: string } | null {
  const publicKey = env.VAPID_PUBLIC_KEY || cachedSecrets?.vapidPublicKey || '';
  const privateKey = env.VAPID_PRIVATE_KEY || cachedSecrets?.vapidPrivateKey || '';
  const subject = env.VAPID_SUBJECT || cachedSecrets?.vapidSubject || 'mailto:padhakoo@example.com';
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

export const isDbConfigured = () => env.MONGODB_URI.length > 0;
export const isAuthConfigured = () => env.MONGODB_URI.length > 0 && (env.JWT_SECRET.length >= 16 || Boolean(cachedSecrets?.jwtSecret));
export const isPushConfigured = () => Boolean(getVapidConfig());
export const isCronSecretSet = () => env.CRON_SECRET.length >= 8;

export const AUTH_COOKIE_NAME = 'padhakoo_token';
