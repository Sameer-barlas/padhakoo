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

  it('picks dramatic risk bird and alert mood when streak is at risk', () => {
    const copy = getPadhakooReminderCopy('09:00', 'Ali', {
      dateKey: '2026-12-26',
      isAtRisk: true,
      streak: 7,
      remainingMinutes: 25,
    });
    expect(copy.mood).toBe('alert');
    expect(copy.bird).toBe('dramatic');
    expect(copy.fireTier).toBe('risk');
    expect(copy.body).toContain('Ali');
  });

  it('returns rich bird cutout, animation, and fire tier for all 4 daily slots', () => {
    for (const slot of ['00:00', '06:00', '09:00', '11:00']) {
      const copy = getPadhakooReminderCopy(slot, 'Ali', { dateKey: '2026-12-26' });
      expect(copy.bird).toBeTruthy();
      expect(copy.animation).toBeTruthy();
      expect(copy.fireTier).toBeTruthy();
      expect(copy.comicEffect).toBeTruthy();
      expect(copy.title.length).toBeGreaterThan(5);
    }
  });

  it('celebrates bonus and goal completion with 4D super flame and party bird', () => {
    const bonus = getCurrentMascotMessage('Ali', {
      todayMinutes: 75,
      dailyGoalMinutes: 60,
      todayBonusMinutes: 15,
      isAtRisk: false,
      streak: 4,
    });
    expect(bonus.mood).toBe('cheer');
    expect(bonus.bird).toBe('party');
    expect(bonus.fireTier).toBe('super');
    expect(bonus.badgeLabel).toBe('BONUS RAIN');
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
