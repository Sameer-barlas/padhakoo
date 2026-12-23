import {
  DEFAULT_REMINDER_SLOTS,
  SENT_REMINDERS_KEY,
  getHudHudReminderCopy,
  type MascotReminderCopy,
} from '@shared/constants';
import { getLocalDateKey } from './dates';

/** Returns the active slot key (e.g. "09:00") if current local time is within 90 minutes after that slot. */
export function getActiveReminderSlot(
  slots: string[],
  now: Date = new Date(),
  windowMinutes = 90
): string | null {
  const effectiveSlots = slots.length > 0 ? slots : [...DEFAULT_REMINDER_SLOTS];
  const minutesNow = now.getHours() * 60 + now.getMinutes();

  for (const slot of effectiveSlots) {
    if (!/^\d{2}:\d{2}$/.test(slot)) continue;
    const [h, m] = slot.split(':').map(Number);
    const slotMin = h * 60 + m;
    const diff = minutesNow - slotMin;
    if (diff >= 0 && diff < windowMinutes) {
      return slot;
    }
  }
  return null;
}

/** Picks the nearest upcoming or most recent Hud Hud message to display on Home. */
export function getCurrentMascotMessage(
  userName: string,
  options: {
    now?: Date;
    todayMinutes: number;
    dailyGoalMinutes: number;
    todayBonusMinutes: number;
    isAtRisk: boolean;
    streak: number;
  }
): MascotReminderCopy {
  const now = options.now ?? new Date();
  const h = now.getHours();

  if (options.todayBonusMinutes > 0) {
    return {
      title: `Bonus unlocked: +${options.todayBonusMinutes} min!`,
      body: `Amazing flying, ${userName}! You passed your ${options.dailyGoalMinutes}-min target and earned +${options.todayBonusMinutes} bonus XP.`,
      shortLine: `Bonus unlocked! +${options.todayBonusMinutes} min beyond today's target (+${options.todayBonusMinutes} bonus XP).`,
    };
  }

  if (options.todayMinutes >= options.dailyGoalMinutes) {
    return {
      title: "Today's goal complete!",
      body: `Woohoo, ${userName}! Every extra minute now counts as bonus time and double XP.`,
      shortLine: 'Goal complete! Keep going if you feel fresh to earn bonus minutes.',
    };
  }

  if (options.todayMinutes >= 25) {
    const rem = Math.max(1, options.dailyGoalMinutes - options.todayMinutes);
    return {
      title: '25-min minimum done!',
      body: `Awesome start, ${userName}! Only ${rem} min left to reach today's full target.`,
      shortLine: `Daily 25-min win complete! Just ${rem} min more for today's full target.`,
    };
  }

  const slot = h < 6 ? '00:00' : h < 9 ? '06:00' : h < 11 ? '09:00' : '11:00';
  return getHudHudReminderCopy(slot, userName, {
    isAtRisk: options.isAtRisk,
    streak: options.streak,
    remainingMinutes: Math.max(1, 25 - options.todayMinutes),
  });
}

export function hasLocalSlotBeenSent(dateStr: string, slot: string): boolean {
  try {
    const raw = window.localStorage.getItem(SENT_REMINDERS_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, boolean>;
    return Boolean(map[`${dateStr}:${slot}`]);
  } catch {
    return false;
  }
}

export function markLocalSlotSent(dateStr: string, slot: string): void {
  try {
    const raw = window.localStorage.getItem(SENT_REMINDERS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    // Keep only today's keys to avoid growing storage
    const pruned: Record<string, boolean> = {};
    for (const k of Object.keys(map)) {
      if (k.startsWith(`${dateStr}:`)) pruned[k] = map[k];
    }
    pruned[`${dateStr}:${slot}`] = true;
    window.localStorage.setItem(SENT_REMINDERS_KEY, JSON.stringify(pruned));
  } catch {
    // Ignore storage errors
  }
}

export function getNextReminderSlotLabel(slots: string[], now: Date = new Date()): string {
  const effective = (slots.length > 0 ? slots : [...DEFAULT_REMINDER_SLOTS]).slice().sort();
  const curMin = now.getHours() * 60 + now.getMinutes();
  for (const s of effective) {
    const [h, m] = s.split(':').map(Number);
    if (h * 60 + m > curMin) return s;
  }
  return `${effective[0]} (tomorrow)`;
}

export { getLocalDateKey };
