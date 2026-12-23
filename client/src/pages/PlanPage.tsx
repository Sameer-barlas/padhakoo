import { useState, useEffect, type FormEvent } from 'react';
import { ArrowRight, Check, Flame, Plus, Trash2 } from 'lucide-react';
import {
  PLAN_DURATION_PRESETS,
  PLAN_LEVEL_LABELS,
  PLAN_LEVEL_ORDER,
  PLAN_LEVEL_TARGETS,
  PLAN_WEEK_RECOMMENDATIONS,
  TECHNIQUE_MAP,
} from '@shared/constants';
import type { PlanLevel } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { formatMonthDay } from '@/lib/dates';
import {
  buildPlanGrid,
  getBonusMinutes,
  getNextPlanLevel,
  getPlanDayNumber,
  getPlanDurationDays,
} from '@/lib/stats';
import { RevisionList } from '@/features/plan/RevisionList';

export function PlanPage() {
  const {
    data,
    today,
    stats,
    savePlan,
    updateWeeklyTargets,
    updatePlanGoal,
    updatePlanDuration,
    addCustomGoal,
    deleteCustomGoal,
    showToast,
  } = useApp();

  const [selectedLevel, setSelectedLevel] = useState<PlanLevel>(data.plan?.level ?? 'beginner');
  const [goalInput, setGoalInput] = useState(data.plan?.goalText ?? '');
  const [durationDays, setDurationDays] = useState<number>(getPlanDurationDays(data.plan));
  const [targets, setTargets] = useState<[number, number, number, number]>(
    data.plan?.weeklyTargets ?? [...PLAN_LEVEL_TARGETS.beginner]
  );

  // Extra custom goal form
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState(60);
  const [newGoalDays, setNewGoalDays] = useState(14);

  useEffect(() => {
    if (data.plan) {
      setSelectedLevel(data.plan.level);
      setGoalInput(data.plan.goalText);
      setDurationDays(getPlanDurationDays(data.plan));
      setTargets([...data.plan.weeklyTargets] as [number, number, number, number]);
    }
  }, [data.plan]);

  const handleChooseLevel = (level: PlanLevel) => {
    const defaults = [...PLAN_LEVEL_TARGETS[level]] as [number, number, number, number];
    setSelectedLevel(level);
    setTargets(defaults);
    if (data.plan) {
      savePlan(level, goalInput, defaults, data.plan.startDate, durationDays);
      showToast(`Switched plan to ${PLAN_LEVEL_LABELS[level].title}.`);
    }
  };

  const handleDurationChange = (daysRaw: number) => {
    const clamped = Math.max(1, Math.min(365, Math.round(daysRaw || 1)));
    setDurationDays(clamped);
    if (data.plan) {
      updatePlanDuration(clamped);
    }
  };

  const handleStartPlan = () => {
    savePlan(selectedLevel, goalInput, targets, today, durationDays);
    showToast(`${durationDays}-day ${PLAN_LEVEL_LABELS[selectedLevel].title} plan started!`);
  };

  const handleSaveGoal = () => {
    if (!data.plan) return;
    updatePlanGoal(goalInput);
    showToast('Goal saved.');
  };

  const handleTargetChange = (idx: number, raw: string) => {
    const val = Math.max(15, Math.min(480, Number(raw) || 15));
    const next = [...targets] as [number, number, number, number];
    next[idx] = val;
    setTargets(next);
    if (data.plan) {
      updateWeeklyTargets(next);
    }
  };

  const handleAddCustomGoal = (e: FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    addCustomGoal(newGoalTitle, newGoalTarget, newGoalDays);
    setNewGoalTitle('');
  };

  const grid = data.plan ? buildPlanGrid(data.plan, stats.secondsByDate, today) : [];
  const planDuration = getPlanDurationDays(data.plan);
  const planDay = data.plan ? getPlanDayNumber(data.plan, today) : null;
  const nextLevel = data.plan ? getNextPlanLevel(data.plan.level) : null;
  const activeCustomGoals = data.customGoals.filter((g) => !g.deleted);

  const phaseLabel = (idx: number) => {
    if (durationDays <= 7) {
      return idx === 0 ? `Days 1–${durationDays}` : `Week ${idx + 1} (optional)`;
    }
    if (durationDays <= 30) {
      const start = idx * 7 + 1;
      if (start > durationDays) return `Week ${idx + 1} (optional)`;
      const end = idx === 3 ? durationDays : Math.min(durationDays, (idx + 1) * 7);
      return `Week ${idx + 1} (d${start}–${end})`;
    }
    const start = Math.floor((idx * durationDays) / 4) + 1;
    const end = idx === 3 ? durationDays : Math.floor(((idx + 1) * durationDays) / 4);
    return `Phase ${idx + 1} (d${start}–${end})`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#1F2A24]">
          Goals &amp; Plan
        </h1>
        <p className="mt-1 text-sm md:text-[15px] text-[#5F6B63]">
          Customize any plan length (1–365 days), add extra goals, and go past your target to earn Bonus XP.
        </p>
      </div>

      {/* Offer next level after plan ends */}
      {data.plan && planDay !== null && planDay > planDuration ? (
        <section className="card-surface p-5 md:p-6 bg-[#E6F4EC] border-[#C9E5D5]">
          <h2 className="text-lg font-extrabold text-[#1F2A24]">
            You finished your {planDuration}-day {PLAN_LEVEL_LABELS[data.plan.level].title} plan!
          </h2>
          <p className="mt-1 text-sm text-[#5F6B63]">
            {nextLevel
              ? `Ready to step gently up to ${PLAN_LEVEL_LABELS[nextLevel].title} (${PLAN_LEVEL_LABELS[nextLevel].summary})?`
              : 'You completed the Hero plan! Start another custom cycle anytime.'}
          </p>
          <button
            type="button"
            onClick={() => {
              const targetLevel = nextLevel ?? data.plan!.level;
              savePlan(targetLevel, goalInput, [...PLAN_LEVEL_TARGETS[targetLevel]], today, durationDays);
              showToast(`Started new ${durationDays}-day ${PLAN_LEVEL_LABELS[targetLevel].title} plan!`);
            }}
            className="mt-4 inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] transition-colors cursor-pointer"
          >
            <span>
              {nextLevel ? `Start ${PLAN_LEVEL_LABELS[nextLevel].title} plan` : `Start fresh ${durationDays} days`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      ) : null}

      {/* Level & Duration Picker */}
      <section className="card-surface p-5 md:p-6 space-y-6">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2A24] mb-3">Choose your level</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PLAN_LEVEL_ORDER.map((level) => {
              const info = PLAN_LEVEL_LABELS[level];
              const active = selectedLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleChooseLevel(level)}
                  className={`text-left rounded-2xl p-4 transition-colors cursor-pointer border min-h-[88px] ${
                    active
                      ? 'bg-[#E6F4EC] border-[#227A52] text-[#1F2A24]'
                      : 'bg-[#FAFBF7] border-[#E6ECE7] text-[#1F2A24] hover:border-[#C2D2C7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold">{info.title}</span>
                    {active ? <Check className="w-4 h-4 text-[#227A52]" /> : null}
                  </div>
                  <p className="text-xs text-[#5F6B63] mt-0.5">{info.subtitle}</p>
                  <p className="text-xs font-bold text-[#227A52] mt-2 tabular-nums">{info.summary}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Plan Duration */}
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
            <h3 className="text-sm font-extrabold text-[#1F2A24]">
              Plan length (1–365 days)
            </h3>
            <span className="text-xs font-bold text-[#227A52] tabular-nums">
              {durationDays} {durationDays === 1 ? 'day' : 'days'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {PLAN_DURATION_PRESETS.map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => handleDurationChange(days)}
                className={`min-h-[42px] px-3.5 rounded-xl text-sm font-bold tabular-nums transition-colors cursor-pointer ${
                  durationDays === days
                    ? 'bg-[#227A52] text-white'
                    : 'bg-[#FAFBF7] text-[#5F6B63] border border-[#E6ECE7] hover:text-[#1F2A24]'
                }`}
              >
                {days}d
              </button>
            ))}
            <div className="flex items-center gap-2 ml-0 sm:ml-2">
              <label htmlFor="custom-plan-days" className="text-xs font-bold text-[#5F6B63] whitespace-nowrap">
                Custom:
              </label>
              <input
                id="custom-plan-days"
                type="number"
                min={1}
                max={365}
                value={durationDays}
                onChange={(e) => handleDurationChange(Number(e.target.value))}
                className="w-20 min-h-[42px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3 text-sm font-extrabold text-[#1F2A24] tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Weekly Targets */}
        <div>
          <h3 className="text-sm font-extrabold text-[#1F2A24] mb-2.5">
            Daily targets (minutes per day, 15–480) — exceed them for Bonus XP
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {targets.map((val, idx) => {
              const recTech = TECHNIQUE_MAP[PLAN_WEEK_RECOMMENDATIONS[selectedLevel][idx]];
              return (
                <div key={idx} className="rounded-xl bg-[#FAFBF7] p-3.5 flex flex-col justify-between">
                  <label
                    htmlFor={`week-target-${idx}`}
                    className="block text-xs font-bold text-[#5F6B63]"
                  >
                    {phaseLabel(idx)}
                  </label>
                  <input
                    id={`week-target-${idx}`}
                    type="number"
                    min={15}
                    max={480}
                    value={val}
                    onChange={(e) => handleTargetChange(idx, e.target.value)}
                    className="mt-1.5 w-full min-h-[42px] rounded-lg border border-[#D8E1DA] bg-white px-3 text-base font-extrabold text-[#1F2A24] tabular-nums"
                  />
                  <p className="mt-1.5 text-xs text-[#5F6B63]">
                    Try: {recTech.name}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Written Goal */}
        <div>
          <label htmlFor="plan-goal-input" className="block text-sm font-extrabold text-[#1F2A24] mb-1.5">
            Your main written goal (optional)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="plan-goal-input"
              type="text"
              maxLength={300}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="e.g. Finish biology before exams"
              className="flex-1 min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm text-[#1F2A24] placeholder:text-[#89958D]"
            />
            {data.plan ? (
              <button
                type="button"
                onClick={handleSaveGoal}
                className="min-h-[44px] px-5 rounded-xl bg-[#E6F4EC] text-[#227A52] text-sm font-bold hover:bg-[#d7ecdf] transition-colors cursor-pointer whitespace-nowrap"
              >
                Save goal
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartPlan}
                className="min-h-[44px] px-6 rounded-xl bg-[#227A52] text-white text-sm font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer whitespace-nowrap"
              >
                Start {durationDays}-day plan
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Extra Custom Goals (in addition to main plan) */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2A24]">Extra custom goals</h2>
          <p className="text-sm text-[#5F6B63]">
            Add side goals with your own daily target &amp; duration. Going past a target shows bonus minutes!
          </p>
        </div>

        <form onSubmit={handleAddCustomGoal} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-5">
            <label htmlFor="extra-goal-title" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Goal title
            </label>
            <input
              id="extra-goal-title"
              type="text"
              required
              maxLength={120}
              value={newGoalTitle}
              onChange={(e) => setNewGoalTitle(e.target.value)}
              placeholder="e.g. Daily math sprint"
              className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm text-[#1F2A24] placeholder:text-[#89958D]"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="extra-goal-target" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Min / day
            </label>
            <input
              id="extra-goal-target"
              type="number"
              min={15}
              max={480}
              value={newGoalTarget}
              onChange={(e) => setNewGoalTarget(Number(e.target.value) || 15)}
              className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3 text-sm font-bold text-[#1F2A24] tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="extra-goal-days" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Days
            </label>
            <input
              id="extra-goal-days"
              type="number"
              min={1}
              max={365}
              value={newGoalDays}
              onChange={(e) => setNewGoalDays(Number(e.target.value) || 1)}
              className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3 text-sm font-bold text-[#1F2A24] tabular-nums"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add goal</span>
            </button>
          </div>
        </form>

        {activeCustomGoals.length > 0 ? (
          <div className="space-y-2.5 pt-2">
            {activeCustomGoals.map((goal) => {
              const bonus = getBonusMinutes(stats.todayMinutes, goal.targetMinutesPerDay);
              const pct = Math.min(100, Math.round((stats.todayMinutes / Math.max(1, goal.targetMinutesPerDay)) * 100));
              return (
                <div
                  key={goal.id}
                  className="rounded-xl bg-[#FAFBF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-extrabold text-[#1F2A24]">{goal.title}</p>
                      <span className="text-xs font-semibold text-[#5F6B63] tabular-nums">
                        {goal.targetMinutesPerDay} min/day · {goal.durationDays} days
                      </span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-[#E6ECE7] overflow-hidden max-w-md">
                      <div
                        className={`h-full rounded-full ${bonus > 0 ? 'bg-[#F5A524]' : 'bg-[#227A52]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className={`mt-1.5 text-xs font-bold tabular-nums ${bonus > 0 ? 'text-[#B36B00]' : 'text-[#5F6B63]'}`}>
                      {bonus > 0
                        ? `Target hit! +${bonus} min bonus today (${stats.todayMinutes}/${goal.targetMinutesPerDay} min)`
                        : `Today: ${stats.todayMinutes} / ${goal.targetMinutesPerDay} min`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteCustomGoal(goal.id)}
                    aria-label={`Remove goal ${goal.title}`}
                    className="self-end sm:self-center w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#5F6B63] hover:text-[#B43D2C] hover:bg-[#F3ECEA] transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-[#5F6B63]">
            No extra goals yet. Example: add a 60 min/day sprint — if you study 90 min, Padhakoo counts +30 min as bonus!
          </p>
        )}
      </section>

      {/* Custom-Length Plan Grid */}
      {data.plan ? (
        <section className="card-surface p-5 md:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h2 className="text-lg font-extrabold text-[#1F2A24]">
              Your {planDuration}-day grid
            </h2>
            <p className="text-xs font-semibold text-[#5F6B63] flex items-center gap-1.5 flex-wrap">
              <span>Started {formatMonthDay(data.plan.startDate)}</span>
              <span>·</span>
              <span className="text-[#227A52] font-bold">Done</span>
              <span>·</span>
              <span className="text-[#B36B00] font-bold inline-flex items-center gap-0.5">
                <Flame className="w-3 h-3 text-[#F5A524]" /> Bonus
              </span>
              <span>·</span>
              <span>Missed / Today / Upcoming</span>
            </p>
          </div>

          <div
            className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2"
            data-testid="plan-grid"
          >
            {grid.map((cell) => {
              const cls =
                cell.status === 'bonus'
                  ? 'bg-[#F5A524] text-[#1F2A24] ring-1 ring-[#D98C12]'
                  : cell.status === 'done'
                    ? 'bg-[#227A52] text-white'
                    : cell.status === 'today'
                      ? 'bg-[#FEF5E4] text-[#8F5500] ring-2 ring-[#F5A524]'
                      : cell.status === 'missed'
                        ? 'bg-[#F3ECEA] text-[#8B4D42]'
                        : 'bg-[#FAFBF7] text-[#5F6B63]';

              return (
                <div
                  key={cell.dayNumber}
                  title={`Day ${cell.dayNumber} (${cell.date}): ${cell.focusedMinutes} / ${cell.targetMinutes} min${cell.bonusMinutes > 0 ? ` (+${cell.bonusMinutes}m bonus)` : ''}`}
                  className={`rounded-xl p-2 flex flex-col items-center justify-center min-h-[58px] text-center ${cls}`}
                >
                  <span className="text-xs font-extrabold tabular-nums">D{cell.dayNumber}</span>
                  <span className="text-[11px] font-bold opacity-95 tabular-nums leading-tight mt-0.5">
                    {cell.status === 'bonus'
                      ? `+${cell.bonusMinutes}m`
                      : cell.status === 'done'
                        ? '✓'
                        : `${cell.targetMinutes}m`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Spaced Repetition */}
      <RevisionList />
    </div>
  );
}
