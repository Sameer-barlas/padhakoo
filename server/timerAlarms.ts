import crypto from 'node:crypto';
import * as webpush from 'web-push';
import type { TechniqueId } from '../shared/types';
import { getVapidConfig } from './config';
import { isDbConnected } from './db';
import { PushSubscriptionModel } from './models/PushSubscription';
import { ScheduledTimerModel } from './models/ScheduledTimer';

const SWEEP_INTERVAL_MS = 30 * 1000;
const MAX_LOOKAHEAD_MS = 60 * 1000;
const RETRY_DELAY_MS = 10 * 1000;
const MAX_ATTEMPTS = 3;
const STALE_CUTOFF_MS = 6 * 60 * 60 * 1000; // Drop alarms older than 6h

export const SERVER_FIRE_GRACE_MS = 2000;

let nextTimerTimeout: NodeJS.Timeout | null = null;
let sweepInterval: NodeJS.Timeout | null = null;
let processing = false;
let rerunRequested = false;

export interface TimerAlarmCopyInput {
  phase: 'focus' | 'break';
  technique: TechniqueId;
  topic?: string;
  plannedDurationSec: number;
  hasBreakAfter?: boolean;
  breakMinutes?: number;
  isLongBreak?: boolean;
}

export interface TimerAlarmCopy {
  title: string;
  body: string;
  ctaLabel: string;
  badgeLabel: string;
  mood: 'cheer' | 'focus';
}

export function hashSecretToken(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function buildTimerNotificationCopy(input: TimerAlarmCopyInput): TimerAlarmCopy {
  const cleanTopic = (input.topic || '').trim().slice(0, 80);
  const mins = Math.max(1, Math.round(input.plannedDurationSec / 60));

  if (input.phase === 'focus') {
    if (input.technique === 'flowtime') {
      return {
        title: 'Flowtime auto-stopped at 4 hours',
        body: cleanTopic
          ? `Padhakoo saved your 4-hour flow on "${cleanTopic}". Step back for a proper rest!`
          : 'Padhakoo saved your 4-hour focus session. Time for a well-earned rest!',
        ctaLabel: 'View session',
        badgeLabel: 'FLOW COMPLETE',
        mood: 'cheer',
      };
    }

    const topicPart = cleanTopic ? ` on "${cleanTopic}"` : '';
    const breakPart =
      input.hasBreakAfter && (input.breakMinutes ?? 0) > 0
        ? ` Take a ${input.breakMinutes}-min break!`
        : ' Tap to log your win or start another round.';

    return {
      title: `Focus complete! (${mins} min done)`,
      body: `Great job${topicPart} — your session is saved.${breakPart}`,
      ctaLabel: input.hasBreakAfter ? 'Start break' : 'Open timer',
      badgeLabel: 'TIMER COMPLETE',
      mood: 'cheer',
    };
  }

  const breakKind = input.isLongBreak ? 'Long break' : 'Break';
  return {
    title: `${breakKind} finished! Ready to continue?`,
    body: cleanTopic
      ? `Your ${mins}-min break is up. Head back to "${cleanTopic}" whenever you're ready.`
      : `Your ${mins}-min break is up. Tap to jump back into your next focus block!`,
    ctaLabel: 'Start focus',
    badgeLabel: 'BREAK OVER',
    mood: 'focus',
  };
}

export function buildTimerPushPayload(params: {
  timerKey: string;
  phase: 'focus' | 'break';
  technique: TechniqueId;
  topic?: string;
  plannedDurationSec: number;
  hasBreakAfter?: boolean;
  breakMinutes?: number;
  isLongBreak?: boolean;
  endsAt: number;
}): string {
  const copy = buildTimerNotificationCopy(params);
  return JSON.stringify({
    kind: 'timer',
    timerKey: params.timerKey,
    phase: params.phase,
    endsAt: params.endsAt,
    tag: `padhakoo-timer-${params.timerKey}`,
    title: copy.title,
    body: copy.body,
    mood: copy.mood,
    badgeLabel: copy.badgeLabel,
    ctaLabel: copy.ctaLabel,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    url: '/timer',
    slot: `timer-${params.phase}`,
  });
}

export interface ProcessTimerAlarmsResult {
  ok: boolean;
  due: number;
  sent: number;
  pruned: number;
  failed: number;
  skippedReason?: string;
}

export async function processDueTimerAlarms(now = Date.now()): Promise<ProcessTimerAlarmsResult> {
  if (!isDbConnected()) {
    return { ok: false, due: 0, sent: 0, pruned: 0, failed: 0, skippedReason: 'db_disconnected' };
  }

  const vapid = getVapidConfig();
  if (!vapid) {
    return { ok: false, due: 0, sent: 0, pruned: 0, failed: 0, skippedReason: 'vapid_missing' };
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  // Recover stuck 'processing' docs older than 60s
  await ScheduledTimerModel.updateMany(
    {
      status: 'processing',
      updatedAt: { $lt: new Date(now - 60_000) },
      attempts: { $lt: MAX_ATTEMPTS },
    },
    { $set: { status: 'pending' } }
  ).exec();

  // Cancel any stale overdue alarms (> 6h old) so nobody gets a surprise old alert
  await ScheduledTimerModel.updateMany(
    { status: 'pending', fireAt: { $lt: now - STALE_CUTOFF_MS } },
    { $set: { status: 'cancelled' } }
  ).exec();

  let due = 0;
  let sent = 0;
  let pruned = 0;
  let failed = 0;

  while (true) {
    const alarm = await ScheduledTimerModel.findOneAndUpdate(
      { status: 'pending', fireAt: { $lte: now } },
      { $set: { status: 'processing' }, $inc: { attempts: 1 } },
      { sort: { fireAt: 1 }, new: true }
    ).exec();

    if (!alarm) break;
    due += 1;

    try {
      const targets = new Map<string, { endpoint: string; keys: { p256dh: string; auth: string }; subId?: unknown }>();

      if (alarm.userId) {
        const subs = await PushSubscriptionModel.find({ userId: alarm.userId }).lean().exec();
        for (const sub of subs) {
          targets.set(sub.endpoint, {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
            subId: sub._id,
          });
        }
      }

      if (alarm.endpoint && alarm.keys?.p256dh && alarm.keys?.auth && !targets.has(alarm.endpoint)) {
        targets.set(alarm.endpoint, {
          endpoint: alarm.endpoint,
          keys: { p256dh: alarm.keys.p256dh, auth: alarm.keys.auth },
        });
      }

      if (targets.size === 0) {
        alarm.status = 'cancelled';
        await alarm.save();
        continue;
      }

      const payload = buildTimerPushPayload({
        timerKey: alarm.timerKey,
        phase: alarm.phase,
        technique: alarm.technique,
        topic: alarm.topic,
        plannedDurationSec: alarm.plannedDurationSec,
        hasBreakAfter: alarm.hasBreakAfter,
        breakMinutes: alarm.breakMinutes,
        isLongBreak: alarm.isLongBreak,
        endsAt: alarm.endsAt,
      });

      let deliveredForAlarm = 0;
      let transientError = false;

      await Promise.allSettled(
        Array.from(targets.values()).map(async (target) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: target.endpoint,
                keys: target.keys,
              },
              payload,
              { TTL: 1800, urgency: 'high' }
            );
            sent += 1;
            deliveredForAlarm += 1;
          } catch (pushErr) {
            const statusCode = (pushErr as { statusCode?: number })?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              pruned += 1;
              if (target.subId) {
                await PushSubscriptionModel.deleteOne({ _id: target.subId }).exec();
              } else {
                await PushSubscriptionModel.deleteOne({ endpoint: target.endpoint }).exec();
              }
            } else {
              transientError = true;
              failed += 1;
            }
          }
        })
      );

      if (deliveredForAlarm > 0) {
        alarm.status = 'sent';
        alarm.sentAt = new Date();
        await alarm.save();
      } else if (transientError && alarm.attempts < MAX_ATTEMPTS) {
        alarm.status = 'pending';
        alarm.fireAt = Date.now() + RETRY_DELAY_MS;
        await alarm.save();
      } else {
        alarm.status = 'cancelled';
        await alarm.save();
      }
    } catch {
      failed += 1;
      if (alarm.attempts < MAX_ATTEMPTS) {
        alarm.status = 'pending';
        alarm.fireAt = Date.now() + RETRY_DELAY_MS;
      } else {
        alarm.status = 'cancelled';
      }
      await alarm.save().catch(() => undefined);
    }
  }

  return { ok: true, due, sent, pruned, failed };
}

