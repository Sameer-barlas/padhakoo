import { describe, expect, it } from 'vitest';
import { formatReminderSlotLabel, getPadhakooReminderCopy } from '@shared/constants';
import {
  getActiveReminderSlot,
  getCurrentMascotMessage,
  getNextReminderSlotLabel,
} from './reminders';

describe('Padhakoo reminders & mascot moods', () => {
  it('matches active reminder slot inside 120-minute window', () => {
    const slots = ['00:00', '06:00', '09:00', '11:00'];
    expect(getActiveReminderSlot(slots, new Date(2026, 11, 26, 9, 15))).toBe('09:00');
    expect(getActiveReminderSlot(slots, new Date(2026, 11, 26, 10, 59))).toBe('09:00');
    expect(getActiveReminderSlot(slots, new Date(2026, 11, 26, 11, 5))).toBe('11:00');
    expect(getActiveReminderSlot(slots, new Date(2026, 11, 26, 15, 0))).toBeNull();
  });

  it('picks dramatic alert mood when streak is at risk', () => {
    const copy = getPadhakooReminderCopy('09:00', 'Ali', {
      isAtRisk: true,
      streak: 7,
      remainingMinutes: 25,
    });
    expect(copy.mood).toBe('alert');
    expect(copy.badgeLabel).toBe('STREAK ALERT');
    expect(copy.title).toContain('7-day streak');
    expect(copy.ctaLabel).toContain('7-day streak');
  });

  it('uses distinct moods for midnight, morning, and late-morning check-ins', () => {
    expect(getPadhakooReminderCopy('00:00', 'Ali').mood).toBe('focus');
    expect(getPadhakooReminderCopy('06:00', 'Ali').mood).toBe('cheer');
    expect(getPadhakooReminderCopy('09:00', 'Ali').mood).toBe('alert');
    expect(getPadhakooReminderCopy('11:00', 'Ali').mood).toBe('alert');
  });

  it('celebrates bonus and goal completion with cheer mood', () => {
    const bonus = getCurrentMascotMessage('Ali', {
      todayMinutes: 75,
      dailyGoalMinutes: 60,
      todayBonusMinutes: 15,
      isAtRisk: false,
      streak: 4,
    });
    expect(bonus.mood).toBe('cheer');
    expect(bonus.badgeLabel).toBe('BONUS FLIGHT');
  });

  it('formats slot labels and next slot countdowns', () => {
    expect(formatReminderSlotLabel('00:00')).toBe('12:00 AM');
    expect(formatReminderSlotLabel('18:30')).toBe('6:30 PM');
    expect(getNextReminderSlotLabel(['00:00', '06:00', '09:00', '11:00'], new Date(2026, 11, 26, 8, 30))).toBe(
      '9:00 AM (in 30m)'
    );
    expect(getNextReminderSlotLabel(['00:00', '06:00', '09:00', '11:00'], new Date(2026, 11, 26, 12, 0))).toBe(
      '12:00 AM (tomorrow)'
    );
  });
});
