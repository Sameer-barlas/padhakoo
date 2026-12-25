import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as webpush from 'web-push';
import { z } from 'zod';
import { getVapidConfig } from '../config';
import { csrfCheck, requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { PushSubscriptionModel } from '../models/PushSubscription';
import { ReminderLogModel } from '../models/ReminderLog';
import { buildPushNotificationPayload, isReminderSchedulerActive } from '../reminders';

const router = Router();

const testPushLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Please wait a moment before sending another test push.' },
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

export default router;
