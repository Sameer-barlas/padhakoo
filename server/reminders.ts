import * as webpush from 'web-push';
import {
  DEFAULT_REMINDER_SLOTS,
  MASCOT_MOOD_IMAGES,
  MIN_SIMPLE_DAILY_GOAL_MINUTES,
  getPadhakooReminderCopy,
} from '../shared/constants';
import { calculateStreakFromTotals } from '../shared/streak';
import type { Settings } from '../shared/types';
import { getVapidConfig } from './config';
import { isDbConnected } from './db';
import { PushSubscriptionModel } from './models/PushSubscription';
import { ReminderLogModel } from './models/ReminderLog';
import { SessionModel } from './models/Session';
import { UserModel } from './models/User';

export interface ReminderRunResult {
  ok: boolean;
  checked: number;
  eligible: number;
  sent: number;
  pruned: number;
  skippedReason?: string;
}

const SCHEDULER_INTERVAL_MS = 5 * 60 * 1000; // Every 5 minutes
let schedulerTimer: NodeJS.Timeout | null = null;
let schedulerRunning = false;

export function isReminderSchedulerActive(): boolean {
  return schedulerTimer !== null;
}

function getLocalClock(
  timezone: string,
  now = new Date()
): { localDate: string; minutesOfDay: number } {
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

export function buildPushNotificationPayload(params: {
  title: string;
  body: string;
  mood: 'logo' | 'cheer' | 'alert' | 'focus';
  badgeLabel: string;
  ctaLabel: string;
  slot: string;
  url?: string;
  bird?: string;
  animation?: string;
  fireTier?: string;
  comicEffect?: string;
  image?: string;
}): string {
  return JSON.stringify({
    title: params.title,
    body: params.body,
    mood: params.mood,
    badgeLabel: params.badgeLabel,
    ctaLabel: params.ctaLabel,
    bird: params.bird,
    animation: params.animation,
    fireTier: params.fireTier,
    comicEffect: params.comicEffect,
    image: params.image || MASCOT_MOOD_IMAGES[params.mood] || MASCOT_MOOD_IMAGES.alert,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    url: params.url || '/timer',
    slot: params.slot,
  });
}

/**
 * Checks all users with reminders enabled and delivers any due Padhakoo check-in
 * slot (default: 00:00, 06:00, 09:00, 11:00 in each user's local timezone).
 * Safe to invoke from BOTH external cron and the in-process scheduler because
 * ReminderLog has a unique index on { userId, localDate, slot }.
 */
export async function runRemindersJob(now = new Date()): Promise<ReminderRunResult> {
  if (!isDbConnected()) {
    return {
      ok: false,
      checked: 0,
      eligible: 0,
      sent: 0,
      pruned: 0,
      skippedReason: 'db_disconnected',
    };
  }

  const vapid = getVapidConfig();
  if (!vapid) {
    return {
      ok: false,
      checked: 0,
      eligible: 0,
      sent: 0,
      pruned: 0,
      skippedReason: 'vapid_missing',
    };
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const users = await UserModel.find({ 'settings.reminderEnabled': true })
    .select({ _id: 1, name: 1, timezone: 1, settings: 1 })
    .lean()
    .exec();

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

      // Match any slot whose time passed within the last 120 minutes (generous window
      // so cold starts on free hosting never miss a reminder slot).
      const dueSlot = slots.find((slot) => {
        const targetMinutes = parseSlotToMinutes(slot);
        if (targetMinutes === null) return false;
        const diff = minutesOfDay - targetMinutes;
        return diff >= 0 && diff < 120;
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
      // Skip only once today's simple 25-min minimum goal is complete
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
      const copy = getPadhakooReminderCopy(dueSlot, user.name, {
        dateKey: localDate,
        isAtRisk,
        streak: streakInfo.streak,
        remainingMinutes: Math.max(1, MIN_SIMPLE_DAILY_GOAL_MINUTES - todayMins),
      });

      const payload = buildPushNotificationPayload({
        title: copy.title,
        body: copy.body,
        mood: copy.mood,
        badgeLabel: copy.badgeLabel,
        ctaLabel: copy.ctaLabel,
        bird: copy.bird,
        animation: copy.animation,
        fireTier: copy.fireTier,
        comicEffect: copy.comicEffect,
        image: copy.pushImage,
        slot: dueSlot,
        url: '/timer',
      });

      let deliveredForUser = 0;
      let transientErrorForUser = false;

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
            deliveredForUser += 1;
          } catch (pushErr) {
            const statusCode = (pushErr as { statusCode?: number })?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              prunedCount += 1;
              await PushSubscriptionModel.deleteOne({ _id: sub._id }).exec();
            } else {
              transientErrorForUser = true;
            }
          }
        })
      );

      // If zero deliveries succeeded due to a transient push-service error,
      // remove the dedupe log so the next tick can retry delivery cleanly.
      if (deliveredForUser === 0 && transientErrorForUser) {
        await ReminderLogModel.deleteOne({ userId, localDate, slot: dueSlot }).exec();
      }
    })
  );

  return {
    ok: true,
    checked: users.length,
    eligible: eligibleCount,
    sent: sentCount,
    pruned: prunedCount,
  };
}

/**
 * Starts a lightweight in-process reminder checker so notifications fire
 * automatically even when no external cron service is configured yet.
 */
export function startReminderScheduler(): void {
  if (schedulerTimer) return;

  const tick = async () => {
    if (schedulerRunning) return;
    schedulerRunning = true;
    try {
      const result = await runRemindersJob();
      if (result.sent > 0 || result.pruned > 0) {
        console.log(
          `[Padhakoo] Reminder tick: checked=${result.checked} eligible=${result.eligible} sent=${result.sent} pruned=${result.pruned}`
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[Padhakoo] Reminder scheduler error: ${message}`);
    } finally {
      schedulerRunning = false;
    }
  };

  // Run shortly after DB connects so missed slots fire quickly on wake
  setTimeout(() => {
    void tick();
  }, 15_000);

  schedulerTimer = setInterval(() => {
    void tick();
  }, SCHEDULER_INTERVAL_MS);

  // Do not keep Node process alive solely for the timer
  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
}
