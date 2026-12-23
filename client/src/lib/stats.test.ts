import { describe, expect, it } from 'vitest';
import type { Plan, StudySession } from '@shared/types';
import { calculateStreakFromTotals, getPlantStage } from '@shared/streak';
import {
  advanceReviewItem,
  buildChartSeries,
  buildPlanGrid,
  computeStats,
  createReviewItem,
  getDailyGoalMinutes,
  getDueReviews,
  groupSecondsByLocalDate,
} from './stats';
import { addLocalDays, diffLocalDays, getMondayOfWeek } from './dates';
import { mergeReviewsByUpdatedAt, mergeSessionsById, pickWinner } from '@shared/merge';

function makeSession(id: string, localDate: string, minutes: number): StudySession {
  return {
    id,
    startedAt: Date.now(),
    endedAt: Date.now() + minutes * 60_000,
    localDate,
    focusSeconds: minutes * 60,
    technique: 'pomodoro',
    topic: '',
  };
}

describe('streak rules', () => {
  it('counts Mon + Wed (1 missed day) as streak 2', () => {
    const map = new Map<string, number>([
      ['2026-03-02', 15 * 60], // Mon
      ['2026-03-04', 20 * 60], // Wed
    ]);
    const res = calculateStreakFromTotals(map, '2026-03-04');
    expect(res.streak).toBe(2);
    expect(res.daysSinceLast).toBe(0);
    expect(res.status).toBe('done_today');
  });

  it('breaks chain on Mon + Thu (2 missed days), giving streak 1', () => {
    const map = new Map<string, number>([
      ['2026-03-02', 15 * 60], // Mon
      ['2026-03-05', 20 * 60], // Thu
    ]);
    const res = calculateStreakFromTotals(map, '2026-03-05');
    expect(res.streak).toBe(1);
    expect(res.longestStreak).toBe(1);
    expect(res.status).toBe('done_today');
  });

  it('keeps streak at risk when d = 2 (1 full day missed)', () => {
    const map = new Map<string, number>([
      ['2026-03-01', 25 * 60],
      ['2026-03-02', 25 * 60],
    ]);
    const res = calculateStreakFromTotals(map, '2026-03-04');
    expect(res.streak).toBe(2);
    expect(res.daysSinceLast).toBe(2);
    expect(res.status).toBe('at_risk');
  });

  it('resets streak to 0 when d = 3 (2 full days missed)', () => {
    const map = new Map<string, number>([
      ['2026-03-01', 25 * 60],
      ['2026-03-02', 25 * 60],
    ]);
    const res = calculateStreakFromTotals(map, '2026-03-05');
    expect(res.streak).toBe(0);
    expect(res.daysSinceLast).toBe(3);
    expect(res.status).toBe('broken');
    expect(res.longestStreak).toBe(2);
  });

  it('ignores days with less than 15 minutes total focus', () => {
    const map = new Map<string, number>([
      ['2026-03-02', 14 * 60 + 59],
      ['2026-03-03', 10 * 60],
    ]);
    const res = calculateStreakFromTotals(map, '2026-03-03');
    expect(res.streak).toBe(0);
    expect(res.status).toBe('none');
  });

  it('handles month and year boundaries accurately', () => {
    const map = new Map<string, number>([
      ['2025-12-30', 20 * 60],
      ['2025-12-31', 20 * 60],
      ['2026-01-02', 20 * 60], // skipped Jan 1 (gap of 2) -> keeps chain!
    ]);
    const res = calculateStreakFromTotals(map, '2026-01-03');
    expect(res.streak).toBe(3);
    expect(res.daysSinceLast).toBe(1);
    expect(res.status).toBe('active');

    const monthMap = new Map<string, number>([
      ['2026-02-27', 15 * 60],
      ['2026-03-01', 15 * 60],
    ]);
    expect(diffLocalDays('2026-03-01', '2026-02-27')).toBe(2);
    expect(calculateStreakFromTotals(monthMap, '2026-03-01').streak).toBe(2);
  });
});

