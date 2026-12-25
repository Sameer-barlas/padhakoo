import {
  MAX_SESSION_SECONDS,
  MIN_SAVE_SESSION_SECONDS,
  TECHNIQUE_MAP,
} from '@shared/constants';
import type {
  CustomDurationSettings,
  StudySession,
  TechniqueId,
  TimerState,
} from '@shared/types';
import { getLocalDateKey } from './dates';

export function createInitialTimerState(technique: TechniqueId = 'pomodoro'): TimerState {
  return {
    phase: 'idle',
    technique,
    topic: '',
    sessionId: null,
    startedAt: null,
    localDate: null,
    segmentStartedAt: null,
    accumulatedFocusMs: 0,
    accumulatedBreakMs: 0,
    endsAt: null,
    plannedDurationSec: getFocusDurationSeconds(technique, {
      focusMinutes: 40,
      breakMinutes: 10,
      rounds: 2,
    }),
    currentRound: 1,
    totalRounds: getTotalRounds(technique, { focusMinutes: 40, breakMinutes: 10, rounds: 2 }),
    isLongBreak: false,
    completedNotice: null,
  };
}

export function getFocusDurationSeconds(
  technique: TechniqueId,
  custom: CustomDurationSettings
): number {
  if (technique === 'flowtime') return MAX_SESSION_SECONDS;
  if (technique === 'custom') return Math.max(60, Math.min(180 * 60, custom.focusMinutes * 60));
  const def = TECHNIQUE_MAP[technique];
  return (def.focusMinutes ?? 25) * 60;
}

export function getBreakDurationSeconds(
  technique: TechniqueId,
  custom: CustomDurationSettings,
  round: number,
  lastFocusSeconds = 0
): { seconds: number; isLong: boolean } {
  if (technique === 'flowtime') {
    const suggestedMin = Math.max(1, Math.round(lastFocusSeconds / 60 / 5));
    return { seconds: suggestedMin * 60, isLong: false };
  }
  if (technique === 'custom') {
    return { seconds: Math.max(0, Math.min(60 * 60, custom.breakMinutes * 60)), isLong: false };
  }
  const def = TECHNIQUE_MAP[technique];
  if (def.longBreakMinutes && round >= def.rounds) {
    return { seconds: def.longBreakMinutes * 60, isLong: true };
  }
  return { seconds: (def.breakMinutes ?? 5) * 60, isLong: false };
}

export function getTotalRounds(
  technique: TechniqueId,
  custom: CustomDurationSettings
): number {
  if (technique === 'custom') return Math.max(1, Math.min(12, custom.rounds));
  return TECHNIQUE_MAP[technique].rounds;
}

export function startFocusBlock(
  state: TimerState,
  custom: CustomDurationSettings,
  now: number,
  sessionId: string
): TimerState {
  const durationSec = getFocusDurationSeconds(state.technique, custom);
  const totalRounds = getTotalRounds(state.technique, custom);
  const round = state.phase === 'idle' && state.currentRound > totalRounds ? 1 : state.currentRound;
  const isFlowtime = state.technique === 'flowtime';
  const localDate = getLocalDateKey(new Date(now));

  return {
    ...state,
    phase: 'focus',
    sessionId,
    startedAt: now,
    localDate,
    segmentStartedAt: now,
    accumulatedFocusMs: 0,
    accumulatedBreakMs: 0,
    endsAt: isFlowtime ? now + MAX_SESSION_SECONDS * 1000 : now + durationSec * 1000,
    plannedDurationSec: durationSec,
    currentRound: round,
    totalRounds,
    isLongBreak: false,
    completedNotice: null,
  };
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.phase === 'focus' && state.segmentStartedAt !== null) {
    const elapsed = Math.max(0, now - state.segmentStartedAt);
    return {
      ...state,
      phase: 'paused-focus',
      segmentStartedAt: null,
      accumulatedFocusMs: state.accumulatedFocusMs + elapsed,
      endsAt: null,
    };
  }
  if (state.phase === 'break' && state.segmentStartedAt !== null) {
    const elapsed = Math.max(0, now - state.segmentStartedAt);
    return {
      ...state,
      phase: 'paused-break',
      segmentStartedAt: null,
      accumulatedBreakMs: state.accumulatedBreakMs + elapsed,
      endsAt: null,
    };
  }
  return state;
}

export function resumeTimer(state: TimerState, now: number): TimerState {
  if (state.phase === 'paused-focus') {
    const isFlowtime = state.technique === 'flowtime';
    const remainingMs = Math.max(0, state.plannedDurationSec * 1000 - state.accumulatedFocusMs);
    return {
      ...state,
      phase: 'focus',
      segmentStartedAt: now,
      endsAt: isFlowtime
        ? now + Math.max(0, MAX_SESSION_SECONDS * 1000 - state.accumulatedFocusMs)
        : now + remainingMs,
    };
  }
  if (state.phase === 'paused-break') {
    const remainingMs = Math.max(0, state.plannedDurationSec * 1000 - state.accumulatedBreakMs);
    return {
      ...state,
      phase: 'break',
      segmentStartedAt: now,
      endsAt: now + remainingMs,
    };
  }
  return state;
}

