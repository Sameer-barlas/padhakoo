import { Router } from 'express';
import { z } from 'zod';
import { getVapidConfig } from '../config';
import { csrfCheck, requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { PushSubscriptionModel } from '../models/PushSubscription';

const router = Router();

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

export default router;
