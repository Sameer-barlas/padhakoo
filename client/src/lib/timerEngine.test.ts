import { describe, expect, it } from 'vitest';
import { MAX_SESSION_SECONDS } from '@shared/constants';
import {
  computeTimerDisplay,
  createInitialTimerState,
  pauseTimer,
  reconcileTimer,
  resumeTimer,
  startFocusBlock,
  stopTimerEarly,
} from './timerEngine';
import { upsertSessionById } from './storage';

const custom = { focusMinutes: 40, breakMinutes: 10, rounds: 2 };

describe('timerEngine timestamp correctness', () => {
  it('completes once at planned endsAt after reload while closed', () => {
    const t0 = new Date(2026, 2, 10, 14, 0, 0).getTime();
    let state = createInitialTimerState('pomodoro');
    state = startFocusBlock(state, custom, t0, 'uuid-focus-1');

    // Simulate closing tab and returning 2 hours later
    const tLater = t0 + 120 * 60_000;
    const res = reconcileTimer(state, custom, tLater);
    expect(res.event).toBe('focus_complete');
    expect(res.completedSession).not.toBeNull();
    expect(res.completedSession?.id).toBe('uuid-focus-1');
    expect(res.completedSession?.focusSeconds).toBe(25 * 60);
    expect(res.completedSession?.endedAt).toBe(t0 + 25 * 60_000);
    expect(res.completedSession?.localDate).toBe('2026-03-10');

    // Reconciling again should NOT emit a duplicate session
    const second = reconcileTimer(res.state, custom, tLater + 1000);
    expect(second.completedSession).toBeNull();
  });

  it('excludes paused duration from counted focus time', () => {
    const t0 = new Date(2026, 2, 10, 14, 0, 0).getTime();
    let state = createInitialTimerState('easy');
    state = startFocusBlock(state, custom, t0, 'uuid-pause-1');

    // Focus 2 min, pause for 10 min, focus 1 min, stop early
    state = pauseTimer(state, t0 + 2 * 60_000);
    state = resumeTimer(state, t0 + 12 * 60_000);
    const stopRes = stopTimerEarly(state, custom, t0 + 13 * 60_000);

    expect(stopRes.completedSession?.focusSeconds).toBe(3 * 60);
  });

  it('does not save early stops under 1 minute', () => {
    const t0 = new Date(2026, 2, 10, 14, 0, 0).getTime();
    let state = createInitialTimerState('pomodoro');
    state = startFocusBlock(state, custom, t0, 'uuid-short-1');
    const stopRes = stopTimerEarly(state, custom, t0 + 45_000);
    expect(stopRes.completedSession).toBeNull();
    expect(stopRes.state.phase).toBe('idle');
  });

  it('counts up in flowtime, suggests break = focus/5, and auto-stops at 4 hours', () => {
    const t0 = new Date(2026, 2, 10, 9, 0, 0).getTime();
    let state = createInitialTimerState('flowtime');
    state = startFocusBlock(state, custom, t0, 'uuid-flow-1');

    const disp = computeTimerDisplay(state, custom, t0 + 50 * 60_000);
    expect(disp.isFlowtimeCountUp).toBe(true);
    expect(disp.displaySeconds).toBe(50 * 60);

    const earlyStop = stopTimerEarly(state, custom, t0 + 50 * 60_000);
    expect(earlyStop.completedSession?.focusSeconds).toBe(50 * 60);
    expect(earlyStop.state.completedNotice?.suggestedBreakMinutes).toBe(10);

    const autoStop = reconcileTimer(state, custom, t0 + 5 * 3600_000);
    expect(autoStop.completedSession?.focusSeconds).toBe(MAX_SESSION_SECONDS);
    expect(autoStop.state.completedNotice?.autoStopped).toBe(true);
  });

  it('upserts sessions idempotently by id', () => {
    const s = {
      id: 'same-id-1234',
      startedAt: 1000,
      endedAt: 2000,
      localDate: '2026-03-10',
      focusSeconds: 600,
      technique: 'pomodoro' as const,
      topic: 'Algebra',
    };
    const once = upsertSessionById([], s);
    const twice = upsertSessionById(once, s);
    expect(twice).toHaveLength(1);
  });
});
