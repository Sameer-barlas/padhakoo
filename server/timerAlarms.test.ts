import { describe, expect, it } from 'vitest';
import {
  buildTimerNotificationCopy,
  buildTimerPushPayload,
  hashSecretToken,
} from './timerAlarms';

describe('server timerAlarms payload and copy', () => {
  it('builds motivating focus completion notification with topic and break info', () => {
    const copy = buildTimerNotificationCopy({
      phase: 'focus',
      technique: 'pomodoro',
      topic: 'Organic chemistry notes',
      plannedDurationSec: 25 * 60,
      hasBreakAfter: true,
      breakMinutes: 5,
    });
    expect(copy.title).toContain('25 min');
    expect(copy.body).toContain('Organic chemistry notes');
    expect(copy.body).toContain('5-min break');
    expect(copy.ctaLabel).toBe('Start break');
  });

  it('handles zero-break custom focus completion cleanly', () => {
    const copy = buildTimerNotificationCopy({
      phase: 'focus',
      technique: 'custom',
      plannedDurationSec: 40 * 60,
      hasBreakAfter: false,
      breakMinutes: 0,
    });
    expect(copy.title).toContain('40 min');
    expect(copy.ctaLabel).toBe('Open timer');
    expect(copy.body).not.toContain('0-min break');
  });

  it('builds flowtime 4-hour auto-stop copy', () => {
    const copy = buildTimerNotificationCopy({
      phase: 'focus',
      technique: 'flowtime',
      topic: 'Revision',
      plannedDurationSec: 4 * 3600,
    });
    expect(copy.title).toContain('4 hours');
    expect(copy.body).toContain('Revision');
  });

  it('builds break and long break completion notifications', () => {
    const shortBreak = buildTimerNotificationCopy({
      phase: 'break',
      technique: 'pomodoro',
      plannedDurationSec: 5 * 60,
      isLongBreak: false,
    });
    expect(shortBreak.title).toContain('Break finished');
    expect(shortBreak.ctaLabel).toBe('Start focus');

    const longBreak = buildTimerNotificationCopy({
      phase: 'break',
      technique: 'pomodoro',
      plannedDurationSec: 15 * 60,
      isLongBreak: true,
    });
    expect(longBreak.title).toContain('Long break finished');
  });

  it('builds structured timer push payload with deterministic tag and kind', () => {
    const raw = buildTimerPushPayload({
      timerKey: 'focus-abc-123',
      phase: 'focus',
      technique: 'pomodoro',
      topic: 'Physics',
      plannedDurationSec: 1500,
      hasBreakAfter: true,
      breakMinutes: 5,
      endsAt: 1700000000000,
    });
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(parsed.kind).toBe('timer');
    expect(parsed.timerKey).toBe('focus-abc-123');
    expect(parsed.tag).toBe('padhakoo-timer-focus-abc-123');
    expect(parsed.url).toBe('/timer');
    expect(parsed.slot).toBe('timer-focus');
  });

  it('hashes cancel tokens deterministically without storing plaintext', () => {
    const hash1 = hashSecretToken('my-secret-token-12345');
    const hash2 = hashSecretToken('my-secret-token-12345');
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe('my-secret-token-12345');
    expect(hash1.length).toBe(64);
  });
});
