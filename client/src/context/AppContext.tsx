import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  APP_STORAGE_KEY,
  DEFAULT_REMINDER_SLOTS,
  MASCOT_MOOD_IMAGES,
  PLAN_LEVEL_TARGETS,
  TIMER_STORAGE_KEY,
  createDefaultSettings,
  formatReminderSlotLabel,
  getDefaultTimezone,
  getPadhakooReminderCopy,
  type MascotMood,
} from '@shared/constants';
import {
  pickCelebrationNotification,
  pickNotificationForSlot,
  type BirdAnimationStyle,
  type BirdCutoutId,
  type ComicEffect,
  type FireTier,
} from '@shared/notifications';
import type {
  AuthUser,
  CustomDurationSettings,
  CustomGoal,
  HealthResponse,
  LocalAppData,
  Plan,
  PlanLevel,
  ReviewItem,
  Settings,
  StudySession,
  SyncResponse,
  TechniqueId,
  TimerState,
} from '@shared/types';
import { apiRequest } from '@/lib/api';
import {
  applyAppUpdate,
  canAutoReloadForBuild,
  checkForAppUpdate,
  type AppBuildInfo,
} from '@/lib/appUpdate';
import { launchGentleConfetti } from '@/lib/confetti';
import { formatSecondsAsDuration, getLocalDateKey } from '@/lib/dates';
import {
  cancelBackgroundTimerAlarm,
  closeRunningTimerNotification,
  getNotificationPermissionState,
  notifyTimerCompletedToSw,
  requestPersistentStorage,
  scheduleBackgroundTimerAlarm,
  showLocalTimerNotification,
  showRunningTimerNotification,
  syncPushSubscriptionWithServer,
  type LocalNotificationOptions,
  type NotificationPermissionState,
} from '@/lib/pwa';
import {
  getActiveReminderSlot,
  hasLocalSlotBeenSent,
  markLocalSlotSent,
} from '@/lib/reminders';
import { playGentleChime, unlockAudio } from '@/lib/sound';
import {
  advanceReviewItem,
  computeStats,
  createReviewItem,
  type StudyStatsSummary,
} from '@/lib/stats';
import {
  clearLocalAppData,
  createEmptyAppData,
  loadLocalAppData,
  loadTimerState,
  saveLocalAppData,
  saveTimerState,
  upsertSessionById,
} from '@/lib/storage';
import {
  computeTimerDisplay,
  createInitialTimerState,
  getBreakDurationSeconds,
  getFocusDurationSeconds,
  getTimerAlarmKey,
  getTotalRounds,
  pauseTimer,
  reconcileTimer,
  resumeTimer,
  skipBreak,
  startFocusBlock,
  stopTimerEarly,
} from '@/lib/timerEngine';
import { createUuid } from '@/lib/uuid';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'failed';
export type BackgroundAlarmState = 'off' | 'scheduling' | 'server' | 'local';
export type NotifPromptContext = 'welcome' | 'timer' | null;

export interface PadhakooAlertState {
  title: string;
  body: string;
  mood: MascotMood;
  badgeLabel: string;
  ctaLabel: string;
  slot?: string;
  bird?: BirdCutoutId;
  animation?: BirdAnimationStyle;
  fireTier?: FireTier;
  comicEffect?: ComicEffect;
}

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

interface AppContextValue {
  data: LocalAppData;
  today: string;
  stats: StudyStatsSummary;
  timer: TimerState;
  timerNow: number;
  health: HealthResponse | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  isOnline: boolean;
  toast: string | null;
  clearToast: () => void;
  showToast: (msg: string) => void;

  // Padhakoo motivational & streak popup
  padhakooAlert: PadhakooAlertState | null;
  showPadhakooAlert: (alert: PadhakooAlertState) => void;
  dismissPadhakooAlert: () => void;

  // Live app updates (no reinstall needed)
  availableUpdate: AppBuildInfo | null;
  checkingUpdate: boolean;
  runUpdateCheck: (manual?: boolean) => Promise<void>;
  installPendingUpdate: () => Promise<void>;

  // Profile & Settings
  setProfileName: (name: string) => void;
  updateCustomDurations: (custom: CustomDurationSettings) => void;
  updateSettings: (partial: Partial<Omit<Settings, 'updatedAt'>>) => void;

  // Plan & Custom Goals
  savePlan: (
    level: PlanLevel,
    goalText: string,
    weeklyTargets?: [number, number, number, number],
    startDate?: string,
    durationDays?: number
  ) => void;
  updateWeeklyTargets: (targets: [number, number, number, number]) => void;
  updatePlanGoal: (goalText: string) => void;
  updatePlanDuration: (durationDays: number) => void;
  addCustomGoal: (title: string, targetMinutesPerDay: number, durationDays: number) => void;
  deleteCustomGoal: (id: string) => void;

  // Reviews
  addReview: (topic: string) => void;
  markReviewDone: (id: string) => void;
  deleteReview: (id: string) => void;

  // Timer controls
  selectTechnique: (technique: TechniqueId) => void;
  setTimerTopic: (topic: string) => void;
  startTimer: () => void;
  pauseActiveTimer: () => void;
  resumeActiveTimer: () => void;
  stopActiveTimer: () => void;
  skipActiveBreak: () => void;
  dismissTimerNotice: () => void;

  // Notifications & background timer alerts
  notifPermission: NotificationPermissionState;
  refreshNotifPermission: () => NotificationPermissionState;
  backgroundAlarmState: BackgroundAlarmState;
  notifPromptContext: NotifPromptContext;
  openNotifPrompt: (context: 'welcome' | 'timer', force?: boolean) => void;
  closeNotifPrompt: () => void;
  syncTimerAlarmNow: (stateOverride?: TimerState, force?: boolean) => Promise<void>;
  sendPadhakooNotification: (title: string, body: string, options?: LocalNotificationOptions) => Promise<void>;
  sendTestNotification: () => Promise<{ ok: boolean; message: string }>;
  sendServerTestPush: () => Promise<{ ok: boolean; message: string }>;
  pushSyncKey: number;
  refreshPushSync: () => void;

  // Backup / Reset
  importBackupData: (incoming: {
    profile: LocalAppData['profile'];
    settings: Settings;
    plan: Plan | null;
    customGoals?: CustomGoal[];
    sessions: StudySession[];
    reviews: ReviewItem[];
  }) => void;
  resetAllData: () => void;

