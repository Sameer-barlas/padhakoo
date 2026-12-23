import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as webpush from 'web-push';
import {
  DEFAULT_REMINDER_SLOTS,
  MIN_SIMPLE_DAILY_GOAL_MINUTES,
  getHudHudReminderCopy,
} from '../../shared/constants';
import { calculateStreakFromTotals } from '../../shared/streak';
import type { Settings } from '../../shared/types';
import { env, getVapidConfig, isCronSecretSet } from '../config';
import { requireDb } from '../db';
import { PushSubscriptionModel } from '../models/PushSubscription';
import { ReminderLogModel } from '../models/ReminderLog';
import { SessionModel } from '../models/Session';
import { UserModel } from '../models/User';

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

function getLocalClock(timezone: string, now = new Date()): { localDate: string; minutesOfDay: number } {
  let tz = timezone || 'UTC';
  try {
    Intl.DateTimeFormat('en-CA', { timeZone: tz });
  } catch {
    tz = 'UTC';
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  return {
    localDate: `${get('year')}-${get('month')}-${get('day')}`,
    minutesOfDay: hour * 60 + minute,
  };
}

function parseSlotToMinutes(timeStr: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return null;
  const [h, m] = timeStr.split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Triggers Hud Hud's 4 daily check-in notifications (12 AM, 6 AM, 9 AM, 11 AM).
 * If CRON_SECRET is set, requires matching x-cron-secret header.
 * If unset, stays safe via rate-limit + ReminderLog per-slot deduplication so
 * users only need MONGODB_URI to deploy.
 */
router.post('/reminders', requireDb, cronLimiter, async (req, res) => {
  if (isCronSecretSet()) {
    const provided = req.headers['x-cron-secret'];
    if (typeof provided !== 'string' || !safeCompareSecret(provided, env.CRON_SECRET)) {
      res.status(401).json({ error: 'Unauthorized cron request.' });
      return;
    }
  }

  const vapid = getVapidConfig();
  if (!vapid) {
    res.status(503).json({ error: 'Push keys are not ready yet.' });
    return;
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  try {
    const users = await UserModel.find({ 'settings.reminderEnabled': true })
      .select({ _id: 1, name: 1, timezone: 1, settings: 1 })
      .lean()
      .exec();

    const now = new Date();
    let eligibleCount = 0;
    let sentCount = 0;
    let prunedCount = 0;

    await Promise.all(
      users.map(async (user) => {
        const settings = user.settings as Settings | null;
        if (!settings || !settings.reminderEnabled) return;

        const slots =
          Array.isArray(settings.reminderTimes) && settings.reminderTimes.length > 0
            ? settings.reminderTimes
            : [...DEFAULT_REMINDER_SLOTS];

        const { localDate, minutesOfDay } = getLocalClock(user.timezone || 'UTC', now);

        // Find any slot whose time passed within the last 90 minutes
        const dueSlot = slots.find((slot) => {
          const targetMinutes = parseSlotToMinutes(slot);
          if (targetMinutes === null) return false;
          const diff = minutesOfDay - targetMinutes;
          return diff >= 0 && diff < 90;
        });

        if (!dueSlot) return;

        const userId = String(user._id);
        const userSessions = await SessionModel.find({ userId })
          .select({ localDate: 1, focusSeconds: 1 })
          .lean()
          .exec();

        const totals = new Map<string, number>();
        for (const s of userSessions) {
          totals.set(s.localDate, (totals.get(s.localDate) || 0) + s.focusSeconds);
        }

        const todaySecs = totals.get(localDate) || 0;
        const todayMins = Math.floor(todaySecs / 60);
        // Skip only if today's simple 25-min minimum goal is already done
        if (todayMins >= MIN_SIMPLE_DAILY_GOAL_MINUTES) return;

        const subs = await PushSubscriptionModel.find({ userId }).lean().exec();
        if (subs.length === 0) return;

        eligibleCount += 1;

        try {
          await ReminderLogModel.create({ userId, localDate, slot: dueSlot });
        } catch (err) {
          const code = (err as { code?: number })?.code;
          if (code === 11000) return;
          throw err;
        }

        const streakInfo = calculateStreakFromTotals(totals, localDate);
        const isAtRisk = streakInfo.status === 'at_risk' && streakInfo.streak > 0;
        const copy = getHudHudReminderCopy(dueSlot, user.name, {
          isAtRisk,
          streak: streakInfo.streak,
          remainingMinutes: Math.max(1, MIN_SIMPLE_DAILY_GOAL_MINUTES - todayMins),
        });

        const payload = JSON.stringify({
          title: copy.title,
          body: copy.body,
          url: '/timer',
          slot: dueSlot,
        });

        await Promise.allSettled(
          subs.map(async (sub) => {
            try {
              await webpush.sendNotification(
                {
                  endpoint: sub.endpoint,
                  keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
                },
                payload,
                { TTL: 3600 }
              );
              sentCount += 1;
            } catch (pushErr) {
              const statusCode = (pushErr as { statusCode?: number })?.statusCode;
              if (statusCode === 404 || statusCode === 410) {
                prunedCount += 1;
                await PushSubscriptionModel.deleteOne({ _id: sub._id }).exec();
              }
            }
          })
        );
      })
    );

    res.json({ ok: true, checked: users.length, eligible: eligibleCount, sent: sentCount, pruned: prunedCount });
  } catch {
    res.status(500).json({ error: 'Reminder job failed.' });
  }
});

export default router;
