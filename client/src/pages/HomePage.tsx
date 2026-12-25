import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BellRing, Flame, Play, Sparkles, Target } from 'lucide-react';
import {
  DEFAULT_REMINDER_SLOTS,
  PLAN_LEVEL_LABELS,
  PLAN_WEEK_RECOMMENDATIONS,
  TECHNIQUE_MAP,
  formatReminderSlotLabel,
} from '@shared/constants';
import { resolveFireTier } from '@shared/notifications';
import { FireIcon3D } from '@/components/FireIcon3D';
import { PadhakooAnimatedBird } from '@/components/PadhakooAnimatedBird';
import { ProgressRing } from '@/components/ProgressRing';
import { useApp } from '@/context/AppContext';
import { formatMinutesAsHours, getGreetingForHour } from '@/lib/dates';
import { getCurrentMascotMessage, getNextReminderSlotLabel } from '@/lib/reminders';
import {
  getBonusMinutes,
  getCountedDayProgressText,
  getPhaseIndexForDay,
  getPlanDayNumber,
  getPlanDurationDays,
} from '@/lib/stats';
import { BadgeGrid } from '@/features/stats/BadgeGrid';
import { StudyBarChart } from '@/features/stats/StudyBarChart';
import { RevisionList } from '@/features/plan/RevisionList';

