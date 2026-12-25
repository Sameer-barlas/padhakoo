export type TechniqueId =
  | 'easy'
  | 'pomodoro'
  | '52-17'
  | 'deep'
  | 'flowtime'
  | 'recall'
  | 'feynman'
  | 'custom';

export type PlanLevel = 'zero' | 'beginner' | 'regular' | 'hero';

export interface Profile {
  name: string;
  timezone: string;
  updatedAt: number;
}

export interface CustomDurationSettings {
  focusMinutes: number;
  breakMinutes: number;
  rounds: number;
}

export interface Settings {
  custom: CustomDurationSettings;
  soundEnabled: boolean;
  reminderEnabled: boolean;
  reminderTime: string; // legacy single time kept for backwards compat
  reminderTimes: string[]; // default ['00:00', '06:00', '09:00', '11:00']
  widgetEnabled?: boolean; // floating Padhakoo bird mini-widget inside app
  updatedAt: number;
}

export interface Plan {
  level: PlanLevel;
  goalText: string;
  startDate: string; // "YYYY-MM-DD"
  durationDays: number; // custom 1..365 days (default 30)
  weeklyTargets: [number, number, number, number];
  updatedAt: number;
}

export interface CustomGoal {
  id: string;
  title: string;
  targetMinutesPerDay: number; // 15..480
  durationDays: number; // 1..365
  startDate: string; // "YYYY-MM-DD"
  updatedAt: number;
  deleted: boolean;
}

export interface StudySession {
  id: string;
  startedAt: number;
  endedAt: number;
  localDate: string; // "YYYY-MM-DD"
  focusSeconds: number;
  technique: TechniqueId;
  topic: string;
}

export interface ReviewItem {
  id: string;
  topic: string;
  stage: number; // 0..4 => intervals 1, 3, 7, 14, 30 days
  dueDate: string; // "YYYY-MM-DD"
  completed: boolean;
  updatedAt: number;
  deleted: boolean;
}

export interface LocalAppData {
  version: 1;
  profile: Profile | null;
  settings: Settings;
  plan: Plan | null;
  customGoals: CustomGoal[];
  sessions: StudySession[];
  reviews: ReviewItem[];
  lastCelebratedDate: string | null;
  lastBonusCelebratedDate: string | null;
  lastMinGoalCelebratedDate: string | null;
  lastStreakCelebratedDate: string | null;
  lastStreakRiskAlertDate: string | null;
  hasSyncedOnce: boolean;
  lastSyncedAt: number | null;
  accountUsername: string | null;
}

export type TimerPhase =
  | 'idle'
  | 'focus'
  | 'break'
  | 'paused-focus'
  | 'paused-break';

export interface TimerCompletionNotice {
  type: 'focus' | 'break';
  focusSeconds?: number;
  suggestedBreakMinutes?: number;
  technique: TechniqueId;
  topic: string;
  autoStopped?: boolean;
}

export interface TimerState {
  phase: TimerPhase;
  technique: TechniqueId;
  topic: string;
  sessionId: string | null;
  startedAt: number | null;
  localDate: string | null;
  segmentStartedAt: number | null;
  accumulatedFocusMs: number;
  accumulatedBreakMs: number;
  endsAt: number | null;
  plannedDurationSec: number;
  currentRound: number;
  totalRounds: number;
  isLongBreak: boolean;
  completedNotice: TimerCompletionNotice | null;
}

export interface SyncPayload {
  isFirstSync: boolean;
  profile: Profile | null;
  settings: Settings;
  plan: Plan | null;
  customGoals: CustomGoal[];
  sessions: StudySession[];
  reviews: ReviewItem[];
}

export interface SyncResponse {
  profile: { name: string; timezone: string; updatedAt: number };
  settings: Settings;
  plan: Plan | null;
  customGoals: CustomGoal[];
  sessions: StudySession[];
  reviews: ReviewItem[];
  serverTime: number;
}

export interface HealthResponse {
  ok: boolean;
  dbConfigured: boolean;
  dbConnected: boolean;
  authConfigured: boolean;
  pushConfigured: boolean;
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  timezone: string;
}

export interface BackupFileV1 {
  app: 'Padhakoo' | 'StudySprout';
  version: 1;
  exportedAt: string;
  data: {
    profile: Profile | null;
    settings: Settings;
    plan: Plan | null;
    customGoals?: CustomGoal[];
    sessions: StudySession[];
    reviews: ReviewItem[];
  };
}
