import {
  DEFAULT_DAILY_GOAL_MINUTES,
  MIN_COUNTED_SECONDS,
  MIN_SIMPLE_DAILY_GOAL_MINUTES,
  PLAN_LEVEL_ORDER,
  PLAN_WEEK_RECOMMENDATIONS,
  REVIEW_INTERVALS_DAYS,
} from '@shared/constants';
import {
  calculateStreakFromTotals,
  getPlantStage,
  type PlantStage,
  type StreakResult,
} from '@shared/streak';
import type { Plan, PlanLevel, ReviewItem, StudySession, TechniqueId } from '@shared/types';
import {
  addLocalDays,
  addMonths,
  diffLocalDays,
  formatMonthDay,
  formatMonthLabel,
  formatShortWeekday,
  getMondayOfWeek,
  getMonthKey,
} from './dates';

export type ChartGranularity = 'day' | 'week' | 'month';

export interface ChartPoint {
  key: string;
  label: string;
  minutes: number;
  hours: number;
  isCurrent: boolean;
}

export interface BadgeInfo {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progress: string;
}

export interface PlanDayCell {
  dayNumber: number; // 1..plan.durationDays
  date: string;
  weekIndex: number; // 0..3
  targetMinutes: number;
  focusedMinutes: number;
  bonusMinutes: number;
  status: 'bonus' | 'done' | 'missed' | 'today' | 'upcoming';
  recommendedTechnique: TechniqueId;
}

export interface StudyStatsSummary {
  secondsByDate: Map<string, number>;
  todaySeconds: number;
  todayMinutes: number;
  todayBonusMinutes: number;
  totalBonusMinutes: number;
  weekSeconds: number;
  monthSeconds: number;
  allTimeSeconds: number;
  totalMinutes: number;
  totalHours: number;
  baseXp: number;
  bonusXp: number;
  xp: number;
  streak: StreakResult;
  plant: PlantStage;
  dailyGoalMinutes: number;
  dailyGoalProgress: number; // 0..1
  dailyGoalReached: boolean;
  dailyMinimumMet: boolean; // >= 25 min simple daily goal
  badges: BadgeInfo[];
}

export function groupSecondsByLocalDate(sessions: StudySession[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of sessions) {
    if (!s || typeof s.focusSeconds !== 'number' || s.focusSeconds <= 0) continue;
    const prev = map.get(s.localDate) ?? 0;
    map.set(s.localDate, prev + s.focusSeconds);
  }
  return map;
}

export function getPlanDurationDays(plan: Plan | null): number {
  if (!plan) return 30;
  const raw = typeof plan.durationDays === 'number' ? plan.durationDays : 30;
  return Math.max(1, Math.min(365, Math.round(raw)));
}

export function getPlanDayNumber(plan: Plan, today: string): number {
  return diffLocalDays(today, plan.startDate) + 1;
}

export function getPhaseIndexForDay(dayNumber: number, durationDays: number): number {
  if (dayNumber <= 1) return 0;
  if (durationDays <= 7) return 0;
  if (durationDays <= 30) {
    return Math.min(3, Math.floor((dayNumber - 1) / 7));
  }
  const progress = (dayNumber - 1) / Math.max(1, durationDays);
  return Math.min(3, Math.floor(progress * 4));
}

export function getDailyGoalMinutes(plan: Plan | null, dateStr: string): number {
  if (!plan) return DEFAULT_DAILY_GOAL_MINUTES;
  const durationDays = getPlanDurationDays(plan);
  const dayNumber = getPlanDayNumber(plan, dateStr);
  if (dayNumber < 1) return plan.weeklyTargets[0];
  const weekIdx = getPhaseIndexForDay(dayNumber, durationDays);
  return plan.weeklyTargets[weekIdx] ?? DEFAULT_DAILY_GOAL_MINUTES;
}

export function getBonusMinutes(focusedMinutes: number, targetMinutes: number): number {
  if (targetMinutes <= 0) return 0;
  return Math.max(0, focusedMinutes - targetMinutes);
}

export function getNextPlanLevel(level: PlanLevel): PlanLevel | null {
  const idx = PLAN_LEVEL_ORDER.indexOf(level);
  if (idx === -1 || idx >= PLAN_LEVEL_ORDER.length - 1) return null;
  return PLAN_LEVEL_ORDER[idx + 1];
}

