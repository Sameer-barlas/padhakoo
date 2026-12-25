import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env, getVapidConfig, isCronSecretSet } from '../config';
import { requireDb } from '../db';
import { runRemindersJob } from '../reminders';
import { processDueTimerAlarms } from '../timerAlarms';

const router = Router();

const cronLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reminder triggers.' },
});

function safeCompareSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Triggers Padhakoo's 4 daily check-in notifications (12 AM, 6 AM, 9 AM, 11 AM).
 * If CRON_SECRET is set, requires matching x-cron-secret header.
 * If unset, stays safe via rate-limit + ReminderLog per-slot deduplication.
 */
router.post('/reminders', requireDb, cronLimiter, async (req, res) => {
  if (isCronSecretSet()) {
    const provided = req.headers['x-cron-secret'];
    if (typeof provided !== 'string' || !safeCompareSecret(provided, env.CRON_SECRET)) {
      res.status(401).json({ error: 'Unauthorized cron request.' });
      return;
    }
  }

  if (!getVapidConfig()) {
    res.status(503).json({ error: 'Push keys are not ready yet.' });
    return;
  }

  try {
    const [result, timerResult] = await Promise.all([
      runRemindersJob(),
      processDueTimerAlarms(),
    ]);
    if (!result.ok) {
      res.status(503).json({ error: 'Reminders could not run right now.', reason: result.skippedReason });
      return;
    }
    res.json({ ...result, timers: timerResult });
  } catch {
    res.status(500).json({ error: 'Reminder job failed.' });
  }
});

/**
 * Flushes any due/overdue background timer completion push alarms.
 */
router.post('/timers', requireDb, cronLimiter, async (req, res) => {
  if (isCronSecretSet()) {
    const provided = req.headers['x-cron-secret'];
    if (typeof provided !== 'string' || !safeCompareSecret(provided, env.CRON_SECRET)) {
      res.status(401).json({ error: 'Unauthorized cron request.' });
      return;
    }
  }

  if (!getVapidConfig()) {
    res.status(503).json({ error: 'Push keys are not ready yet.' });
    return;
  }

  try {
    const result = await processDueTimerAlarms();
    if (!result.ok) {
      res.status(503).json({ error: 'Timer alarms could not run right now.', reason: result.skippedReason });
      return;
    }
    res.json(result);
  } catch {
    res.status(500).json({ error: 'Timer alarm job failed.' });
  }
});

export default router;
