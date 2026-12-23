import {
  MIN_COUNTED_SECONDS,
  diffLocalDays,
} from './constants';

export type StreakStatus = 'done_today' | 'active' | 'at_risk' | 'broken' | 'none';

export interface StreakResult {
  streak: number;
  daysSinceLast: number | null; // null if no counted day ever
  status: StreakStatus;
  countedDates: string[]; // sorted ascending unique YYYY-MM-DD
  longestStreak: number;
}

export interface PlantStage {
  emoji: string;
  label: string;
  nextMilestone: number | null;
}

/**
 * Pure streak calculation derived strictly from sessions.
 * - A day counts when its total focus is >= 15 minutes (900 seconds).
 * - Gap of 1 missed day (diff === 2 between consecutive counted days) keeps the chain.
 * - Two missed days in a row (diff >= 3) break the chain.
 * - With d = days since last counted day:
 *     d = 0 -> done_today
 *     d = 1 -> active (study today to grow it)
 *     d = 2 -> at_risk (warning; streak still alive!)
 *     d >= 3 -> broken (streak is 0)
 */
export function calculateStreakFromTotals(
  secondsByDate: Map<string, number>,
  today: string
): StreakResult {
  const countedDates = Array.from(secondsByDate.entries())
    .filter(([dateStr, secs]) => secs >= MIN_COUNTED_SECONDS && dateStr <= today)
    .map(([dateStr]) => dateStr)
    .sort();

  if (countedDates.length === 0) {
    return {
      streak: 0,
      daysSinceLast: null,
      status: 'none',
      countedDates: [],
      longestStreak: 0,
    };
  }

  // Compute longest chain across all history
  let longest = 1;
  let running = 1;
  for (let i = 1; i < countedDates.length; i++) {
    const gap = diffLocalDays(countedDates[i], countedDates[i - 1]);
    if (gap <= 2) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 1;
    }
  }

  const lastDate = countedDates[countedDates.length - 1];
  const d = diffLocalDays(today, lastDate);

  if (d >= 3) {
    return {
      streak: 0,
      daysSinceLast: d,
      status: 'broken',
      countedDates,
      longestStreak: longest,
    };
  }

  // Walk backwards from lastDate counting consecutive chain where gaps <= 2 days
  let current = 1;
  for (let i = countedDates.length - 2; i >= 0; i--) {
    const gap = diffLocalDays(countedDates[i + 1], countedDates[i]);
    if (gap <= 2) {
      current += 1;
    } else {
      break;
    }
  }

  const status: StreakStatus =
    d === 0 ? 'done_today' : d === 1 ? 'active' : 'at_risk';

  return {
    streak: current,
    daysSinceLast: d,
    status,
    countedDates,
    longestStreak: Math.max(longest, current),
  };
}

export function getPlantStage(streak: number): PlantStage {
  if (streak >= 30) {
    return { emoji: '🌳', label: 'Flourishing tree', nextMilestone: null };
  }
  if (streak >= 7) {
    return { emoji: '🌿', label: 'Growing plant', nextMilestone: 30 };
  }
  if (streak >= 1) {
    return { emoji: '🌱', label: 'Fresh sprout', nextMilestone: 7 };
  }
  return { emoji: '🌰', label: 'Ready seed', nextMilestone: 1 };
}
