import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as webpush from 'web-push';
import { z } from 'zod';
import { getVapidConfig } from '../config';
import { isDbConnected } from '../db';
import { csrfCheck, optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { PushSubscriptionModel } from '../models/PushSubscription';
import { ReminderLogModel } from '../models/ReminderLog';
import { ScheduledTimerModel } from '../models/ScheduledTimer';
import { buildPushNotificationPayload, isReminderSchedulerActive } from '../reminders';
import {
  SERVER_FIRE_GRACE_MS,
  hashSecretToken,
  isTimerAlarmSchedulerActive,
  nudgeTimerAlarmScheduler,
} from '../timerAlarms';

const router = Router();

const testPushLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Please wait a moment before sending another test push.' },
});

const timerAlarmLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many timer alarm updates. Please wait a moment.' },
});

const subscriptionSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine((u) => u.startsWith('https://'), 'Push endpoint must use HTTPS.'),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(8).max(256),
  }),
});

const techniqueSchema = z.enum([
  'easy',
  'pomodoro',
  '52-17',
  'deep',
  'flowtime',
  'recall',
  'feynman',
  'custom',
]);

const scheduleTimerSchema = z.object({
  deviceId: z.string().min(8).max(80),
  timerKey: z.string().min(4).max(160),
  cancelToken: z.string().min(16).max(128).optional(),
  phase: z.enum(['focus', 'break']),
  technique: techniqueSchema,
  topic: z.string().max(80).optional().default(''),
  plannedDurationSec: z.number().int().min(1).max(14400),
  hasBreakAfter: z.boolean().optional().default(true),
  breakMinutes: z.number().int().min(0).max(60).optional().default(5),
  isLongBreak: z.boolean().optional().default(false),
  endsAt: z.number().finite(),
  subscription: subscriptionSchema.optional(),
});

const cancelTimerSchema = z.object({
  deviceId: z.string().min(8).max(80).optional(),
  timerKey: z.string().min(4).max(160).optional(),
  cancelToken: z.string().min(16).max(128).optional(),
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine((u) => u.startsWith('https://'), 'Push endpoint must use HTTPS.')
    .optional(),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().min(1).max(2048),
});

router.get('/public-key', (_req, res) => {
  const vapid = getVapidConfig();
  if (!vapid) {
    res.status(503).json({
      configured: false,
      error: 'Connect MongoDB (MONGODB_URI) so push keys are generated automatically.',
    });
    return;
  }
  res.json({ configured: true, publicKey: vapid.publicKey });
});

router.get('/status', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = String(req.authUser!._id);
  const vapid = getVapidConfig();

  try {
    const [subscriptionCount, lastLog] = await Promise.all([
      PushSubscriptionModel.countDocuments({ userId }).exec(),
      ReminderLogModel.findOne({ userId }).sort({ sentAt: -1 }).lean().exec(),
    ]);

    res.json({
      configured: Boolean(vapid),
      subscriptionCount,
      schedulerActive: isReminderSchedulerActive(),
      timerSchedulerActive: isTimerAlarmSchedulerActive(),
      timezone: req.authUser!.timezone || 'UTC',
      lastSentAt: lastLog?.sentAt ? new Date(lastLog.sentAt).toISOString() : null,
      lastSentSlot: lastLog?.slot ?? null,
    });
  } catch {
    res.status(500).json({ error: 'Could not check reminder status.' });
  }
});

router.post('/subscribe', csrfCheck, requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!getVapidConfig()) {
    res.status(503).json({ error: 'Push keys are not ready yet.' });
    return;
  }

  const parsed = subscriptionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid push subscription.' });
    return;
  }

  const userId = String(req.authUser!._id);

  try {
    await PushSubscriptionModel.updateOne(
      { endpoint: parsed.data.endpoint },
      {
        $set: {
          endpoint: parsed.data.endpoint,
          userId,
          keys: {
            p256dh: parsed.data.keys.p256dh,
            auth: parsed.data.keys.auth,
          },
        },
      },
      { upsert: true }
    ).exec();

    res.status(201).json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not save reminder subscription.' });
  }
});

router.delete('/subscribe', csrfCheck, requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = unsubscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Endpoint is required.' });
    return;
  }

  const userId = String(req.authUser!._id);
  try {
    await PushSubscriptionModel.deleteOne({
      endpoint: parsed.data.endpoint,
      userId,
    }).exec();
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not remove reminder subscription.' });
  }
});

router.post('/test', csrfCheck, requireAuth, testPushLimiter, async (req: AuthenticatedRequest, res) => {
  const vapid = getVapidConfig();
  if (!vapid) {
    res.status(503).json({ error: 'Push keys are not ready yet.' });
    return;
  }

  const user = req.authUser!;
  const userId = String(user._id);

  try {
    const subs = await PushSubscriptionModel.find({ userId }).lean().exec();
    if (subs.length === 0) {
      res.status(400).json({
        error: 'No device is subscribed yet. Tap "Enable push" first to link this browser/phone.',
      });
      return;
    }

    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

    const payload = buildPushNotificationPayload({
      title: `🔥 Padhakoo says hi, ${user.name}!`,
      body: `Closed-app push is working! You'll get fun streak flame reminders at your selected times.`,
      mood: 'cheer',
      badgeLabel: 'PUSH CONNECTED',
      ctaLabel: 'Start 25m focus',
      slot: 'test',
      url: '/timer',
    });

    let sent = 0;
    let pruned = 0;
    let failed = 0;

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
            },
            payload,
            { TTL: 300 }
          );
          sent += 1;
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            pruned += 1;
            await PushSubscriptionModel.deleteOne({ _id: sub._id }).exec();
          } else {
            failed += 1;
          }
        }
      })
    );

    res.json({ ok: sent > 0, sent, pruned, failed, total: subs.length });
  } catch {
    res.status(500).json({ error: 'Could not send test push notification.' });
  }
});