function buildSessionFromState(
  state: TimerState,
  focusSeconds: number,
  endedAt: number
): StudySession | null {
  if (!state.sessionId || state.startedAt === null || !state.localDate) return null;
  const clamped = Math.min(MAX_SESSION_SECONDS, Math.floor(focusSeconds));
  if (clamped < MIN_SAVE_SESSION_SECONDS) return null;
  return {
    id: state.sessionId,
    startedAt: state.startedAt,
    endedAt: Math.max(state.startedAt, endedAt),
    localDate: state.localDate,
    focusSeconds: clamped,
    technique: state.technique,
    topic: state.topic.trim().slice(0, 80),
  };
}

export interface TimerTransitionResult {
  state: TimerState;
  completedSession: StudySession | null;
  event: 'none' | 'focus_complete' | 'break_complete';
}

/**
 * Reconciles timer state against current timestamp `now`.
 * If a countdown (or flowtime 4h limit) ended while the tab was closed/backgrounded,
 * completes it exactly once using the planned `endsAt` timestamp.
 */
export function reconcileTimer(
  state: TimerState,
  custom: CustomDurationSettings,
  now: number
): TimerTransitionResult {
  if (state.phase === 'focus' && state.endsAt !== null && now >= state.endsAt) {
    const completedAt = state.endsAt;
    const focusSeconds =
      state.technique === 'flowtime'
        ? MAX_SESSION_SECONDS
        : state.plannedDurationSec;
    const completedSession = buildSessionFromState(state, focusSeconds, completedAt);
    const { seconds: breakSec, isLong } = getBreakDurationSeconds(
      state.technique,
      custom,
      state.currentRound,
      focusSeconds
    );
    const suggestedBreakMinutes =
      state.technique === 'flowtime' ? Math.round(breakSec / 60) : undefined;

    const nextRound = state.currentRound >= state.totalRounds ? 1 : state.currentRound + 1;

    if (breakSec > 0) {
      return {
        state: {
          ...state,
          phase: 'break',
          sessionId: null,
          startedAt: null,
          localDate: null,
          segmentStartedAt: now,
          accumulatedFocusMs: 0,
          accumulatedBreakMs: 0,
          endsAt: now + breakSec * 1000,
          plannedDurationSec: breakSec,
          currentRound: nextRound,
          isLongBreak: isLong,
          completedNotice: {
            type: 'focus',
            focusSeconds,
            suggestedBreakMinutes,
            technique: state.technique,
            topic: state.topic,
            autoStopped: state.technique === 'flowtime',
          },
        },
        completedSession,
        event: 'focus_complete',
      };
    }

    return {
      state: {
        ...state,
        phase: 'idle',
        sessionId: null,
        startedAt: null,
        localDate: null,
        segmentStartedAt: null,
        accumulatedFocusMs: 0,
        accumulatedBreakMs: 0,
        endsAt: null,
        plannedDurationSec: getFocusDurationSeconds(state.technique, custom),
        currentRound: nextRound,
        isLongBreak: false,
        completedNotice: {
          type: 'focus',
          focusSeconds,
          technique: state.technique,
          topic: state.topic,
          autoStopped: state.technique === 'flowtime',
        },
      },
      completedSession,
      event: 'focus_complete',
    };
  }

  if (state.phase === 'break' && state.endsAt !== null && now >= state.endsAt) {
    return {
      state: {
        ...state,
        phase: 'idle',
        sessionId: null,
        startedAt: null,
        localDate: null,
        segmentStartedAt: null,
        accumulatedFocusMs: 0,
        accumulatedBreakMs: 0,
        endsAt: null,
        plannedDurationSec: getFocusDurationSeconds(state.technique, custom),
        isLongBreak: false,
        completedNotice: {
          type: 'break',
          technique: state.technique,
          topic: state.topic,
        },
      },
      completedSession: null,
      event: 'break_complete',
    };
  }

  return { state, completedSession: null, event: 'none' };
}