  // Sync & Account
  triggerSync: (forceFirstSync?: boolean) => Promise<boolean>;
  refreshHealth: () => Promise<HealthResponse | null>;
  applyAuthenticatedSession: (user: AuthUser) => Promise<void>;
  logoutAccount: () => Promise<{ synced: boolean; error?: string }>;
  deleteAccountAndClear: () => Promise<{ ok: boolean; error?: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

const BASE_TITLE = 'Padhakoo — Calm Study Timer & Daily Coach';
const WELCOME_PROMPT_DISMISS_KEY = 'padhakoo.notifPromptDismissedAt.v1';
const TIMER_PROMPT_DISMISS_KEY = 'padhakoo.timerNotifPromptDismissedAt.v1';
const WELCOME_PROMPT_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const TIMER_PROMPT_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LocalAppData>(() => loadLocalAppData());
  const [timer, setTimer] = useState<TimerState>(() => loadTimerState());
  const [timerNow, setTimerNow] = useState<number>(() => Date.now());
  const [today, setToday] = useState<string>(() => getLocalDateKey());
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toast, setToast] = useState<string | null>(null);
  const [padhakooAlert, setPadhakooAlert] = useState<PadhakooAlertState | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<AppBuildInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [pushSyncKey, setPushSyncKey] = useState(0);
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermissionState()
  );
  const [backgroundAlarmState, setBackgroundAlarmState] = useState<BackgroundAlarmState>(() =>
    getNotificationPermissionState() === 'granted' ? 'local' : 'off'
  );
  const [notifPromptContext, setNotifPromptContext] = useState<NotifPromptContext>(null);

  const dataRef = useRef(data);
  dataRef.current = data;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const syncDebounceRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const autoPushSyncedUserRef = useRef<string | null>(null);
  const updateCheckInFlightRef = useRef(false);
  const scheduledAlarmFingerprintRef = useRef<string | null>(null);
  const scheduledServerKeysRef = useRef<Set<string>>(new Set());
  const deliveredTimerKeysRef = useRef<Set<string>>(new Set());
  const localFallbackTimeoutRef = useRef<number | null>(null);
  const topicRescheduleTimeoutRef = useRef<number | null>(null);

  const clearLocalFallbackTimeout = useCallback(() => {
    if (localFallbackTimeoutRef.current !== null) {
      window.clearTimeout(localFallbackTimeoutRef.current);
      localFallbackTimeoutRef.current = null;
    }
  }, []);

  const refreshNotifPermission = useCallback((): NotificationPermissionState => {
    const perm = getNotificationPermissionState();
    setNotifPermission(perm);
    if (perm !== 'granted') {
      setBackgroundAlarmState('off');
      scheduledAlarmFingerprintRef.current = null;
    } else {
      setBackgroundAlarmState((prev) => (prev === 'off' ? 'local' : prev));
    }
    return perm;
  }, []);

  const openNotifPrompt = useCallback((context: 'welcome' | 'timer', force = false) => {
    const perm = getNotificationPermissionState();
    setNotifPermission(perm);
    if (perm !== 'default') return;

    if (!force) {
      try {
        const key = context === 'timer' ? TIMER_PROMPT_DISMISS_KEY : WELCOME_PROMPT_DISMISS_KEY;
        const cooldown = context === 'timer' ? TIMER_PROMPT_COOLDOWN_MS : WELCOME_PROMPT_COOLDOWN_MS;
        const last = Number(window.localStorage.getItem(key) || 0);
        if (last > 0 && Date.now() - last < cooldown) return;
      } catch {
        // Ignore storage errors
      }
    }

    setNotifPromptContext(context);
  }, []);

  const closeNotifPrompt = useCallback(() => {
    setNotifPromptContext(null);
  }, []);

  const syncTimerAlarmNow = useCallback(async (stateOverride?: TimerState, force = false) => {
    const target = stateOverride ?? timerRef.current;
    const perm = getNotificationPermissionState();
    setNotifPermission(perm);

    if (perm !== 'granted') {
      setBackgroundAlarmState('off');
      return;
    }

    if ((target.phase !== 'focus' && target.phase !== 'break') || target.endsAt === null) {
      setBackgroundAlarmState('local');
      return;
    }

    if (target.endsAt <= Date.now()) {
      return;
    }

    const timerKey = getTimerAlarmKey(target);
    if (!timerKey) return;

    const cleanTopic = target.topic.trim().slice(0, 80);
    const fingerprint = `${timerKey}|${cleanTopic}`;
    if (!force && scheduledAlarmFingerprintRef.current === fingerprint) {
      return;
    }

    if (!navigator.onLine) {
      setBackgroundAlarmState('local');
      return;
    }

    setBackgroundAlarmState('scheduling');
    const breakInfo = getBreakDurationSeconds(
      target.technique,
      dataRef.current.settings.custom,
      target.currentRound,
      target.plannedDurationSec
    );
    const hasBreakAfter = target.phase === 'focus' && breakInfo.seconds > 0;
    const breakMinutes = hasBreakAfter ? Math.max(1, Math.round(breakInfo.seconds / 60)) : 0;

    const res = await scheduleBackgroundTimerAlarm({
      timerKey,
      phase: target.phase,
      technique: target.technique,
      topic: cleanTopic,
      plannedDurationSec: target.plannedDurationSec,
      hasBreakAfter,
      breakMinutes,
      isLongBreak: target.isLongBreak,
      endsAt: target.endsAt,
    });

    // Guard against stale async completion if timer changed mid-flight
    const latestKey = getTimerAlarmKey(timerRef.current);
    if (latestKey !== timerKey) return;

    if (res.ok) {
      scheduledAlarmFingerprintRef.current = fingerprint;
      scheduledServerKeysRef.current.add(timerKey);
      if (scheduledServerKeysRef.current.size > 40) {
        const first = scheduledServerKeysRef.current.values().next().value;
        if (first) scheduledServerKeysRef.current.delete(first);
      }
      setBackgroundAlarmState('server');
    } else {
      setBackgroundAlarmState('local');
    }
  }, []);

  const showPadhakooAlert = useCallback((alert: PadhakooAlertState) => {
    setPadhakooAlert(alert);
  }, []);

  const dismissPadhakooAlert = useCallback(() => {
    setPadhakooAlert(null);
  }, []);

  const refreshPushSync = useCallback(() => {
    setPushSyncKey((k) => k + 1);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4200);
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

  const persistData = useCallback((next: LocalAppData) => {
    dataRef.current = next;
    setData(next);
    saveLocalAppData(next);
  }, []);

  const persistTimer = useCallback((next: TimerState) => {
    timerRef.current = next;
    setTimer(next);
    saveTimerState(next);
  }, []);

  const sendPadhakooNotification = useCallback(
    async (title: string, body: string, options: LocalNotificationOptions = {}) => {
      await showLocalTimerNotification(title, body, options);
    },
    []
  );

  const sendTestNotification = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const current = dataRef.current;
    const name = current.profile?.name || 'champion';
    const currentToday = getLocalDateKey();
    const s = computeStats(current.sessions, current.plan, currentToday);
    const activeSlots =
      Array.isArray(current.settings.reminderTimes) && current.settings.reminderTimes.length > 0
        ? current.settings.reminderTimes
        : [...DEFAULT_REMINDER_SLOTS];
    const isAtRisk = s.streak.status === 'at_risk' && s.streak.streak > 0;
    const randomOffset = Math.floor(Math.random() * 10);
    const slot = activeSlots[randomOffset % activeSlots.length] || '09:00';
    const picked = pickNotificationForSlot(slot, name, {
      dateKey: currentToday,
      isAtRisk,
      streak: s.streak.streak,
      remainingMinutes: Math.max(1, 25 - s.todayMinutes),
      variantOffset: randomOffset,
    });

    // Show a fresh surprise Padhakoo reminder popup immediately
    setPadhakooAlert({
      title: picked.title,
      body: picked.body,
      mood: picked.mood,
      badgeLabel: picked.badgeLabel,
      ctaLabel: picked.ctaLabel,
      slot,
      bird: picked.bird,
      animation: picked.animation,
      fireTier: picked.fireTier,
      comicEffect: picked.comicEffect,
    });

    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { ok: true, message: 'Preview opened! (This browser does not support OS notifications.)' };
    }
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      return {
        ok: false,
        message: 'Preview opened! Allow notifications in your browser settings to also see it in your notification bar.',
      };
    }

    const slotText = activeSlots.slice().sort().map(formatReminderSlotLabel).join(', ');
    const shown = await showLocalTimerNotification(picked.title, picked.body, {
      image: picked.pushImage,
      mood: picked.mood,
      tag: 'padhakoo-test',
      ctaLabel: picked.ctaLabel,
      url: '/timer',
    });

    if (shown) {
      refreshPushSync();
      return { ok: true, message: `Sent! Reminders scheduled for ${slotText}.` };
    }
    return { ok: true, message: 'Preview opened! Check your OS notification settings if no banner appeared.' };
  }, [refreshPushSync]);

  const sendServerTestPush = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const res = await apiRequest<{ ok: boolean; sent: number; failed?: number; pruned?: number }>(
      '/api/push/test',
      { method: 'POST', timeoutMs: 30_000 }
    );
    if (!res.ok || !res.data) {
      return { ok: false, message: res.error || 'Could not send server push notification.' };
    }
    refreshPushSync();
    if (res.data.sent > 0) {
      return {
        ok: true,
        message: 'Test alert sent to your device!',
      };
    }
    return {
      ok: false,
      message: 'Could not deliver alert right now. Please try enabling notifications again.',
    };
  }, [refreshPushSync]);

  // Automatic zero-reinstall PWA update checker
  const installPendingUpdate = useCallback(async () => {
    const targetId = availableUpdate?.buildId;
    showToast('Updating Padhakoo to the latest version...');
    await applyAppUpdate(targetId);
  }, [availableUpdate, showToast]);

  const runUpdateCheck = useCallback(
    async (manual = false) => {
      if (updateCheckInFlightRef.current) return;
      updateCheckInFlightRef.current = true;
      if (manual) setCheckingUpdate(true);

      try {
        const res = await checkForAppUpdate();
        if (!res.hasUpdate || !res.latest) {
          if (manual) {
            showToast(res.error || "You're already on the latest version of Padhakoo!");
          }
          return;
        }

        setAvailableUpdate(res.latest);
        const timerIdle = timerRef.current.phase === 'idle';

        // If the user isn't mid-session, update silently and smoothly without reinstalling!
        if ((manual || timerIdle) && canAutoReloadForBuild(res.latest.buildId)) {
          showToast('New update found! Refreshing Padhakoo...');
          window.setTimeout(() => {
            void applyAppUpdate(res.latest!.buildId);
          }, 600);
          return;
        }

        if (manual) {
          showToast('Update ready! Tap "Update now" to refresh.');
        }
      } finally {
        updateCheckInFlightRef.current = false;
        if (manual) setCheckingUpdate(false);
      }
    },
    [showToast]
  );

  // Run update checks on startup, every 5 min, when tab returns to foreground, and on reconnect
  useEffect(() => {
    if (import.meta.env.DEV) return;

    void runUpdateCheck(false);
    const intervalId = window.setInterval(() => {
      void runUpdateCheck(false);
    }, 5 * 60 * 1000);

    const onVisibility = () => {
      if (!document.hidden) void runUpdateCheck(false);
    };
    const onOnline = () => {
      void runUpdateCheck(false);
    };
    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; payload?: Partial<PadhakooAlertState> } | null;
      if (!msg?.type) return;
      if (msg.type === 'PADHAKOO_SW_ACTIVATED') {
        void runUpdateCheck(false);
      } else if (msg.type === 'PADHAKOO_PUSH' || msg.type === 'PADHAKOO_REMINDER_OPEN') {
        const p = msg.payload || {};
        setPadhakooAlert({
          title: p.title || 'Padhakoo checked the clock!',
          body: p.body || 'One calm 25-minute session keeps your streak flame burning!',
          mood: (p.mood as MascotMood) || 'alert',
          badgeLabel: p.badgeLabel || 'PADHAKOO REMINDER',
          ctaLabel: p.ctaLabel || 'Start 25m focus',
          slot: p.slot,
          bird: p.bird,
          animation: p.animation,
          fireTier: p.fireTier,
          comicEffect: p.comicEffect,
        });
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, [runUpdateCheck]);

  // Keep today updated if app stays open past midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = getLocalDateKey();
      setToday((prev) => (prev === current ? prev : current));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const stats = useMemo(
    () => computeStats(data.sessions, data.plan, today),
    [data.sessions, data.plan, today]
  );

  // Trigger confetti + motivating Padhakoo notification on streak lit (15m), 25m min, daily goal, and BONUS!
  const maybeCelebrateMilestones = useCallback(
    (sessions: StudySession[], plan: Plan | null) => {
      const currentToday = getLocalDateKey();
      const nextStats = computeStats(sessions, plan, currentToday);
      const current = dataRef.current;
      let changed = false;
      const patch: Partial<LocalAppData> = {};

      // 3D/4D Streak milestone celebration (15+ min counted day)
      if (nextStats.streak.status === 'done_today' && current.lastStreakCelebratedDate !== currentToday) {
        patch.lastStreakCelebratedDate = currentToday;
        changed = true;
        launchGentleConfetti();
        const streakCount = nextStats.streak.streak;
        const kind =
          streakCount >= 30
            ? 'legend'
            : streakCount >= 7
              ? 'super'
              : streakCount === 1
                ? 'day1'
                : 'streak';
        const celeb = pickCelebrationNotification(kind, {
          name: current.profile?.name || 'champion',
          streak: streakCount,
        });
        showToast(celeb.shortLine);
        setPadhakooAlert({
          title: celeb.title,
          body: celeb.body,
          mood: celeb.mood,
          badgeLabel: celeb.badgeLabel,
          ctaLabel: celeb.ctaLabel,
          bird: celeb.bird,
          animation: celeb.animation,
          fireTier: celeb.fireTier,
          comicEffect: celeb.comicEffect,
        });
        if (current.settings.reminderEnabled) {
          void showLocalTimerNotification(celeb.title, celeb.body, {
            image: celeb.pushImage,
            mood: 'cheer',
            tag: 'padhakoo-streak',
            ctaLabel: celeb.ctaLabel,
            url: '/timer',
          });
        }
      }

      if (nextStats.dailyMinimumMet && current.lastMinGoalCelebratedDate !== currentToday) {
        patch.lastMinGoalCelebratedDate = currentToday;
        changed = true;
        if (!nextStats.dailyGoalReached) {
          const celeb = pickCelebrationNotification('min25', {
            name: current.profile?.name || 'champion',
            streak: nextStats.streak.streak,
          });
          showToast(celeb.shortLine);
          if (current.settings.reminderEnabled) {
            void showLocalTimerNotification(celeb.title, celeb.body, {
              image: celeb.pushImage,
              mood: 'cheer',
              tag: 'padhakoo-milestone',
            });
          }
        }
      }

      if (nextStats.dailyGoalReached && current.lastCelebratedDate !== currentToday) {
        patch.lastCelebratedDate = currentToday;
        changed = true;
        launchGentleConfetti();
        const celeb = pickCelebrationNotification('goal', {
          name: current.profile?.name || 'champion',
          streak: nextStats.streak.streak,
        });
        showToast(celeb.shortLine);
        if (current.settings.reminderEnabled) {
          void showLocalTimerNotification(celeb.title, celeb.body, {
            image: celeb.pushImage,
            mood: 'cheer',
            tag: 'padhakoo-goal',
          });
        }
      }

      if (nextStats.todayBonusMinutes > 0 && current.lastBonusCelebratedDate !== currentToday) {
        patch.lastBonusCelebratedDate = currentToday;
        changed = true;
        launchGentleConfetti();
        const celeb = pickCelebrationNotification('bonus', {
          name: current.profile?.name || 'champion',
          streak: nextStats.streak.streak,
          bonus: nextStats.todayBonusMinutes,
        });
        showToast(celeb.shortLine);
        if (current.settings.reminderEnabled) {
          void showLocalTimerNotification(celeb.title, celeb.body, {
            image: celeb.pushImage,
            mood: 'cheer',
            tag: 'padhakoo-bonus',
          });
        }
      }

      if (changed) {
        persistData({
          ...current,
          sessions,
          plan,
          ...patch,
        });
      }
    },
    [persistData, showToast]
  );

  // Foreground / open-tab 4x daily Padhakoo reminder checker + daily Streak-At-Risk alert
  useEffect(() => {
    const checkReminders = () => {
      const current = dataRef.current;
      if (!current.profile || !current.settings.reminderEnabled) return;

      const now = new Date();
      const dateStr = getLocalDateKey(now);
      const s = computeStats(current.sessions, current.plan, dateStr);
      const isAtRisk = s.streak.status === 'at_risk' && s.streak.streak > 0;

      // Once-per-day urgent Padhakoo Streak Alert when user's flame is at risk
      if (isAtRisk && current.lastStreakRiskAlertDate !== dateStr && timerRef.current.phase === 'idle') {
        const rem = Math.max(1, 15 - s.todayMinutes);
        const risk = pickNotificationForSlot('11:00', current.profile.name, {
          dateKey: dateStr,
          isAtRisk: true,
          streak: s.streak.streak,
          remainingMinutes: rem,
        });
        persistData({
          ...current,
          lastStreakRiskAlertDate: dateStr,
        });
        setPadhakooAlert({
          title: risk.title,
          body: risk.body,
          mood: risk.mood,
          badgeLabel: risk.badgeLabel,
          ctaLabel: risk.ctaLabel,
          bird: risk.bird,
          animation: risk.animation,
          fireTier: risk.fireTier,
          comicEffect: risk.comicEffect,
        });
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          void showLocalTimerNotification(risk.title, risk.body, {
            image: risk.pushImage,
            mood: 'alert',
            tag: 'padhakoo-streak-risk',
            requireInteraction: true,
            ctaLabel: risk.ctaLabel,
            url: '/timer',
          });
        }
        return;
      }

      const slots =
        Array.isArray(current.settings.reminderTimes) && current.settings.reminderTimes.length > 0
          ? current.settings.reminderTimes
          : [...DEFAULT_REMINDER_SLOTS];

      const activeSlot = getActiveReminderSlot(slots, now, 120);
      if (!activeSlot) return;
      if (hasLocalSlotBeenSent(dateStr, activeSlot)) return;
      if (s.dailyMinimumMet) return;

      markLocalSlotSent(dateStr, activeSlot);
      const copy = getPadhakooReminderCopy(activeSlot, current.profile.name, {
        dateKey: dateStr,
        isAtRisk,
        streak: s.streak.streak,
        remainingMinutes: Math.max(1, 25 - s.todayMinutes),
      });

      // Pop open the expressive 3D cartoon Padhakoo reminder view (avoid interrupting active timer)
      if (timerRef.current.phase === 'idle') {
        setPadhakooAlert({
          title: copy.title,
          body: copy.body,
          mood: copy.mood,
          badgeLabel: copy.badgeLabel,
          ctaLabel: copy.ctaLabel,
          slot: activeSlot,
          bird: copy.bird,
          animation: copy.animation,
          fireTier: copy.fireTier,
          comicEffect: copy.comicEffect,
        });
      }

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        void showLocalTimerNotification(copy.title, copy.body, {
          image: copy.pushImage,
          mood: copy.mood,
          tag: `padhakoo-reminder-${activeSlot}`,
          requireInteraction: copy.mood === 'alert',
          ctaLabel: copy.ctaLabel,
          url: '/timer',
        });
      }
      showToast(copy.shortLine);
    };

    checkReminders();
    const id = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(id);
  }, [persistData, showToast]);

  // Auto-subscribe this device to Web Push when signed in + permission granted + reminders on
  useEffect(() => {
    if (!data.accountUsername || !data.settings.reminderEnabled) return;
    if (!health?.pushConfigured) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    if (autoPushSyncedUserRef.current === data.accountUsername) return;

    autoPushSyncedUserRef.current = data.accountUsername;
    void syncPushSubscriptionWithServer().then((res) => {
      if (res.ok) {
        refreshPushSync();
      } else {
        autoPushSyncedUserRef.current = null;
      }
    });
  }, [data.accountUsername, data.settings.reminderEnabled, health?.pushConfigured, refreshPushSync]);

  // Health check (non-blocking)
  const refreshHealth = useCallback(async () => {
    const res = await apiRequest<HealthResponse>('/api/health', {
      method: 'GET',
      timeoutMs: 12_000,
    });
    if (res.ok && res.data) {
      setHealth(res.data);
      return res.data;
    }
    return null;
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  // Background sync function
  const triggerSync = useCallback(
    async (forceFirstSync = false): Promise<boolean> => {
      const current = dataRef.current;
      if (!current.accountUsername) return false;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        setSyncError(null);
        return false;
      }
      if (syncInFlightRef.current) return false;

      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const res = await apiRequest<SyncResponse>('/api/sync', {
          method: 'POST',
          timeoutMs: 75_000,
          body: JSON.stringify({
            isFirstSync: forceFirstSync || !current.hasSyncedOnce,
            profile: current.profile,
            settings: current.settings,
            plan: current.plan,
            customGoals: current.customGoals,
            sessions: current.sessions,
            reviews: current.reviews,
          }),
        });

        if (!res.ok || !res.data) {
          if (res.status === 401) {
            setSyncStatus('failed');
            setSyncError('Session expired. Please sign in again.');
          } else if (res.status === 503) {
            setSyncStatus('failed');
            setSyncError(res.error || 'Database is not connected yet.');
          } else {
            setSyncStatus(navigator.onLine ? 'failed' : 'offline');
            setSyncError(res.error || 'Sync failed. Will retry when online.');
          }
          return false;
        }

        const latestLocal = dataRef.current;
        const mergedSessionsMap = new Map<string, StudySession>();
        for (const s of res.data.sessions) mergedSessionsMap.set(s.id, s);
        for (const s of latestLocal.sessions) {
          if (!mergedSessionsMap.has(s.id)) mergedSessionsMap.set(s.id, s);
        }

        const mergedReviewsMap = new Map<string, ReviewItem>();
        for (const r of res.data.reviews) mergedReviewsMap.set(r.id, r);
        for (const r of latestLocal.reviews) {
          const ex = mergedReviewsMap.get(r.id);
          if (!ex || r.updatedAt > ex.updatedAt) mergedReviewsMap.set(r.id, r);
        }

        const mergedGoalsMap = new Map<string, CustomGoal>();
        for (const g of res.data.customGoals ?? []) mergedGoalsMap.set(g.id, g);
        for (const g of latestLocal.customGoals) {
          const ex = mergedGoalsMap.get(g.id);
          if (!ex || g.updatedAt > ex.updatedAt) mergedGoalsMap.set(g.id, g);
        }

        persistData({
          ...latestLocal,
          profile: res.data.profile,
          settings: res.data.settings,
          plan: res.data.plan,
          customGoals: Array.from(mergedGoalsMap.values()),
          sessions: Array.from(mergedSessionsMap.values()).sort((a, b) => a.startedAt - b.startedAt),
          reviews: Array.from(mergedReviewsMap.values()),
          hasSyncedOnce: true,
          lastSyncedAt: Date.now(),
        });

        setSyncStatus('synced');
        setSyncError(null);
        return true;
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [persistData]
  );

  const scheduleSync = useCallback(
    (delayMs = 1500) => {
      if (!dataRef.current.accountUsername) return;
      if (syncDebounceRef.current) window.clearTimeout(syncDebounceRef.current);
      syncDebounceRef.current = window.setTimeout(() => {
        void triggerSync(false);
      }, delayMs);
    },
    [triggerSync]
  );

  const recordSession = useCallback(
    (session: StudySession) => {
      const current = dataRef.current;
      const nextSessions = upsertSessionById(current.sessions, session);
      persistData({
        ...current,
        sessions: nextSessions,
      });
      maybeCelebrateMilestones(nextSessions, current.plan);
      scheduleSync(400);
    },
    [persistData, maybeCelebrateMilestones, scheduleSync]
  );

  const runReconcile = useCallback(
    (now: number, notify: boolean) => {
      const currentTimer = timerRef.current;
      if (currentTimer.phase !== 'focus' && currentTimer.phase !== 'break') return;
      const res = reconcileTimer(currentTimer, dataRef.current.settings.custom, now);
      if (res.event === 'none') return;

      const completedTimerKey = getTimerAlarmKey(currentTimer);
      const completedAt = currentTimer.endsAt ?? now;
      const isRecent = now - completedAt < 5 * 60_000;

      persistTimer(res.state);
      scheduledAlarmFingerprintRef.current = null;
      void notifyTimerCompletedToSw(completedTimerKey);

      if (res.state.phase === 'break') {
        void syncTimerAlarmNow(res.state, true);
      } else {
        setBackgroundAlarmState(getNotificationPermissionState() === 'granted' ? 'local' : 'off');
        if (completedTimerKey) {
          void cancelBackgroundTimerAlarm(completedTimerKey);
        }
      }

      if (res.completedSession) {
        recordSession(res.completedSession);
      }

      if (notify) {
        if (dataRef.current.settings.soundEnabled && now - completedAt < 120_000) {
          playGentleChime(res.event === 'focus_complete' ? 'focus' : 'break');
        }

        let title = 'Focus session complete!';
        let body = 'Time for a gentle break.';
        let ctaLabel = 'Open timer';
        let phase: 'focus' | 'break' = 'focus';

        if (res.event === 'focus_complete') {
          const mins = res.completedSession ? Math.max(1, Math.round(res.completedSession.focusSeconds / 60)) : 0;
          title = res.state.completedNotice?.autoStopped
            ? 'Flowtime auto-stopped at 4 hours'
            : mins > 0
              ? `Focus complete! (${mins} min done)`
              : 'Focus session complete!';
          body = mins > 0
            ? res.state.phase === 'break'
              ? `Saved ${mins} min of focus. Enjoy a calm break!`
              : `Saved ${mins} min of focus. Great work!`
            : 'Time for a gentle break.';
          ctaLabel = res.state.phase === 'break' ? 'Start break' : 'Open timer';
          phase = 'focus';
        } else if (res.event === 'break_complete') {
          title = 'Break finished! Ready to continue?';
          body = 'Whenever you are ready, press Start for your next focus block.';
          ctaLabel = 'Start focus';
          phase = 'break';
        }

        if (document.hidden && isRecent) {
          const alreadyDeliveredBySw = Boolean(
            completedTimerKey && deliveredTimerKeysRef.current.has(completedTimerKey)
          );
          if (!alreadyDeliveredBySw) {
            const notifyOpts: LocalNotificationOptions = {
              kind: 'timer',
              timerKey: completedTimerKey || undefined,
              phase,
              tag: completedTimerKey ? `padhakoo-timer-${completedTimerKey}` : `padhakoo-timer-${phase}`,
              requireInteraction: true,
              vibrate: [240, 100, 240, 100, 360],
              ctaLabel,
              url: '/timer',
              mood: phase === 'focus' ? 'cheer' : 'focus',
            };

            const wasServerScheduled = Boolean(
              completedTimerKey && scheduledServerKeysRef.current.has(completedTimerKey)
            );
            if (wasServerScheduled && navigator.onLine) {
              clearLocalFallbackTimeout();
              localFallbackTimeoutRef.current = window.setTimeout(() => {
                localFallbackTimeoutRef.current = null;
                if (completedTimerKey && deliveredTimerKeysRef.current.has(completedTimerKey)) {
                  return;
                }
                void showLocalTimerNotification(title, body, notifyOpts);
              }, 3500);
            } else {
              void showLocalTimerNotification(title, body, notifyOpts);
            }
          }
        }
        showToast(body);
      }
    },
    [persistTimer, recordSession, showToast, syncTimerAlarmNow, clearLocalFallbackTimeout]
  );

  useEffect(() => {
    runReconcile(Date.now(), true);
    if (
      (timerRef.current.phase === 'focus' || timerRef.current.phase === 'break') &&
      getNotificationPermissionState() === 'granted'
    ) {
      void syncTimerAlarmNow(timerRef.current);
    }
  }, [runReconcile, syncTimerAlarmNow]);

  // Listen for Service Worker timer push delivery confirmations (works in both dev & prod)
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwTimerMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; timerKey?: string } | null;
      if (!msg?.type) return;
      if (msg.type === 'PADHAKOO_TIMER_PUSH_DELIVERED') {
        if (msg.timerKey) {
          deliveredTimerKeysRef.current.add(msg.timerKey);
          if (deliveredTimerKeysRef.current.size > 40) {
            const first = deliveredTimerKeysRef.current.values().next().value;
            if (first) deliveredTimerKeysRef.current.delete(first);
          }
        }
        clearLocalFallbackTimeout();
        runReconcile(Date.now(), true);
      } else if (msg.type === 'PADHAKOO_TIMER_OPEN') {
        void closeRunningTimerNotification();
        runReconcile(Date.now(), true);
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwTimerMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwTimerMessage);
    };
  }, [runReconcile, clearLocalFallbackTimeout]);

  useEffect(() => {
    if (timer.phase !== 'focus' && timer.phase !== 'break') {
      document.title = BASE_TITLE;
      return;
    }

    const update = () => {
      const now = Date.now();
      setTimerNow(now);
      runReconcile(now, true);

      const disp = computeTimerDisplay(timerRef.current, dataRef.current.settings.custom, now);
      const phaseLabel = timerRef.current.phase === 'break' ? 'Break' : 'Focus';
      document.title = `${formatSecondsAsDuration(disp.displaySeconds)} · ${phaseLabel} — Padhakoo`;
    };

    update();
    const id = window.setInterval(update, 500);

    // Precision timeout directly at `endsAt` in addition to the 500ms UI tick
    let precisionId: number | null = null;
    if (timer.endsAt !== null) {
      const msUntilEnd = Math.max(0, timer.endsAt - Date.now());
      precisionId = window.setTimeout(() => {
        const now = Date.now();
        setTimerNow(now);
        runReconcile(now, true);
      }, Math.min(msUntilEnd, 2_000_000_000));
    }

    return () => {
      window.clearInterval(id);
      if (precisionId !== null) window.clearTimeout(precisionId);
    };
  }, [timer.phase, timer.endsAt, runReconcile]);

  useEffect(() => {
    const active = timer.phase === 'focus' || timer.phase === 'break';

    const requestLock = async () => {
      if (!active || document.hidden) return;
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock) return;
      try {
        if (wakeLockRef.current && !wakeLockRef.current.released) return;
        wakeLockRef.current = await nav.wakeLock.request('screen');
      } catch {
        // Ignore
      }
    };

    const releaseLock = async () => {
      if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release();
        } catch {
          // Ignore
        }
        wakeLockRef.current = null;
      }
    };

    if (active) {
      void requestLock();
    } else {
      void releaseLock();
      void closeRunningTimerNotification();
    }

    const onVisibility = () => {
      const currentTimer = timerRef.current;
      const isRunning = currentTimer.phase === 'focus' || currentTimer.phase === 'break';
      if (document.hidden) {
        if (
          isRunning &&
          currentTimer.endsAt !== null &&
          currentTimer.endsAt > Date.now() &&
          getNotificationPermissionState() === 'granted'
        ) {
          const endLabel = new Date(currentTimer.endsAt).toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit',
          });
          const title =
            currentTimer.phase === 'break'
              ? `${currentTimer.isLongBreak ? 'Long break' : 'Break'} running`
              : currentTimer.technique === 'flowtime'
                ? 'Flowtime running'
                : 'Focus timer running';
          const body =
            currentTimer.technique === 'flowtime' && currentTimer.phase === 'focus'
              ? 'Counting up in the background · Tap to return.'
              : `Ends at ${endLabel} · Padhakoo will alert you when done.`;
          void showRunningTimerNotification(title, body);
        }
      } else {
        void closeRunningTimerNotification();
        refreshNotifPermission();
        if (isRunning) {
          runReconcile(Date.now(), true);
          void requestLock();
          if (getNotificationPermissionState() === 'granted') {
            void syncTimerAlarmNow(timerRef.current);
          }
        }
      }
    };

    const onPageShow = () => {
      void closeRunningTimerNotification();
      refreshNotifPermission();
      runReconcile(Date.now(), true);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onPageShow);
      void releaseLock();
    };
  }, [timer.phase, runReconcile, refreshNotifPermission, syncTimerAlarmNow]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === APP_STORAGE_KEY) {
        const fresh = loadLocalAppData();
        dataRef.current = fresh;
        setData(fresh);
      } else if (e.key === TIMER_STORAGE_KEY) {
        const freshTimer = loadTimerState();
        timerRef.current = freshTimer;
        setTimer(freshTimer);
        setTimerNow(Date.now());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (dataRef.current.accountUsername) void triggerSync(false);
      if (
        (timerRef.current.phase === 'focus' || timerRef.current.phase === 'break') &&
        getNotificationPermissionState() === 'granted'
      ) {
        void syncTimerAlarmNow(timerRef.current, true);
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (dataRef.current.accountUsername) setSyncStatus('offline');
      if (getNotificationPermissionState() === 'granted') {
        setBackgroundAlarmState('local');
      }
    };
    const handleFocus = () => {
      refreshNotifPermission();
      runReconcile(Date.now(), true);
      if (dataRef.current.accountUsername && navigator.onLine) void triggerSync(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocus);

    if (dataRef.current.accountUsername) {
      void triggerSync(false);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocus);
    };
  }, [triggerSync, runReconcile, refreshNotifPermission, syncTimerAlarmNow]);

  // --- Profile & Settings ---
  const setProfileName = useCallback(
    (name: string) => {
      const clean = name.trim().slice(0, 30);
      if (!clean) return;
      persistData({
        ...dataRef.current,
        profile: {
          name: clean,
          timezone: dataRef.current.profile?.timezone || getDefaultTimezone(),
          updatedAt: Date.now(),
        },
      });
      scheduleSync(1200);
    },
    [persistData, scheduleSync]
  );

  const updateSettings = useCallback(
    (partial: Partial<Omit<Settings, 'updatedAt'>>) => {
      const nextSettings: Settings = {
        ...dataRef.current.settings,
        ...partial,
        updatedAt: Date.now(),
      };
      persistData({
        ...dataRef.current,
        settings: nextSettings,
      });
      scheduleSync(1200);
    },
    [persistData, scheduleSync]
  );

  const updateCustomDurations = useCallback(
    (custom: CustomDurationSettings) => {
      const clamped: CustomDurationSettings = {
        focusMinutes: Math.max(1, Math.min(180, Math.round(custom.focusMinutes))),
        breakMinutes: Math.max(0, Math.min(60, Math.round(custom.breakMinutes))),
        rounds: Math.max(1, Math.min(12, Math.round(custom.rounds))),
      };
      updateSettings({ custom: clamped });
      if (timerRef.current.phase === 'idle' && timerRef.current.technique === 'custom') {
        persistTimer({
          ...timerRef.current,
          plannedDurationSec: getFocusDurationSeconds('custom', clamped),
          totalRounds: getTotalRounds('custom', clamped),
        });
      }
    },
    [updateSettings, persistTimer]
  );

  // --- Plan & Custom Goals ---
  const savePlan = useCallback(
    (
      level: PlanLevel,
      goalText: string,
      weeklyTargets?: [number, number, number, number],
      startDate?: string,
      durationDays?: number
    ) => {
      const targets = weeklyTargets ?? ([...PLAN_LEVEL_TARGETS[level]] as [number, number, number, number]);
      const clamped = targets.map((t) => Math.max(15, Math.min(480, Math.round(t)))) as [
        number,
        number,
        number,
        number,
      ];
      const clampedDays = Math.max(1, Math.min(365, Math.round(durationDays ?? dataRef.current.plan?.durationDays ?? 30)));
      const plan: Plan = {
        level,
        goalText: goalText.trim().slice(0, 300),
        startDate: startDate ?? dataRef.current.plan?.startDate ?? getLocalDateKey(),
        durationDays: clampedDays,
        weeklyTargets: clamped,
        updatedAt: Date.now(),
      };
      persistData({ ...dataRef.current, plan });
      scheduleSync(1000);

      // Motivating Padhakoo notification whenever a goal plan is locked in
      if (dataRef.current.settings.reminderEnabled) {
        void showLocalTimerNotification(
          `${clampedDays}-day goal locked in!`,
          `Padhakoo is cheering for you! Today's target is ${clamped[0]} min — go beyond it for Bonus XP.`,
          { image: MASCOT_MOOD_IMAGES.cheer, mood: 'cheer', tag: 'padhakoo-plan' }
        );
      }
    },
    [persistData, scheduleSync]
  );

  const updateWeeklyTargets = useCallback(
    (targets: [number, number, number, number]) => {
      const existing = dataRef.current.plan;
      if (!existing) return;
      savePlan(existing.level, existing.goalText, targets, existing.startDate, existing.durationDays);
    },
    [savePlan]
  );

  const updatePlanDuration = useCallback(
    (durationDays: number) => {
      const existing = dataRef.current.plan;
      if (!existing) return;
      savePlan(existing.level, existing.goalText, existing.weeklyTargets, existing.startDate, durationDays);
    },
    [savePlan]
  );

  const updatePlanGoal = useCallback(
    (goalText: string) => {
      const existing = dataRef.current.plan;
      if (!existing) return;
      savePlan(existing.level, goalText, existing.weeklyTargets, existing.startDate, existing.durationDays);
    },
    [savePlan]
  );

  const addCustomGoal = useCallback(
    (title: string, targetMinutesPerDay: number, durationDays: number) => {
      const clean = title.trim().slice(0, 120);
      if (!clean) return;
      const mins = Math.max(15, Math.min(480, Math.round(targetMinutesPerDay)));
      const days = Math.max(1, Math.min(365, Math.round(durationDays)));
      const item: CustomGoal = {
        id: createUuid(),
        title: clean,
        targetMinutesPerDay: mins,
        durationDays: days,
        startDate: getLocalDateKey(),
        updatedAt: Date.now(),
        deleted: false,
      };
      persistData({
        ...dataRef.current,
        customGoals: [item, ...dataRef.current.customGoals],
      });
      scheduleSync(800);
      showToast(`Goal "${clean}" added! (${mins} min/day for ${days} days)`);
      if (dataRef.current.settings.reminderEnabled) {
        void showLocalTimerNotification(
          `New goal set: ${clean}`,
          `${mins} min/day for ${days} days. Study extra to unlock bonus minutes!`,
          { image: MASCOT_MOOD_IMAGES.cheer, mood: 'cheer', tag: 'padhakoo-goal-add' }
        );
      }
    },
    [persistData, scheduleSync, showToast]
  );

  const deleteCustomGoal = useCallback(
    (id: string) => {
      const now = Date.now();
      persistData({
        ...dataRef.current,
        customGoals: dataRef.current.customGoals.map((g) =>
          g.id === id ? { ...g, deleted: true, updatedAt: now } : g
        ),
      });
      scheduleSync(800);
    },
    [persistData, scheduleSync]
  );

  // --- Reviews ---
  const addReview = useCallback(
    (topic: string) => {
      const clean = topic.trim().slice(0, 120);
      if (!clean) return;
      const item = createReviewItem(createUuid(), clean, getLocalDateKey(), Date.now());
      persistData({
        ...dataRef.current,
        reviews: [...dataRef.current.reviews, item],
      });
      scheduleSync(1000);
      showToast('Topic added for spaced repetition.');
    },
    [persistData, scheduleSync, showToast]
  );

  const markReviewDone = useCallback(
    (id: string) => {
      const currentToday = getLocalDateKey();
      const now = Date.now();
      const nextReviews = dataRef.current.reviews.map((r) =>
        r.id === id ? advanceReviewItem(r, currentToday, now) : r
      );
      persistData({ ...dataRef.current, reviews: nextReviews });
      scheduleSync(1000);
      showToast('Review recorded. Next date scheduled!');
    },
    [persistData, scheduleSync, showToast]
  );

  const deleteReview = useCallback(
    (id: string) => {
      const now = Date.now();
      const nextReviews = dataRef.current.reviews.map((r) =>
        r.id === id ? { ...r, deleted: true, updatedAt: now } : r
      );
      persistData({ ...dataRef.current, reviews: nextReviews });
      scheduleSync(1000);
    },
    [persistData, scheduleSync]
  );

  // --- Timer controls ---
  const selectTechnique = useCallback(
    (technique: TechniqueId) => {
      if (timerRef.current.phase !== 'idle') return;
      const custom = dataRef.current.settings.custom;
      persistTimer({
        ...timerRef.current,
        technique,
        plannedDurationSec: getFocusDurationSeconds(technique, custom),
        currentRound: 1,
        totalRounds: getTotalRounds(technique, custom),
        completedNotice: null,
      });
    },
    [persistTimer]
  );

  const setTimerTopic = useCallback(
    (topic: string) => {
      const next = { ...timerRef.current, topic: topic.slice(0, 80) };
      persistTimer(next);
      if (
        (next.phase === 'focus' || next.phase === 'break') &&
        getNotificationPermissionState() === 'granted'
      ) {
        if (topicRescheduleTimeoutRef.current !== null) {
          window.clearTimeout(topicRescheduleTimeoutRef.current);
        }
        topicRescheduleTimeoutRef.current = window.setTimeout(() => {
          topicRescheduleTimeoutRef.current = null;
          void syncTimerAlarmNow(timerRef.current);
        }, 1200);
      }
    },
    [persistTimer, syncTimerAlarmNow]
  );

  const startTimer = useCallback(() => {
    unlockAudio();
    requestPersistentStorage();
    clearLocalFallbackTimeout();
    const now = Date.now();
    const next = startFocusBlock(
      timerRef.current,
      dataRef.current.settings.custom,
      now,
      createUuid()
    );
    setTimerNow(now);
    persistTimer(next);
    scheduledAlarmFingerprintRef.current = null;

    const perm = refreshNotifPermission();
    if (perm === 'granted') {
      void syncTimerAlarmNow(next, true);
    } else if (perm === 'default') {
      openNotifPrompt('timer', false);
    }
  }, [persistTimer, clearLocalFallbackTimeout, refreshNotifPermission, syncTimerAlarmNow, openNotifPrompt]);

  const pauseActiveTimer = useCallback(() => {
    clearLocalFallbackTimeout();
    const prevKey = getTimerAlarmKey(timerRef.current);
    const now = Date.now();
    setTimerNow(now);
    persistTimer(pauseTimer(timerRef.current, now));
    scheduledAlarmFingerprintRef.current = null;
    setBackgroundAlarmState(getNotificationPermissionState() === 'granted' ? 'local' : 'off');
    void closeRunningTimerNotification();
    void cancelBackgroundTimerAlarm(prevKey || undefined);
  }, [persistTimer, clearLocalFallbackTimeout]);

  const resumeActiveTimer = useCallback(() => {
    unlockAudio();
    requestPersistentStorage();
    clearLocalFallbackTimeout();
    const now = Date.now();
    const next = resumeTimer(timerRef.current, now);
    setTimerNow(now);
    persistTimer(next);
    scheduledAlarmFingerprintRef.current = null;

    const perm = refreshNotifPermission();
    if (perm === 'granted') {
      void syncTimerAlarmNow(next, true);
    } else if (perm === 'default') {
      openNotifPrompt('timer', false);
    }
  }, [persistTimer, clearLocalFallbackTimeout, refreshNotifPermission, syncTimerAlarmNow, openNotifPrompt]);

  const stopActiveTimer = useCallback(() => {
    clearLocalFallbackTimeout();
    const prevKey = getTimerAlarmKey(timerRef.current);
    const now = Date.now();
    const res = stopTimerEarly(timerRef.current, dataRef.current.settings.custom, now);
    setTimerNow(now);
    persistTimer(res.state);
    scheduledAlarmFingerprintRef.current = null;
    setBackgroundAlarmState(getNotificationPermissionState() === 'granted' ? 'local' : 'off');
    void closeRunningTimerNotification();
    void cancelBackgroundTimerAlarm(prevKey || undefined);
    if (res.completedSession) {
      recordSession(res.completedSession);
      const mins = Math.max(1, Math.round(res.completedSession.focusSeconds / 60));
      showToast(`Saved ${mins} minute${mins === 1 ? '' : 's'} of focus.`);
    } else {
      showToast('Session under 1 minute was not saved.');
    }
  }, [persistTimer, recordSession, showToast, clearLocalFallbackTimeout]);

  const skipActiveBreak = useCallback(() => {
    clearLocalFallbackTimeout();
    const prevKey = getTimerAlarmKey(timerRef.current);
    const res = skipBreak(timerRef.current, dataRef.current.settings.custom);
    persistTimer(res.state);
    setTimerNow(Date.now());
    scheduledAlarmFingerprintRef.current = null;
    setBackgroundAlarmState(getNotificationPermissionState() === 'granted' ? 'local' : 'off');
    void closeRunningTimerNotification();
    void cancelBackgroundTimerAlarm(prevKey || undefined);
  }, [persistTimer, clearLocalFallbackTimeout]);

  const dismissTimerNotice = useCallback(() => {
    persistTimer({ ...timerRef.current, completedNotice: null });
  }, [persistTimer]);

  // --- Backup / Reset ---
  const importBackupData = useCallback(
    (incoming: {
      profile: LocalAppData['profile'];
      settings: Settings;
      plan: Plan | null;
      customGoals?: CustomGoal[];
      sessions: StudySession[];
      reviews: ReviewItem[];
    }) => {
      const mergedSessions = new Map<string, StudySession>();
      for (const s of incoming.sessions) mergedSessions.set(s.id, s);

      persistData({
        ...dataRef.current,
        profile: incoming.profile ?? dataRef.current.profile,
        settings: incoming.settings,
        plan: incoming.plan,
        customGoals: incoming.customGoals ?? dataRef.current.customGoals,
        sessions: Array.from(mergedSessions.values()).sort((a, b) => a.startedAt - b.startedAt),
        reviews: incoming.reviews,
      });
      scheduleSync(400);
      showToast('Backup imported successfully.');
    },
    [persistData, scheduleSync, showToast]
  );

  const resetAllData = useCallback(() => {
    clearLocalFallbackTimeout();
    void closeRunningTimerNotification();
    void cancelBackgroundTimerAlarm();
    scheduledAlarmFingerprintRef.current = null;
    clearLocalAppData();
    const empty = createEmptyAppData();
    dataRef.current = empty;
    setData(empty);
    const freshTimer = createInitialTimerState();
    timerRef.current = freshTimer;
    setTimer(freshTimer);
    setSyncStatus('idle');
    setSyncError(null);
    document.title = BASE_TITLE;
    showToast('All local data cleared.');
  }, [showToast, clearLocalFallbackTimeout]);

  // --- Account helpers ---
  const applyAuthenticatedSession = useCallback(
    async (user: AuthUser) => {
      const next: LocalAppData = {
        ...dataRef.current,
        accountUsername: user.username,
        hasSyncedOnce: false,
        profile: dataRef.current.profile ?? {
          name: user.name,
          timezone: user.timezone || getDefaultTimezone(),
          updatedAt: Date.now(),
        },
      };
      persistData(next);
      await triggerSync(true);
    },
    [persistData, triggerSync]
  );

  const logoutAccount = useCallback(async (): Promise<{ synced: boolean; error?: string }> => {
    let synced = true;
    let error: string | undefined;

    if (dataRef.current.accountUsername) {
      synced = await triggerSync(false);
      if (!synced) {
        error = 'Could not complete final sync before logout.';
      }
    }

    await apiRequest('/api/auth/logout', { method: 'POST', timeoutMs: 15_000 });
    clearLocalFallbackTimeout();
    void closeRunningTimerNotification();
    void cancelBackgroundTimerAlarm();
    scheduledAlarmFingerprintRef.current = null;
    autoPushSyncedUserRef.current = null;
    clearLocalAppData();
    const empty = createEmptyAppData();
    empty.settings = createDefaultSettings();
    dataRef.current = empty;
    setData(empty);
    const freshTimer = createInitialTimerState();
    timerRef.current = freshTimer;
    setTimer(freshTimer);
    setSyncStatus('idle');
    setSyncError(null);
    return { synced, error };
  }, [triggerSync]);

  const deleteAccountAndClear = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const res = await apiRequest('/api/auth/account', { method: 'DELETE', timeoutMs: 30_000 });
    if (!res.ok) {
      return { ok: false, error: res.error || 'Could not delete account.' };
    }
    clearLocalFallbackTimeout();
    void closeRunningTimerNotification();
    scheduledAlarmFingerprintRef.current = null;
    autoPushSyncedUserRef.current = null;
    clearLocalAppData();
    const empty = createEmptyAppData();
    dataRef.current = empty;
    setData(empty);
    const freshTimer = createInitialTimerState();
    timerRef.current = freshTimer;
    setTimer(freshTimer);
    setSyncStatus('idle');
    setSyncError(null);
    return { ok: true };
  }, [clearLocalFallbackTimeout]);

  const value: AppContextValue = {
    data,
    today,
    stats,
    timer,
    timerNow,
    health,
    syncStatus,
    syncError,
    isOnline,
    toast,
    clearToast,
    showToast,
    padhakooAlert,
    showPadhakooAlert,
    dismissPadhakooAlert,
    availableUpdate,
    checkingUpdate,
    runUpdateCheck,
    installPendingUpdate,
    setProfileName,
    updateCustomDurations,
    updateSettings,
    savePlan,
    updateWeeklyTargets,
    updatePlanGoal,
    updatePlanDuration,
    addCustomGoal,
    deleteCustomGoal,
    addReview,
    markReviewDone,
    deleteReview,
    selectTechnique,
    setTimerTopic,
    startTimer,
    pauseActiveTimer,
    resumeActiveTimer,
    stopActiveTimer,
    skipActiveBreak,
    dismissTimerNotice,
    notifPermission,
    refreshNotifPermission,
    backgroundAlarmState,
    notifPromptContext,
    openNotifPrompt,
    closeNotifPrompt,
    syncTimerAlarmNow,
    sendPadhakooNotification,
    sendTestNotification,
    sendServerTestPush,
    pushSyncKey,
    refreshPushSync,
    importBackupData,
    resetAllData,
    triggerSync,
    refreshHealth,
    applyAuthenticatedSession,
    logoutAccount,
    deleteAccountAndClear,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