router.post(
  '/timer/schedule',
  csrfCheck,
  timerAlarmLimiter,
  optionalAuth,
  async (req: AuthenticatedRequest, res) => {
    if (!isDbConnected() || !getVapidConfig()) {
      res.status(503).json({ error: 'Background push alerts are not configured yet.' });
      return;
    }

    const parsed = scheduleTimerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid timer alarm payload.' });
      return;
    }

    const now = Date.now();
    const d = parsed.data;
    if (d.endsAt < now - 5_000 || d.endsAt > now + 5 * 3600_000) {
      res.status(400).json({ error: 'Timer end time is out of valid range.' });
      return;
    }

    const userId = req.authUser ? String(req.authUser._id) : null;
    if (!userId && (!d.subscription || !d.cancelToken)) {
      res.status(400).json({ error: 'Push subscription and cancel token are required in guest mode.' });
      return;
    }

    try {
      // Keep signed-in user's push subscription up to date if included
      if (userId && d.subscription) {
        await PushSubscriptionModel.updateOne(
          { endpoint: d.subscription.endpoint },
          {
            $set: {
              endpoint: d.subscription.endpoint,
              userId,
              keys: {
                p256dh: d.subscription.keys.p256dh,
                auth: d.subscription.keys.auth,
              },
            },
          },
          { upsert: true }
        ).exec();
      }

      // Signed-in users must have at least one subscription
      if (userId) {
        const subCount = await PushSubscriptionModel.countDocuments({ userId }).exec();
        if (subCount === 0 && !d.subscription) {
          res.status(400).json({ error: 'No push subscription registered for this account.' });
          return;
        }
      }

      const alarmKey = userId
        ? `u:${userId}:${d.deviceId}`
        : `g:${hashSecretToken(d.subscription!.endpoint)}`;
      const fireAt = Math.max(now + 500, Math.round(d.endsAt + SERVER_FIRE_GRACE_MS));
      const expiresAt = new Date(Math.max(now, d.endsAt) + 24 * 3600_000);

      await ScheduledTimerModel.updateOne(
        { alarmKey },
        {
          $set: {
            alarmKey,
            userId,
            deviceId: d.deviceId,
            endpoint: d.subscription?.endpoint ?? null,
            keys: userId
              ? null
              : d.subscription
                ? {
                    p256dh: d.subscription.keys.p256dh,
                    auth: d.subscription.keys.auth,
                  }
                : null,
            cancelTokenHash: d.cancelToken ? hashSecretToken(d.cancelToken) : null,
            timerKey: d.timerKey,
            phase: d.phase,
            technique: d.technique,
            topic: d.topic.trim().slice(0, 80),
            plannedDurationSec: d.plannedDurationSec,
            hasBreakAfter: d.hasBreakAfter,
            breakMinutes: d.breakMinutes,
            isLongBreak: d.isLongBreak,
            endsAt: Math.round(d.endsAt),
            fireAt,
            status: 'pending',
            attempts: 0,
            sentAt: null,
            expiresAt,
          },
        },
        { upsert: true }
      ).exec();

      nudgeTimerAlarmScheduler();
      res.status(201).json({ ok: true, timerKey: d.timerKey, fireAt });
    } catch {
      res.status(500).json({ error: 'Could not schedule background timer alert.' });
    }
  }
);

router.post(
  '/timer/cancel',
  csrfCheck,
  timerAlarmLimiter,
  optionalAuth,
  async (req: AuthenticatedRequest, res) => {
    if (!isDbConnected()) {
      res.status(503).json({ error: 'Database is unavailable.' });
      return;
    }

    const parsed = cancelTimerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cancel request.' });
      return;
    }

    const d = parsed.data;
    const userId = req.authUser ? String(req.authUser._id) : null;

    try {
      if (userId) {
        const filter: Record<string, unknown> = {
          userId,
          status: 'pending',
        };
        if (d.deviceId) {
          filter.alarmKey = `u:${userId}:${d.deviceId}`;
        }
        if (d.timerKey) {
          filter.timerKey = d.timerKey;
        }
        await ScheduledTimerModel.updateMany(filter, { $set: { status: 'cancelled' } }).exec();
      } else {
        if (!d.endpoint || !d.cancelToken) {
          res.status(400).json({ error: 'Endpoint and cancel token are required in guest mode.' });
          return;
        }
        const filter: Record<string, unknown> = {
          alarmKey: `g:${hashSecretToken(d.endpoint)}`,
          cancelTokenHash: hashSecretToken(d.cancelToken),
          status: 'pending',
        };
        if (d.timerKey) {
          filter.timerKey = d.timerKey;
        }
        await ScheduledTimerModel.updateMany(filter, { $set: { status: 'cancelled' } }).exec();
      }

      nudgeTimerAlarmScheduler();
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not cancel background timer alert.' });
    }
  }
);

export default router;