export function stopTimerEarly(
  state: TimerState,
  custom: CustomDurationSettings,
  now: number
): TimerTransitionResult {
  if (state.phase === 'focus' || state.phase === 'paused-focus') {
    const runningMs =
      state.phase === 'focus' && state.segmentStartedAt !== null
        ? Math.max(0, now - state.segmentStartedAt)
        : 0;
    const totalFocusSec = Math.floor((state.accumulatedFocusMs + runningMs) / 1000);
    const clampedSec = Math.min(MAX_SESSION_SECONDS, totalFocusSec);
    const completedSession = buildSessionFromState(state, clampedSec, now);
    const isFlowtime = state.technique === 'flowtime';
    const suggestedBreakMinutes =
      isFlowtime && completedSession
        ? Math.max(1, Math.round(clampedSec / 60 / 5))
        : undefined;

    return {
      state: {
        ...state,
        phase: 'idle',
        sessionId: null,
        startedAt: null,
        localDate: null,
        segmentStartedAt: null,
        accumulatedFocusMs: 0,
        accumulatedBreakMs: 0,
        endsAt: null,
        plannedDurationSec: getFocusDurationSeconds(state.technique, custom),
        isLongBreak: false,
        completedNotice: completedSession
          ? {
              type: 'focus',
              focusSeconds: completedSession.focusSeconds,
              suggestedBreakMinutes,
              technique: state.technique,
              topic: state.topic,
            }
          : null,
      },
      completedSession,
      event: completedSession ? 'focus_complete' : 'none',
    };
  }

  // Skipping break returns to idle so user presses Start for next focus block
  return skipBreak(state, custom);
}

export function skipBreak(
  state: TimerState,
  custom: CustomDurationSettings
): TimerTransitionResult {
  return {
    state: {
      ...state,
      phase: 'idle',
      sessionId: null,
      startedAt: null,
      localDate: null,
      segmentStartedAt: null,
      accumulatedFocusMs: 0,
      accumulatedBreakMs: 0,
      endsAt: null,
      plannedDurationSec: getFocusDurationSeconds(state.technique, custom),
      isLongBreak: false,
      completedNotice: null,
    },
    completedSession: null,
    event: 'none',
  };
}

export function getTimerAlarmKey(state: TimerState): string | null {
  if ((state.phase !== 'focus' && state.phase !== 'break') || state.endsAt === null) {
    return null;
  }
  const base = state.phase === 'focus' ? state.sessionId || 'focus' : 'break';
  return `${state.phase}-${base}-${state.endsAt}`;
}

export function computeTimerDisplay(
  state: TimerState,
  custom: CustomDurationSettings,
  now: number
): {
  displaySeconds: number;
  progress: number; // 0..1
  isFlowtimeCountUp: boolean;
} {
  if (state.phase === 'idle') {
    if (state.technique === 'flowtime') {
      return { displaySeconds: 0, progress: 0, isFlowtimeCountUp: true };
    }
    return {
      displaySeconds: getFocusDurationSeconds(state.technique, custom),
      progress: 0,
      isFlowtimeCountUp: false,
    };
  }

  if (state.phase === 'focus' || state.phase === 'paused-focus') {
    const runningMs =
      state.phase === 'focus' && state.segmentStartedAt !== null
        ? Math.max(0, now - state.segmentStartedAt)
        : 0;
    const elapsedMs = state.accumulatedFocusMs + runningMs;

    if (state.technique === 'flowtime') {
      const elapsedSec = Math.min(MAX_SESSION_SECONDS, Math.floor(elapsedMs / 1000));
      // Progress fills softly over a 60-minute visual cycle
      const progress = Math.min(1, (elapsedSec % 3600) / 3600);
      return { displaySeconds: elapsedSec, progress, isFlowtimeCountUp: true };
    }

    const plannedMs = Math.max(1000, state.plannedDurationSec * 1000);
    const remainingMs =
      state.phase === 'focus' && state.endsAt !== null
        ? Math.max(0, state.endsAt - now)
        : Math.max(0, plannedMs - elapsedMs);
    const displayElapsedMs = Math.max(0, plannedMs - remainingMs);
    return {
      displaySeconds: Math.ceil(remainingMs / 1000),
      progress: Math.min(1, Math.max(0, displayElapsedMs / plannedMs)),
      isFlowtimeCountUp: false,
    };
  }

  // Break or paused break
  const runningMs =
    state.phase === 'break' && state.segmentStartedAt !== null
      ? Math.max(0, now - state.segmentStartedAt)
      : 0;
  const elapsedMs = state.accumulatedBreakMs + runningMs;
  const plannedMs = Math.max(1000, state.plannedDurationSec * 1000);
  const remainingMs =
    state.phase === 'break' && state.endsAt !== null
      ? Math.max(0, state.endsAt - now)
      : Math.max(0, plannedMs - elapsedMs);
  const displayElapsedMs = Math.max(0, plannedMs - remainingMs);
  return {
    displaySeconds: Math.ceil(remainingMs / 1000),
    progress: Math.min(1, Math.max(0, displayElapsedMs / plannedMs)),
    isFlowtimeCountUp: false,
  };
}
