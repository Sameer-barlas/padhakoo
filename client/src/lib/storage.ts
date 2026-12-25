import {
  APP_STORAGE_KEY,
  DEFAULT_REMINDER_SLOTS,
  LEGACY_STORAGE_KEY,
  TIMER_STORAGE_KEY,
  VALID_REMINDER_TIMES,
  createDefaultSettings,
  getDefaultTimezone,
  isValidLocalDate,
} from '@shared/constants';
import type {
  BackupFileV1,
  CustomGoal,
  LocalAppData,
  Plan,
  PlanLevel,
  ReviewItem,
  StudySession,
  TechniqueId,
  TimerState,
} from '@shared/types';
import { z } from 'zod';
import { createInitialTimerState } from './timerEngine';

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

const planLevelSchema = z.enum(['zero', 'beginner', 'regular', 'hero']);

const localDateSchema = z.string().refine(isValidLocalDate, 'Invalid local date');

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(30),
  timezone: z.string().min(1).max(100),
  updatedAt: z.number().finite(),
});

export const settingsSchema = z.object({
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

export const planSchema = z.object({
  level: planLevelSchema,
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

export const customGoalSchema = z.object({
  id: z.string().min(8).max(80),
  title: z.string().trim().min(1).max(120),
  targetMinutesPerDay: z.number().int().min(15).max(480),
  durationDays: z.number().int().min(1).max(365),
  startDate: localDateSchema,
  updatedAt: z.number().finite(),
  deleted: z.boolean(),
});

export const sessionSchema = z.object({
  id: z.string().min(8).max(80),
  startedAt: z.number().finite(),
  endedAt: z.number().finite(),
  localDate: localDateSchema,
  focusSeconds: z.number().int().min(1).max(14400),
  technique: techniqueSchema,
  topic: z.string().max(80),
});

export const reviewSchema = z.object({
  id: z.string().min(8).max(80),
  topic: z.string().trim().min(1).max(120),
  stage: z.number().int().min(0).max(4),
  dueDate: localDateSchema,
  completed: z.boolean(),
  updatedAt: z.number().finite(),
  deleted: z.boolean(),
});

export const backupFileSchema = z.object({
  app: z.enum(['Padhakoo', 'StudySprout']),
  version: z.literal(1),
  exportedAt: z.string(),
  data: z.object({
    profile: profileSchema.nullable(),
    settings: settingsSchema,
    plan: planSchema.nullable(),
    customGoals: z.array(customGoalSchema).max(100).optional().default([]),
    sessions: z.array(sessionSchema).max(50000),
    reviews: z.array(reviewSchema).max(10000),
  }),
});

export function createEmptyAppData(now = Date.now()): LocalAppData {
  return {
    version: 1,
    profile: null,
    settings: createDefaultSettings(now),
    plan: null,
    customGoals: [],
    sessions: [],
    reviews: [],
    lastCelebratedDate: null,
    lastBonusCelebratedDate: null,
    lastMinGoalCelebratedDate: null,
    lastStreakCelebratedDate: null,
    lastStreakRiskAlertDate: null,
    hasSyncedOnce: false,
    lastSyncedAt: null,
    accountUsername: null,
  };
}

export function loadLocalAppData(): LocalAppData {
  try {
    const raw =
      window.localStorage.getItem(APP_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createEmptyAppData();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return createEmptyAppData();
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== 1) return createEmptyAppData();

    const profileRes = profileSchema.safeParse(obj.profile);
    const settingsRes = settingsSchema.safeParse(obj.settings);
    const planRes = planSchema.safeParse(obj.plan);
    const customGoalsRes = z.array(customGoalSchema).safeParse(obj.customGoals ?? []);
    const sessionsRes = z.array(sessionSchema).safeParse(obj.sessions ?? []);
    const reviewsRes = z.array(reviewSchema).safeParse(obj.reviews ?? []);

    return {
      version: 1,
      profile: profileRes.success
        ? { ...profileRes.data, timezone: profileRes.data.timezone || getDefaultTimezone() }
        : null,
      settings: settingsRes.success ? settingsRes.data : createDefaultSettings(),
      plan: planRes.success ? (planRes.data as Plan) : null,
      customGoals: customGoalsRes.success ? (customGoalsRes.data as CustomGoal[]) : [],
      sessions: sessionsRes.success ? (sessionsRes.data as StudySession[]) : [],
      reviews: reviewsRes.success ? (reviewsRes.data as ReviewItem[]) : [],
      lastCelebratedDate: typeof obj.lastCelebratedDate === 'string' ? obj.lastCelebratedDate : null,
      lastBonusCelebratedDate: typeof obj.lastBonusCelebratedDate === 'string' ? obj.lastBonusCelebratedDate : null,
      lastMinGoalCelebratedDate: typeof obj.lastMinGoalCelebratedDate === 'string' ? obj.lastMinGoalCelebratedDate : null,
      lastStreakCelebratedDate: typeof obj.lastStreakCelebratedDate === 'string' ? obj.lastStreakCelebratedDate : null,
      lastStreakRiskAlertDate: typeof obj.lastStreakRiskAlertDate === 'string' ? obj.lastStreakRiskAlertDate : null,
      hasSyncedOnce: obj.hasSyncedOnce === true,
      lastSyncedAt: typeof obj.lastSyncedAt === 'number' ? obj.lastSyncedAt : null,
      accountUsername: typeof obj.accountUsername === 'string' ? obj.accountUsername : null,
    };
  } catch {
    return createEmptyAppData();
  }
}

export function saveLocalAppData(data: LocalAppData): void {
  try {
    window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalAppData(): void {
  try {
    window.localStorage.removeItem(APP_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    window.localStorage.removeItem(TIMER_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function upsertSessionById(
  sessions: StudySession[],
  incoming: StudySession
): StudySession[] {
  const idx = sessions.findIndex((s) => s.id === incoming.id);
  if (idx !== -1) {
    const next = sessions.slice();
    next[idx] = incoming;
    return next;
  }
  return [...sessions, incoming];
}

export function loadTimerState(): TimerState {
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return createInitialTimerState();
    const parsed = JSON.parse(raw) as Partial<TimerState>;
    if (!parsed || typeof parsed !== 'object') return createInitialTimerState();
    const validTechniques: TechniqueId[] = [
      'easy', 'pomodoro', '52-17', 'deep', 'flowtime', 'recall', 'feynman', 'custom',
    ];
    const technique: TechniqueId = validTechniques.includes(parsed.technique as TechniqueId)
      ? (parsed.technique as TechniqueId)
      : 'pomodoro';
    const base = createInitialTimerState(technique);
    return {
      ...base,
      ...parsed,
      technique,
      topic: typeof parsed.topic === 'string' ? parsed.topic.slice(0, 80) : '',
      accumulatedFocusMs: typeof parsed.accumulatedFocusMs === 'number' ? parsed.accumulatedFocusMs : 0,
      accumulatedBreakMs: typeof parsed.accumulatedBreakMs === 'number' ? parsed.accumulatedBreakMs : 0,
      plannedDurationSec: typeof parsed.plannedDurationSec === 'number' ? parsed.plannedDurationSec : base.plannedDurationSec,
      currentRound: typeof parsed.currentRound === 'number' ? parsed.currentRound : 1,
      totalRounds: typeof parsed.totalRounds === 'number' ? parsed.totalRounds : 1,
      isLongBreak: parsed.isLongBreak === true,
      completedNotice: parsed.completedNotice ?? null,
    };
  } catch {
    return createInitialTimerState();
  }
}

export function saveTimerState(state: TimerState): void {
  try {
    window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function buildBackupPayload(data: LocalAppData): BackupFileV1 {
  return {
    app: 'Padhakoo',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      profile: data.profile,
      settings: data.settings,
      plan: data.plan,
      customGoals: data.customGoals,
      sessions: data.sessions,
      reviews: data.reviews,
    },
  };
}

export function parseBackupFile(rawText: string): { ok: true; data: BackupFileV1['data'] } | { ok: false; error: string } {
  try {
    const json = JSON.parse(rawText) as unknown;
    const result = backupFileSchema.safeParse(json);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return {
        ok: false,
        error: `Invalid backup file: ${firstIssue?.path.join('.') || 'format'} (${firstIssue?.message || 'unexpected data'}).`,
      };
    }
    return { ok: true, data: result.data.data as BackupFileV1['data'] };
  } catch {
    return { ok: false, error: 'Could not read JSON file. Please pick a valid Padhakoo backup.' };
  }
}

export type { PlanLevel };
