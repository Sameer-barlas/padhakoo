import { Router } from 'express';
import { z } from 'zod';
import {
  DEFAULT_REMINDER_SLOTS,
  VALID_REMINDER_TIMES,
  createDefaultSettings,
  isValidLocalDate,
} from '../../shared/constants';
import { mergeCustomGoalsByUpdatedAt, pickWinner } from '../../shared/merge';
import type { CustomGoal, Plan, ReviewItem, Settings, StudySession } from '../../shared/types';
import { csrfCheck, requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { ReviewModel } from '../models/Review';
import { SessionModel } from '../models/Session';

const router = Router();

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

const localDateSchema = z.string().refine(isValidLocalDate, 'Invalid date');

const profileSchema = z.object({
  name: z.string().trim().min(1).max(30),
  timezone: z.string().trim().min(1).max(100),
  updatedAt: z.number().finite(),
});

const settingsSchema = z.object({
  custom: z.object({
    focusMinutes: z.number().int().min(1).max(180),
    breakMinutes: z.number().int().min(0).max(60),
    rounds: z.number().int().min(1).max(12),
  }),
  soundEnabled: z.boolean(),
  reminderEnabled: z.boolean(),
  reminderTime: z
    .string()
    .refine((v) => VALID_REMINDER_TIMES.includes(v), 'Invalid reminder time')
    .optional()
    .default('09:00'),
  reminderTimes: z
    .array(z.string().refine((v) => VALID_REMINDER_TIMES.includes(v), 'Invalid reminder time'))
    .max(8)
    .optional()
    .default([...DEFAULT_REMINDER_SLOTS]),
  widgetEnabled: z.boolean().optional().default(true),
  updatedAt: z.number().finite(),
});

const planSchema = z.object({
  level: z.enum(['zero', 'beginner', 'regular', 'hero']),
  goalText: z.string().max(300),
  startDate: localDateSchema,
  durationDays: z.number().int().min(1).max(365).optional().default(30),
  weeklyTargets: z.tuple([
    z.number().int().min(15).max(480),
    z.number().int().min(15).max(480),
    z.number().int().min(15).max(480),
    z.number().int().min(15).max(480),
  ]),
  updatedAt: z.number().finite(),
});

const customGoalSchema = z.object({
  id: z.string().min(8).max(80),
  title: z.string().trim().min(1).max(120),
  targetMinutesPerDay: z.number().int().min(15).max(480),
  durationDays: z.number().int().min(1).max(365),
  startDate: localDateSchema,
  updatedAt: z.number().finite(),
  deleted: z.boolean(),
});

const sessionSchema = z.object({
  id: z.string().min(8).max(80),
  startedAt: z.number().finite(),
  endedAt: z.number().finite(),
  localDate: localDateSchema,
  focusSeconds: z.number().int().min(1).max(14400),
  technique: techniqueSchema,
  topic: z.string().max(80),
});

const reviewSchema = z.object({
  id: z.string().min(8).max(80),
  topic: z.string().trim().min(1).max(120),
  stage: z.number().int().min(0).max(4),
  dueDate: localDateSchema,
  completed: z.boolean(),
  updatedAt: z.number().finite(),
  deleted: z.boolean(),
});

const syncPayloadSchema = z.object({
  isFirstSync: z.boolean().default(false),
  profile: profileSchema.nullable().default(null),
  settings: settingsSchema,
  plan: planSchema.nullable().default(null),
  customGoals: z.array(customGoalSchema).max(100).default([]),
  sessions: z.array(sessionSchema).max(5000).default([]),
  reviews: z.array(reviewSchema).max(2000).default([]),
});

router.post('/', csrfCheck, requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = syncPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid sync payload.' });
    return;
  }

  const user = req.authUser!;
  const userId = String(user._id);
  const payload = parsed.data;

  try {
    // 1. Sessions: union by client UUID
    if (payload.sessions.length > 0) {
      const sessionOps = payload.sessions.map((s) => ({
        updateOne: {
          filter: { _id: s.id },
          update: {
            $setOnInsert: {
              _id: s.id,
              userId,
              startedAt: s.startedAt,
              endedAt: Math.max(s.startedAt, s.endedAt),
              localDate: s.localDate,
              focusSeconds: s.focusSeconds,
              technique: s.technique,
              topic: s.topic,
            },
          },
          upsert: true,
        },
      }));
      await SessionModel.bulkWrite(sessionOps, { ordered: false }).catch((err: unknown) => {
        const writeErrors = (err as { writeErrors?: Array<{ code?: number }> })?.writeErrors;
        if (writeErrors && writeErrors.every((e) => e.code === 11000)) return;
        throw err;
      });
    }

    // 2. Reviews: newest updatedAt wins
    if (payload.reviews.length > 0) {
      const existingDocs = await ReviewModel.find({
        _id: { $in: payload.reviews.map((r) => r.id) },
      })
        .lean()
        .exec();

      const existingMap = new Map(existingDocs.map((doc) => [String(doc._id), doc]));
      const reviewOps = [];

      for (const r of payload.reviews) {
        const existing = existingMap.get(r.id);
        if (existing && existing.userId !== userId) continue;
        if (!existing || r.updatedAt > existing.updatedAt) {
          reviewOps.push({
            updateOne: {
              filter: { _id: r.id, userId },
              update: {
                $set: {
                  userId,
                  topic: r.topic,
                  stage: r.stage,
                  dueDate: r.dueDate,
                  completed: r.completed,
                  deleted: r.deleted,
                  updatedAt: r.updatedAt,
                },
              },
              upsert: true,
            },
          });
        }
      }

      if (reviewOps.length > 0) {
        await ReviewModel.bulkWrite(reviewOps, { ordered: false });
      }
    }

    // 3. Profile, settings, plan, and custom goals
    const serverProfile = {
      name: user.name,
      timezone: user.timezone,
      updatedAt: user.profileUpdatedAt || 0,
    };
    const winningProfile =
      pickWinner(serverProfile, payload.profile, payload.isFirstSync, user.profileUpdatedAt || 0) ||
      serverProfile;

    const serverSettings: Settings | null = user.settings
      ? {
          ...createDefaultSettings(),
          ...(user.settings as Settings),
          updatedAt: user.settingsUpdatedAt || (user.settings as Settings).updatedAt || 0,
        }
      : null;
    const winningSettings =
      pickWinner(serverSettings, payload.settings, payload.isFirstSync, user.settingsUpdatedAt || 0) ||
      createDefaultSettings();

    const serverPlan: Plan | null = user.plan
      ? {
          ...(user.plan as Plan),
          durationDays: (user.plan as Plan).durationDays || 30,
          updatedAt: user.planUpdatedAt || (user.plan as Plan).updatedAt || 0,
        }
      : null;
    const winningPlan = pickWinner(
      serverPlan,
      payload.plan,
      payload.isFirstSync,
      user.planUpdatedAt || 0
    );

    const serverGoals: CustomGoal[] = Array.isArray(user.customGoals)
      ? (user.customGoals as CustomGoal[])
      : [];
    const mergedGoals = mergeCustomGoalsByUpdatedAt(serverGoals, payload.customGoals);

    user.name = winningProfile.name;
    user.timezone = winningProfile.timezone;
    user.profileUpdatedAt = winningProfile.updatedAt;
    user.settings = winningSettings;
    user.settingsUpdatedAt = winningSettings.updatedAt;
    user.plan = winningPlan;
    user.planUpdatedAt = winningPlan ? winningPlan.updatedAt : 0;
    user.customGoals = mergedGoals;
    await user.save();

    const [mergedSessionDocs, mergedReviewDocs] = await Promise.all([
      SessionModel.find({ userId }).sort({ startedAt: 1 }).lean().exec(),
      ReviewModel.find({ userId }).sort({ dueDate: 1 }).lean().exec(),
    ]);

    const sessions: StudySession[] = mergedSessionDocs.map((s) => ({
      id: String(s._id),
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      localDate: s.localDate,
      focusSeconds: s.focusSeconds,
      technique: s.technique,
      topic: s.topic || '',
    }));

    const reviews: ReviewItem[] = mergedReviewDocs.map((r) => ({
      id: String(r._id),
      topic: r.topic,
      stage: r.stage,
      dueDate: r.dueDate,
      completed: r.completed,
      updatedAt: r.updatedAt,
      deleted: r.deleted,
    }));

    res.json({
      profile: winningProfile,
      settings: winningSettings,
      plan: winningPlan,
      customGoals: mergedGoals,
      sessions,
      reviews,
      serverTime: Date.now(),
    });
  } catch {
    res.status(500).json({ error: 'Sync failed on the server. Your local data is safe.' });
  }
});

export default router;