async function scheduleNextWakeup(): Promise<void> {
  if (nextTimerTimeout) {
    clearTimeout(nextTimerTimeout);
    nextTimerTimeout = null;
  }
  if (!isDbConnected() || !getVapidConfig()) return;

  try {
    const earliest = await ScheduledTimerModel.findOne({ status: 'pending' })
      .sort({ fireAt: 1 })
      .select({ fireAt: 1 })
      .lean()
      .exec();

    if (!earliest) return;

    const delayMs = Math.min(Math.max(0, earliest.fireAt - Date.now()), MAX_LOOKAHEAD_MS);
    nextTimerTimeout = setTimeout(() => {
      void runTimerAlarmTick();
    }, delayMs);

    if (typeof nextTimerTimeout.unref === 'function') {
      nextTimerTimeout.unref();
    }
  } catch {
    // Safety sweep will retry shortly
  }
}

async function runTimerAlarmTick(): Promise<void> {
  if (processing) {
    rerunRequested = true;
    return;
  }
  processing = true;
  try {
    const res = await processDueTimerAlarms();
    if (res.sent > 0 || res.pruned > 0) {
      console.log(
        `[Padhakoo] Timer alarms: due=${res.due} sent=${res.sent} pruned=${res.pruned} failed=${res.failed}`
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[Padhakoo] Timer alarm scheduler error: ${message}`);
  } finally {
    processing = false;
    if (rerunRequested) {
      rerunRequested = false;
      void runTimerAlarmTick();
      return;
    }
    await scheduleNextWakeup();
  }
}

/**
 * Re-checks the earliest pending timer alarm immediately after a schedule/cancel.
 */
export function nudgeTimerAlarmScheduler(): void {
  if (!isDbConnected() || !getVapidConfig()) return;
  void scheduleNextWakeup();
}

export function isTimerAlarmSchedulerActive(): boolean {
  return sweepInterval !== null;
}

/**
 * Starts a precision timeout-driven timer alarm scheduler with a 30s safety sweep.
 */
export function startTimerAlarmScheduler(): void {
  if (sweepInterval) return;

  void runTimerAlarmTick();

  sweepInterval = setInterval(() => {
    void runTimerAlarmTick();
  }, SWEEP_INTERVAL_MS);

  if (typeof sweepInterval.unref === 'function') {
    sweepInterval.unref();
  }
}