describe('plant stages, XP, badges, and dates', () => {
  it('maps streaks to exact plant stages', () => {
    expect(getPlantStage(0).emoji).toBe('🌰');
    expect(getPlantStage(1).emoji).toBe('🌱');
    expect(getPlantStage(6).emoji).toBe('🌱');
    expect(getPlantStage(7).emoji).toBe('🌿');
    expect(getPlantStage(29).emoji).toBe('🌿');
    expect(getPlantStage(30).emoji).toBe('🌳');
    expect(getPlantStage(99).emoji).toBe('🌳');
  });

  it('computes Monday week start properly', () => {
    expect(getMondayOfWeek('2026-03-08')).toBe('2026-03-02'); // Sunday belongs to Mon Mar 2
    expect(getMondayOfWeek('2026-03-02')).toBe('2026-03-02'); // Monday is itself
    expect(getMondayOfWeek('2026-03-04')).toBe('2026-03-02'); // Wednesday
  });

  it('derives XP, bonus XP, totals, and badges strictly from sessions', () => {
    const sessions = [
      makeSession('11111111-1111-1111-1111-111111111111', '2026-03-02', 60),
      makeSession('22222222-2222-2222-2222-222222222222', '2026-03-03', 60 * 9 + 15),
    ];
    const stats = computeStats(sessions, null, '2026-03-03');
    expect(stats.baseXp).toBe(615);
    expect(stats.dailyGoalMinutes).toBe(25);
    expect(stats.todayBonusMinutes).toBe(530); // 555 - 25
    expect(stats.totalBonusMinutes).toBe(565); // (60-25) + (555-25)
    expect(stats.xp).toBe(615 + 565);
    expect(stats.dailyGoalReached).toBe(true);
    expect(stats.dailyMinimumMet).toBe(true);
    expect(stats.badges.find((b) => b.id === 'first-session')?.earned).toBe(true);
    expect(stats.badges.find((b) => b.id === 'bonus-60')?.earned).toBe(true);
    expect(stats.badges.find((b) => b.id === 'hours-10')?.earned).toBe(true);
    expect(stats.badges.find((b) => b.id === 'hours-50')?.earned).toBe(false);
  });

  it('builds chart series with expected bucket lengths', () => {
    const map = groupSecondsByLocalDate([makeSession('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2026-03-03', 30)]);
    expect(buildChartSeries(map, 'day', '2026-03-03')).toHaveLength(7);
    expect(buildChartSeries(map, 'week', '2026-03-03')).toHaveLength(8);
    expect(buildChartSeries(map, 'month', '2026-03-03')).toHaveLength(6);
  });
});

describe('custom duration plan, bonus tracking, and spaced repetition', () => {
  it('supports 60m target with 90m focused yielding +30m bonus and custom durationDays', () => {
    const plan: Plan = {
      level: 'beginner',
      goalText: 'Pass midterms',
      startDate: '2026-03-01',
      durationDays: 14,
      weeklyTargets: [60, 60, 75, 90],
      updatedAt: 100,
    };
    expect(getDailyGoalMinutes(plan, '2026-03-01')).toBe(60);
    const grid = buildPlanGrid(plan, new Map([['2026-03-01', 90 * 60]]), '2026-03-03');
    expect(grid).toHaveLength(14);
    expect(grid[0].status).toBe('bonus');
    expect(grid[0].bonusMinutes).toBe(30);
    expect(grid[1].status).toBe('missed');
    expect(grid[2].status).toBe('today');
    expect(grid[3].status).toBe('upcoming');
  });

  it('shifts spaced repetition due dates from actual completion date when done late', () => {
    const item = createReviewItem('rev-12345678', 'Mitosis stages', '2026-03-01', 100);
    expect(item.dueDate).toBe('2026-03-02'); // +1 day
    expect(getDueReviews([item], '2026-03-05')).toHaveLength(1);

    const advanced = advanceReviewItem(item, '2026-03-05', 200);
    expect(advanced.stage).toBe(1);
    expect(advanced.dueDate).toBe(addLocalDays('2026-03-05', 3)); // shifted from late completion day!
    expect(advanced.completed).toBe(false);

    const s2 = advanceReviewItem(advanced, advanced.dueDate, 300); // +7
    const s3 = advanceReviewItem(s2, s2.dueDate, 400); // +14
    const s4 = advanceReviewItem(s3, s3.dueDate, 500); // +30
    expect(s4.stage).toBe(4);
    const done = advanceReviewItem(s4, s4.dueDate, 600);
    expect(done.completed).toBe(true);
  });
});

describe('sync merge helpers', () => {
  it('merges sessions by id without duplicates', () => {
    const s1 = makeSession('11111111-1111-1111-1111-111111111111', '2026-03-01', 25);
    const s2 = makeSession('22222222-2222-2222-2222-222222222222', '2026-03-02', 30);
    const merged = mergeSessionsById([s1], [s1, s2]);
    expect(merged).toHaveLength(2);
  });

  it('merges reviews by newest updatedAt preserving tombstones', () => {
    const older = { ...createReviewItem('rev-11111111', 'Old', '2026-03-01', 100), deleted: false };
    const newerDeleted = { ...older, deleted: true, updatedAt: 200 };
    const merged = mergeReviewsByUpdatedAt([older], [newerDeleted]);
    expect(merged[0].deleted).toBe(true);
  });

  it('prefers server copy on first sync and newest updatedAt afterwards', () => {
    const serverCopy = { val: 'server', updatedAt: 100 };
    const clientCopy = { val: 'client', updatedAt: 200 };
    expect(pickWinner(serverCopy, clientCopy, true)).toEqual(serverCopy);
    expect(pickWinner(serverCopy, clientCopy, false)).toEqual(clientCopy);
  });
});