export function buildPlanGrid(
  plan: Plan,
  secondsByDate: Map<string, number>,
  today: string
): PlanDayCell[] {
  const durationDays = getPlanDurationDays(plan);
  const cells: PlanDayCell[] = [];
  for (let i = 0; i < durationDays; i++) {
    const dayNumber = i + 1;
    const date = addLocalDays(plan.startDate, i);
    const weekIndex = getPhaseIndexForDay(dayNumber, durationDays);
    const targetMinutes = plan.weeklyTargets[weekIndex];
    const focusedMinutes = Math.floor((secondsByDate.get(date) ?? 0) / 60);
    const bonusMinutes = getBonusMinutes(focusedMinutes, targetMinutes);

    let status: PlanDayCell['status'];
    if (date === today) {
      status = bonusMinutes > 0 ? 'bonus' : focusedMinutes >= targetMinutes ? 'done' : 'today';
    } else if (date > today) {
      status = 'upcoming';
    } else {
      status = bonusMinutes > 0 ? 'bonus' : focusedMinutes >= targetMinutes ? 'done' : 'missed';
    }

    cells.push({
      dayNumber,
      date,
      weekIndex,
      targetMinutes,
      focusedMinutes,
      bonusMinutes,
      status,
      recommendedTechnique: PLAN_WEEK_RECOMMENDATIONS[plan.level][weekIndex],
    });
  }
  return cells;
}

export function computeBadges(
  sessions: StudySession[],
  longestStreak: number,
  totalMinutes: number,
  totalBonusMinutes: number
): BadgeInfo[] {
  const hasSession = sessions.length > 0;
  const totalHours = totalMinutes / 60;

  return [
    {
      id: 'first-session',
      title: 'First Step',
      description: 'Complete your first study session',
      earned: hasSession,
      progress: hasSession ? 'Unlocked' : '0 / 1 session',
    },
    {
      id: 'streak-3',
      title: '3-Day Spark',
      description: 'Reach a 3-day study streak',
      earned: longestStreak >= 3,
      progress: `${Math.min(longestStreak, 3)} / 3 days`,
    },
    {
      id: 'streak-7',
      title: '7-Day Rhythm',
      description: 'Reach a 7-day study streak',
      earned: longestStreak >= 7,
      progress: `${Math.min(longestStreak, 7)} / 7 days`,
    },
    {
      id: 'streak-30',
      title: '30-Day Habit',
      description: 'Reach a 30-day study streak',
      earned: longestStreak >= 30,
      progress: `${Math.min(longestStreak, 30)} / 30 days`,
    },
    {
      id: 'bonus-60',
      title: 'Bonus Flyer',
      description: 'Earn 60 bonus minutes beyond daily goals',
      earned: totalBonusMinutes >= 60,
      progress: `${Math.min(totalBonusMinutes, 60)} / 60 bonus m`,
    },
    {
      id: 'hours-10',
      title: '10 Hours',
      description: 'Focus for 10 total hours',
      earned: totalHours >= 10,
      progress: `${Math.min(totalHours, 10).toFixed(1)} / 10h`,
    },
    {
      id: 'hours-50',
      title: '50 Hours',
      description: 'Focus for 50 total hours',
      earned: totalHours >= 50,
      progress: `${Math.min(totalHours, 50).toFixed(1)} / 50h`,
    },
    {
      id: 'hours-100',
      title: '100 Hours',
      description: 'Focus for 100 total hours',
      earned: totalHours >= 100,
      progress: `${Math.min(totalHours, 100).toFixed(1)} / 100h`,
    },
  ];
}

export function computeStats(
  sessions: StudySession[],
  plan: Plan | null,
  today: string
): StudyStatsSummary {
  const secondsByDate = groupSecondsByLocalDate(sessions);
  const weekStart = getMondayOfWeek(today);
  const monthKey = getMonthKey(today);

  let weekSeconds = 0;
  let monthSeconds = 0;
  let allTimeSeconds = 0;
  let totalBonusMinutes = 0;

  for (const [dateStr, secs] of secondsByDate.entries()) {
    allTimeSeconds += secs;
    const minsForDay = Math.floor(secs / 60);
    const targetForDay = getDailyGoalMinutes(plan, dateStr);
    totalBonusMinutes += getBonusMinutes(minsForDay, targetForDay);

    if (dateStr >= weekStart && dateStr <= today) {
      weekSeconds += secs;
    }
    if (getMonthKey(dateStr) === monthKey && dateStr <= today) {
      monthSeconds += secs;
    }
  }

  const todaySeconds = secondsByDate.get(today) ?? 0;
  const todayMinutes = Math.floor(todaySeconds / 60);
  const totalMinutes = Math.floor(allTimeSeconds / 60);
  const totalHours = allTimeSeconds / 3600;
  const baseXp = totalMinutes;
  const bonusXp = totalBonusMinutes;
  const xp = baseXp + bonusXp;

  const streak = calculateStreakFromTotals(secondsByDate, today);
  const plant = getPlantStage(streak.streak);
  const dailyGoalMinutes = getDailyGoalMinutes(plan, today);
  const todayBonusMinutes = getBonusMinutes(todayMinutes, dailyGoalMinutes);
  const dailyGoalProgress = dailyGoalMinutes > 0
    ? Math.min(1, todayMinutes / dailyGoalMinutes)
    : 0;
  const dailyGoalReached = todayMinutes >= dailyGoalMinutes;
  const dailyMinimumMet = todayMinutes >= MIN_SIMPLE_DAILY_GOAL_MINUTES;

  const badges = computeBadges(sessions, streak.longestStreak, totalMinutes, totalBonusMinutes);

  return {
    secondsByDate,
    todaySeconds,
    todayMinutes,
    todayBonusMinutes,
    totalBonusMinutes,
    weekSeconds,
    monthSeconds,
    allTimeSeconds,
    totalMinutes,
    totalHours,
    baseXp,
    bonusXp,
    xp,
    streak,
    plant,
    dailyGoalMinutes,
    dailyGoalProgress,
    dailyGoalReached,
    dailyMinimumMet,
    badges,
  };
}