export function HomePage() {
  const navigate = useNavigate();
  const { data, today, stats, selectTechnique, showPadhakooAlert, updateSettings, refreshPushSync, showToast } = useApp();

  const name = data.profile?.name || 'Student';
  const greeting = getGreetingForHour(new Date().getHours());
  const planDuration = getPlanDurationDays(data.plan);
  const planDay = data.plan ? getPlanDayNumber(data.plan, today) : null;
  const planWeekIdx = planDay ? getPhaseIndexForDay(planDay, planDuration) : 0;
  const planRecommendedTech = data.plan
    ? TECHNIQUE_MAP[PLAN_WEEK_RECOMMENDATIONS[data.plan.level][planWeekIdx]]
    : null;

  const activeCustomGoals = data.customGoals.filter((g) => !g.deleted);
  const isAtRisk = stats.streak.status === 'at_risk' && stats.streak.streak > 0;
  const fireTier = resolveFireTier(stats.streak.streak, stats.streak.status, stats.todayBonusMinutes > 0);

  const mascotCopy = getCurrentMascotMessage(name, {
    todayMinutes: stats.todayMinutes,
    dailyGoalMinutes: stats.dailyGoalMinutes,
    todayBonusMinutes: stats.todayBonusMinutes,
    isAtRisk,
    streak: stats.streak.streak,
  });

  const activeSlots =
    Array.isArray(data.settings.reminderTimes) && data.settings.reminderTimes.length > 0
      ? data.settings.reminderTimes
      : [...DEFAULT_REMINDER_SLOTS];

  const slotLabelLine = activeSlots
    .slice()
    .sort()
    .map((s) => formatReminderSlotLabel(s))
    .join(' · ');

  const nextSlotLabel = getNextReminderSlotLabel(activeSlots);

  const notifPermission =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported';

  const handleEnableAlertsClick = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('This browser does not support OS notifications.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      updateSettings({ reminderEnabled: true });
      refreshPushSync();
      showToast('Padhakoo alerts enabled! You will get fun streak nudges.');
    } else {
      showToast('Please allow notifications in your browser settings.');
    }
  };

  const handlePreviewCoachPopup = () => {
    showPadhakooAlert({
      title: mascotCopy.title,
      body: mascotCopy.body,
      mood: mascotCopy.mood,
      badgeLabel: mascotCopy.badgeLabel,
      ctaLabel: mascotCopy.ctaLabel,
      slot: activeSlots[0],
      bird: mascotCopy.bird,
      animation: mascotCopy.animation,
      fireTier: mascotCopy.fireTier,
      comicEffect: mascotCopy.comicEffect,
    });
  };

  const streakMessage = (() => {
    if (stats.streak.status === 'done_today') return 'Today counts — keep it calm and steady.';
    if (stats.streak.status === 'active') return 'Study 15 minutes today to grow your streak.';
    if (isAtRisk) return 'At risk: study 15 minutes today to keep your streak.';
    if (stats.streak.status === 'broken') return 'Fresh start ready whenever you are.';
    return '15 focused minutes starts your first streak day.';
  })();

  const totalStats = [
    { label: 'Today', value: formatMinutesAsHours(stats.todaySeconds / 60) },
    { label: 'This week', value: formatMinutesAsHours(stats.weekSeconds / 60) },
    { label: 'This month', value: formatMinutesAsHours(stats.monthSeconds / 60) },
    { label: 'All time', value: formatMinutesAsHours(stats.allTimeSeconds / 60) },
  ];

  const handleStartTodayPlan = () => {
    if (planRecommendedTech) {
      selectTechnique(planRecommendedTech.id);
    }
    navigate('/timer');
  };

  const handleQuick25Min = () => {
    selectTechnique('pomodoro');
    navigate('/timer');
  };

  return (
    <div className="space-y-6">
      {/* Greeting & Main Focus Card */}
      <section className="card-surface p-6 md:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-4 flex-1 min-w-0">
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#1F2A24] text-balance">
                {greeting}, {name}
              </h1>
              <p className="mt-1 text-sm md:text-[15px] text-[#5F6B63]">
                {getCountedDayProgressText(stats.todaySeconds)} ·{' '}
                <span className="font-bold text-[#1F2A24] tabular-nums">{stats.xp} XP</span>
                {stats.bonusXp > 0 ? (
                  <span className="font-bold text-[#B36B00] tabular-nums">
                    {' '}
                    ({stats.baseXp} + {stats.bonusXp} bonus)
                  </span>
                ) : null}
              </p>
            </div>

            {/* Streak & Volumetric 3D/4D Fire Stage */}
            <div
              className={`rounded-2xl px-4 py-3 flex items-center gap-3.5 max-w-md ${
                fireTier === 'super'
                  ? 'bg-gradient-to-r from-[#E0F2FE] via-[#F3E8FF] to-[#FEF3C7] border border-[#C4B5FD]'
                  : isAtRisk
                    ? 'bg-gradient-to-r from-[#FFF0E0] to-[#FFE4E6] border border-[#FB923C]'
                    : stats.streak.status === 'done_today'
                      ? 'bg-gradient-to-r from-[#FFF6E5] to-[#FEF2DC] border border-[#F6D79C]'
                      : 'bg-[#FAFBF7] border border-[#E9EFEA]'
              }`}
            >
              <div className="shrink-0 flex items-center justify-center">
                <FireIcon3D tier={fireTier} size={52} withSparks={fireTier !== 'idle'} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-extrabold text-[#1F2A24] tabular-nums">
                    {stats.streak.streak}-day streak
                  </span>
                  <span
                    className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
                      fireTier === 'super'
                        ? 'bg-gradient-to-r from-[#0284C7] to-[#7C3AED] text-white'
                        : 'text-[#5F6B63] bg-white/75'
                    }`}
                  >
                    {fireTier === 'super' ? '4D Super Flame' : `Best ${stats.streak.longestStreak}d`}
                  </span>
                </div>
                <p
                  className={`text-xs mt-0.5 leading-snug flex items-center gap-1.5 ${
                    isAtRisk ? 'text-[#B91C1C] font-bold' : 'text-[#5F6B63]'
                  }`}
                >
                  {isAtRisk ? <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> : null}
                  <span>{streakMessage}</span>
                </p>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleQuick25Min}
                className="inline-flex items-center justify-center gap-2.5 min-h-[52px] px-7 rounded-2xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer w-full sm:w-auto"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start studying</span>
              </button>
              {stats.totalBonusMinutes > 0 ? (
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#8F5500] bg-[#FEF5E4] px-3.5 py-2 rounded-xl tabular-nums">
                  <Flame className="w-4 h-4 text-[#F5A524]" />
                  <span>{stats.totalBonusMinutes}m total bonus</span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Today's Goal Ring */}
          <div className="flex items-center justify-center lg:justify-end shrink-0 pt-2 lg:pt-0">
            <ProgressRing
              size={164}
              strokeWidth={13}
              progress={stats.dailyGoalProgress}
              progressColor={stats.todayBonusMinutes > 0 || stats.dailyGoalReached ? '#F5A524' : '#227A52'}
              trackColor={stats.todayBonusMinutes > 0 ? '#FEF5E4' : '#E6F4EC'}
              ariaLabel={`Today's goal: ${stats.todayMinutes} of ${stats.dailyGoalMinutes} minutes${stats.todayBonusMinutes > 0 ? `, plus ${stats.todayBonusMinutes} bonus minutes` : ''}`}
            >
              <span className="text-xs font-bold text-[#5F6B63]">
                {stats.todayBonusMinutes > 0 ? 'Bonus mode!' : "Today's goal"}
              </span>
              <span className="text-2xl font-extrabold text-[#1F2A24] tabular-nums leading-tight mt-0.5">
                {stats.todayMinutes}m
              </span>
              <span className="text-xs font-semibold text-[#5F6B63] tabular-nums">
                of {stats.dailyGoalMinutes}m
              </span>
              {stats.todayBonusMinutes > 0 ? (
                <span className="text-xs font-extrabold text-[#B36B00] tabular-nums mt-0.5">
                  +{stats.todayBonusMinutes}m bonus
                </span>
              ) : null}
            </ProgressRing>
          </div>
        </div>
      </section>

      {/* Duolingo-style Padhakoo Motivational Coach Card (Transparent 3D Cutout Bird!) */}
      <section
        className={`card-surface p-5 md:p-6 overflow-visible relative ${
          mascotCopy.fireTier === 'super'
            ? 'bg-gradient-to-br from-[#E0F2FE] via-[#F5F3FF] to-[#FEF9EC] border-[#C4B5FD]'
            : mascotCopy.mood === 'alert'
              ? 'bg-gradient-to-br from-[#FFF6E5] via-[#FFFDF7] to-[#FEE2E2] border-[#F6D79C]'
              : mascotCopy.mood === 'cheer'
                ? 'bg-gradient-to-br from-[#EBF8F1] via-[#F9FCF9] to-[#FFF6E5] border-[#C8E4D3]'
                : 'bg-gradient-to-br from-[#EFF6F3] via-[#FAFBF7] to-[#FFFFFF] border-[#D8E7DF]'
        }`}
        aria-label="Padhakoo daily coach"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <button
            type="button"
            onClick={handlePreviewCoachPopup}
            aria-label="Open Padhakoo motivational view"
            className="shrink-0 self-center sm:self-auto group cursor-pointer focus-visible:outline-none relative"
          >
            <PadhakooAnimatedBird
              bird={mascotCopy.bird}
              animation={mascotCopy.animation}
              effect={mascotCopy.comicEffect}
              size={132}
            />
            {stats.streak.streak > 0 ? (
              <span className="absolute bottom-0 right-0 z-30 inline-flex items-center gap-0.5 rounded-full bg-white/95 pl-1 pr-2 py-0.5 text-[11px] font-extrabold text-[#1F2A24] shadow-md tabular-nums">
                <FireIcon3D tier={fireTier} size={18} />
                {stats.streak.streak}d
              </span>
            ) : null}
          </button>

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase ${
                  mascotCopy.mood === 'alert'
                    ? 'bg-[#F5A524] text-[#1F2A24]'
                    : mascotCopy.mood === 'cheer'
                      ? 'bg-[#227A52] text-white'
                      : 'bg-[#1F2A24] text-white'
                }`}
              >
                {mascotCopy.mood === 'alert' ? (
                  <Flame className="w-3 h-3" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>{mascotCopy.badgeLabel}</span>
              </span>
              {data.settings.reminderEnabled ? (
                <span className="text-[11px] font-bold text-[#5F6B63]">
                  Next: {nextSlotLabel}
                </span>
              ) : null}
            </div>

            <p className="text-base md:text-lg font-extrabold text-[#1F2A24] leading-snug">
              {mascotCopy.title}
            </p>
            <p className="text-sm text-[#435148] leading-relaxed">{mascotCopy.body}</p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handlePreviewCoachPopup}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-white border border-[#DCE6DF] text-[#1F2A24] text-xs font-extrabold hover:bg-[#F3F8F5] transition-colors cursor-pointer shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#227A52]" />
                <span>Full coach view</span>
              </button>

              {notifPermission !== 'granted' ? (
                <button
                  type="button"
                  onClick={() => void handleEnableAlertsClick()}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#227A52] text-white text-xs font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{notifPermission === 'denied' ? 'Alerts blocked' : 'Enable phone alerts'}</span>
                </button>
              ) : (
                <span className="text-xs font-semibold text-[#5F6B63] inline-flex items-center gap-1.5">
                  <BellRing className="w-3.5 h-3.5 text-[#227A52] shrink-0" />
                  <span>{data.settings.reminderEnabled ? slotLabelLine : 'Paused in Settings'}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Time Summary Row */}
      <section aria-label="Study time totals" className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {totalStats.map((item) => (
          <div key={item.label} className="card-surface p-4 md:p-5">
            <p className="text-xs md:text-sm font-semibold text-[#5F6B63]">{item.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#1F2A24] tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      {/* Chart + Plan / Custom Goals / Revisions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <StudyBarChart secondsByDate={stats.secondsByDate} today={today} />
        </div>

        <div className="space-y-6">
          {data.plan && planDay !== null ? (
            <section className="card-surface p-5 md:p-6">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#1F2A24]">Today&apos;s plan</h2>
                <span className="text-xs font-bold text-[#227A52] tabular-nums">
                  {planDay <= planDuration
                    ? `Day ${Math.max(1, planDay)} / ${planDuration}`
                    : 'Completed!'}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#5F6B63]">
                {PLAN_LEVEL_LABELS[data.plan.level].title} · Target{' '}
                <strong className="text-[#1F2A24] tabular-nums">{stats.dailyGoalMinutes} min</strong>
              </p>
              {data.plan.goalText ? (
                <p className="mt-2.5 text-sm text-[#1F2A24] leading-relaxed">
                  &ldquo;{data.plan.goalText}&rdquo;
                </p>
              ) : null}
              {planRecommendedTech ? (
                <p className="mt-2 text-xs text-[#5F6B63]">
                  Suggested method: <strong className="text-[#1F2A24]">{planRecommendedTech.name}</strong> ({planRecommendedTech.shortLabel})
                </p>
              ) : null}
              <button
                type="button"
                onClick={handleStartTodayPlan}
                className="mt-4 w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#E6F4EC] text-[#227A52] text-sm font-bold hover:bg-[#d7ecdf] transition-colors cursor-pointer"
              >
                <span>Start {planRecommendedTech?.name || 'session'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </section>
          ) : (
            <section className="card-surface p-5 md:p-6 bg-[#E6F4EC]/55 border-[#D3E8DC]">
              <h2 className="text-lg font-extrabold text-[#1F2A24]">
                Create your custom study plan
              </h2>
              <p className="mt-1.5 text-sm text-[#5F6B63] leading-relaxed">
                Pick any duration (7 to 365 days), set daily targets, and earn bonus XP when you go extra.
              </p>
              <button
                type="button"
                onClick={() => navigate('/plan')}
                className="mt-4 w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] transition-colors cursor-pointer"
              >
                <span>Build my plan</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </section>
          )}

          {activeCustomGoals.length > 0 ? (
            <section className="card-surface p-5 md:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#1F2A24] flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#227A52]" />
                  <span>Extra goals</span>
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/plan')}
                  className="text-xs font-bold text-[#227A52] hover:underline cursor-pointer"
                >
                  Manage
                </button>
              </div>
              <div className="space-y-2.5">
                {activeCustomGoals.slice(0, 3).map((goal) => {
                  const bonus = getBonusMinutes(stats.todayMinutes, goal.targetMinutesPerDay);
                  const pct = Math.min(100, Math.round((stats.todayMinutes / Math.max(1, goal.targetMinutesPerDay)) * 100));
                  return (
                    <div key={goal.id} className="rounded-xl bg-[#FAFBF7] p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-bold text-[#1F2A24] truncate">{goal.title}</p>
                        <span className={`text-xs font-extrabold tabular-nums shrink-0 ${bonus > 0 ? 'text-[#B36B00]' : 'text-[#227A52]'}`}>
                          {bonus > 0 ? `+${bonus}m bonus` : `${stats.todayMinutes}/${goal.targetMinutesPerDay}m`}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-[#E6ECE7] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${bonus > 0 ? 'bg-[#F5A524]' : 'bg-[#227A52]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <RevisionList compact />
        </div>
      </div>

      {/* Badges */}
      <BadgeGrid badges={stats.badges} />
    </div>
  );
}
