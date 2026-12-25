import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { env, ensureRuntimeSecrets, isDbConfigured } from './config';
import { startReminderScheduler } from './reminders';
import { startTimerAlarmScheduler } from './timerAlarms';

// Prevent hanging queries when MongoDB is disconnected
mongoose.set('bufferCommands', false);
mongoose.set('strictQuery', true);

let connecting = false;

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function connectToDatabase(): Promise<void> {
  if (!isDbConfigured()) {
    console.log('[Padhakoo] MONGODB_URI not set — running on this device (guest mode).');
    return;
  }
  if (connecting || isDbConnected()) return;
  connecting = true;

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 10000,
    });
    await ensureRuntimeSecrets();
    startReminderScheduler();
    startTimerAlarmScheduler();
    console.log('[Padhakoo] Connected to MongoDB, runtime keys ready & schedulers active.');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[Padhakoo] MongoDB connection failed (server stays up): ${message}`);
  } finally {
    connecting = false;
  }
}

export function requireDb(_req: Request, res: Response, next: NextFunction): void {
  if (!isDbConfigured()) {
    res.status(503).json({ error: 'Database is not set up yet on this server.' });
    return;
  }
  if (!isDbConnected()) {
    res.status(503).json({ error: 'Database is temporarily unavailable. Please try again shortly.' });
    return;
  }
  next();
}