export function buildChartSeries(
  secondsByDate: Map<string, number>,
  granularity: ChartGranularity,
  today: string
): ChartPoint[] {
  if (granularity === 'day') {
    const points: ChartPoint[] = [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = addLocalDays(today, -i);
      const secs = secondsByDate.get(dateStr) ?? 0;
      const mins = Math.round(secs / 60);
      points.push({
        key: dateStr,
        label: i === 0 ? 'Today' : formatShortWeekday(dateStr),
        minutes: mins,
        hours: Number((secs / 3600).toFixed(2)),
        isCurrent: i === 0,
      });
    }
    return points;
  }

  if (granularity === 'week') {
    const currentMonday = getMondayOfWeek(today);
    const points: ChartPoint[] = [];
    for (let i = 7; i >= 0; i--) {
      const monday = addLocalDays(currentMonday, -i * 7);
      const sunday = addLocalDays(monday, 6);
      let secs = 0;
      for (const [d, s] of secondsByDate.entries()) {
        if (d >= monday && d <= sunday) secs += s;
      }
      const mins = Math.round(secs / 60);
      points.push({
        key: monday,
        label: i === 0 ? 'This wk' : formatMonthDay(monday),
        minutes: mins,
        hours: Number((secs / 3600).toFixed(2)),
        isCurrent: i === 0,
      });
    }
    return points;
  }

  const currentMonth = getMonthKey(today);
  const points: ChartPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const mk = addMonths(currentMonth, -i);
    let secs = 0;
    for (const [d, s] of secondsByDate.entries()) {
      if (getMonthKey(d) === mk) secs += s;
    }
    const mins = Math.round(secs / 60);
    points.push({
      key: mk,
      label: formatMonthLabel(mk),
      minutes: mins,
      hours: Number((secs / 3600).toFixed(2)),
      isCurrent: i === 0,
    });
  }
  return points;
}

export function getDueReviews(reviews: ReviewItem[], today: string): ReviewItem[] {
  return reviews
    .filter((r) => !r.deleted && !r.completed && r.dueDate <= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function getActiveReviews(reviews: ReviewItem[]): ReviewItem[] {
  return reviews
    .filter((r) => !r.deleted && !r.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function advanceReviewItem(
  item: ReviewItem,
  completionDate: string,
  now = Date.now()
): ReviewItem {
  const nextStage = item.stage + 1;
  if (nextStage >= REVIEW_INTERVALS_DAYS.length) {
    return {
      ...item,
      stage: REVIEW_INTERVALS_DAYS.length - 1,
      completed: true,
      updatedAt: now,
    };
  }
  const intervalDays = REVIEW_INTERVALS_DAYS[nextStage];
  return {
    ...item,
    stage: nextStage,
    dueDate: addLocalDays(completionDate, intervalDays),
    completed: false,
    updatedAt: now,
  };
}

export function createReviewItem(
  id: string,
  topic: string,
  today: string,
  now = Date.now()
): ReviewItem {
  return {
    id,
    topic: topic.trim(),
    stage: 0,
    dueDate: addLocalDays(today, REVIEW_INTERVALS_DAYS[0]),
    completed: false,
    updatedAt: now,
    deleted: false,
  };
}

export function getCountedDayProgressText(todaySeconds: number): string {
  const remainingMin = Math.max(0, Math.ceil((MIN_SIMPLE_DAILY_GOAL_MINUTES * 60 - todaySeconds) / 60));
  if (todaySeconds >= MIN_SIMPLE_DAILY_GOAL_MINUTES * 60) {
    return 'Daily 25-min minimum done!';
  }
  if (todaySeconds >= MIN_COUNTED_SECONDS) {
    return `Streak counted · ${remainingMin} min more for 25-min daily minimum.`;
  }
  const streakRem = Math.max(0, Math.ceil((MIN_COUNTED_SECONDS - todaySeconds) / 60));
  return `${streakRem} min for streak · ${remainingMin} min for today's 25-min minimum.`;
}
