import { BellOff, BellRing, CheckCircle2, Pause, Play, RotateCcw, SkipForward, Square } from 'lucide-react';
import { TECHNIQUE_MAP, TECHNIQUES } from '@shared/constants';
import { ProgressRing } from '@/components/ProgressRing';
import { useApp } from '@/context/AppContext';
import { formatMinutesAsHours, formatSecondsAsDuration } from '@/lib/dates';
import { isIosSafariNeedingInstall } from '@/lib/pwa';
import { computeTimerDisplay } from '@/lib/timerEngine';

export function TimerPage() {
  const {
    data,
    stats,
    timer,
    timerNow,
    notifPermission,
    backgroundAlarmState,
    openNotifPrompt,
    selectTechnique,
    setTimerTopic,
    updateCustomDurations,
    startTimer,
    pauseActiveTimer,
    resumeActiveTimer,
    stopActiveTimer,
    skipActiveBreak,
    dismissTimerNotice,
  } = useApp();

  const disp = computeTimerDisplay(timer, data.settings.custom, timerNow);
  const tech = TECHNIQUE_MAP[timer.technique];
  const isIdle = timer.phase === 'idle';
  const isFocus = timer.phase === 'focus';
  const isPausedFocus = timer.phase === 'paused-focus';
  const isBreak = timer.phase === 'break';
  const isPausedBreak = timer.phase === 'paused-break';
  const isBreakPhase = isBreak || isPausedBreak;
  const isRunning = isFocus || isBreak;
  const needsIosInstall = isIosSafariNeedingInstall() && notifPermission === 'unsupported';

  const statusText = (() => {
    if (isBreak) return timer.isLongBreak ? 'Long break' : 'Short break';
    if (isPausedBreak) return 'Break paused';
    if (isFocus) return timer.technique === 'flowtime' ? 'Flowing (counting up)' : 'Focusing';
    if (isPausedFocus) return 'Focus paused';
    return `${tech.name} ready`;
  })();

  const ringColor = isBreakPhase ? '#F5A524' : '#227A52';
  const trackColor = isBreakPhase ? '#FEF5E4' : '#E6F4EC';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#1F2A24]">
            Study Timer
          </h1>
          <p className="text-sm text-[#5F6B63] mt-0.5">
            {tech.summary}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold text-[#5F6B63]">Today&apos;s total</p>
          <p className="text-lg font-extrabold text-[#227A52] tabular-nums">
            {formatMinutesAsHours(stats.todaySeconds / 60)}
          </p>
        </div>
      </div>

      {/* Technique Selector Chips */}
      <div
        className="flex items-center gap-2 overflow-x-auto md:flex-wrap md:overflow-visible pb-1 -mx-1 px-1"
        role="group"
        aria-label="Study techniques"
      >
        {TECHNIQUES.map((t) => {
          const active = timer.technique === t.id;
          return (
            <button
              key={t.id}
              type="button"
              disabled={!isIdle}
              onClick={() => selectTechnique(t.id)}
              className={`min-h-[44px] px-3.5 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                active
                  ? 'bg-[#227A52] text-white'
                  : 'bg-white text-[#5F6B63] border border-[#E6ECE7] hover:text-[#1F2A24] hover:border-[#C7D6CB] disabled:opacity-50'
              }`}
            >
              {t.name}
              {t.id !== 'custom' && t.shortLabel !== t.name ? (
                <span className={`ml-1.5 text-xs ${active ? 'text-white/85' : 'text-[#7C8980]'}`}>
                  {t.shortLabel}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Custom quick controls when idle & custom selected */}
      {isIdle && timer.technique === 'custom' ? (
        <div className="card-surface p-4 grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="quick-custom-focus" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Focus (min)
            </label>
            <input
              id="quick-custom-focus"
              type="number"
              min={1}
              max={180}
              value={data.settings.custom.focusMinutes}
              onChange={(e) =>
                updateCustomDurations({
                  ...data.settings.custom,
                  focusMinutes: Number(e.target.value) || 1,
                })
              }
              className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3 text-sm font-bold text-[#1F2A24] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="quick-custom-break" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Break (min)
            </label>
            <input
              id="quick-custom-break"
              type="number"
              min={0}
              max={60}
              value={data.settings.custom.breakMinutes}
              onChange={(e) =>
                updateCustomDurations({
                  ...data.settings.custom,
                  breakMinutes: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3 text-sm font-bold text-[#1F2A24] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="quick-custom-rounds" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Rounds
            </label>
            <input
              id="quick-custom-rounds"
              type="number"
              min={1}
              max={12}
              value={data.settings.custom.rounds}
              onChange={(e) =>
                updateCustomDurations({
                  ...data.settings.custom,
                  rounds: Number(e.target.value) || 1,
                })
              }
              className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3 text-sm font-bold text-[#1F2A24] tabular-nums"
            />
          </div>
        </div>
      ) : null}

      {/* Main Timer Card */}
      <section className="card-surface p-6 md:p-9 flex flex-col items-center text-center">
        <p
          className={`text-sm font-bold ${
            isBreakPhase ? 'text-[#B36B00]' : 'text-[#227A52]'
          }`}
        >
          {statusText}
        </p>

        {timer.totalRounds > 1 ? (
          <div className="flex items-center gap-1.5 mt-2" aria-label={`Round ${timer.currentRound} of ${timer.totalRounds}`}>
            {Array.from({ length: timer.totalRounds }, (_, idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-colors ${
                  idx + 1 === timer.currentRound
                    ? 'w-6 bg-[#227A52]'
                    : idx + 1 < timer.currentRound
                      ? 'w-2 bg-[#7EC09E]'
                      : 'w-2 bg-[#E6ECE7]'
                }`}
              />
            ))}
          </div>
        ) : null}

        <div className="my-7">
          <ProgressRing
            size={248}
            strokeWidth={14}
            progress={disp.progress}
            progressColor={ringColor}
            trackColor={trackColor}
            ariaLabel={`${statusText}, ${formatSecondsAsDuration(disp.displaySeconds)}`}
          >
            <span
              className="text-5xl md:text-[54px] font-extrabold tracking-tight text-[#1F2A24] tabular-nums leading-none"
              data-testid="timer-display"
            >
              {formatSecondsAsDuration(disp.displaySeconds)}
            </span>
            {disp.isFlowtimeCountUp ? (
              <span className="mt-2 text-xs font-semibold text-[#5F6B63]">
                Suggested break: {Math.max(1, Math.round(disp.displaySeconds / 60 / 5))}m
              </span>
            ) : (
              <span className="mt-2 text-xs font-semibold text-[#5F6B63]">
                {timer.topic ? timer.topic : tech.name}
              </span>
            )}
          </ProgressRing>
        </div>

        {/* Completion notice */}
        {timer.completedNotice ? (
          <div className="mb-5 w-full max-w-sm rounded-xl bg-[#E6F4EC] px-4 py-3 text-sm text-[#1F2A24]">
            {timer.completedNotice.type === 'focus' ? (
              <p>
                <strong>Well done!</strong>{' '}
                {timer.completedNotice.focusSeconds
                  ? `Saved ${Math.max(1, Math.round(timer.completedNotice.focusSeconds / 60))} min of focus.`
                  : 'Session complete.'}
                {timer.completedNotice.suggestedBreakMinutes
                  ? ` Enjoy about ${timer.completedNotice.suggestedBreakMinutes} min off.`
                  : ''}
                {timer.completedNotice.autoStopped ? ' (Auto-stopped at 4 hours.)' : ''}
              </p>
            ) : (
              <p>
                <strong>Break finished.</strong> Press Start whenever you are ready for the next round.
              </p>
            )}
            <button
              type="button"
              onClick={dismissTimerNotice}
              className="mt-1.5 text-xs font-bold text-[#227A52] underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Primary Action Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 w-full">
          {isIdle ? (
            <button
              type="button"
              onClick={startTimer}
              className="inline-flex items-center justify-center gap-2.5 min-h-[52px] min-w-[190px] px-8 rounded-2xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Start</span>
            </button>
          ) : null}

          {(isFocus || isBreak) ? (
            <button
              type="button"
              onClick={pauseActiveTimer}
              className="inline-flex items-center justify-center gap-2 min-h-[52px] px-7 rounded-2xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer"
            >
              <Pause className="w-5 h-5" />
              <span>Pause</span>
            </button>
          ) : null}

          {(isPausedFocus || isPausedBreak) ? (
            <button
              type="button"
              onClick={resumeActiveTimer}
              className="inline-flex items-center justify-center gap-2 min-h-[52px] px-7 rounded-2xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Resume</span>
            </button>
          ) : null}

          {(isFocus || isPausedFocus) ? (
            <button
              type="button"
              onClick={stopActiveTimer}
              className="inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-2xl bg-[#F3F6F3] text-[#1F2A24] text-base font-bold hover:bg-[#E6ECE7] transition-colors cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop</span>
            </button>
          ) : null}

          {isBreakPhase ? (
            <button
              type="button"
              onClick={skipActiveBreak}
              className="inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-2xl bg-[#FEF5E4] text-[#8F5500] text-base font-bold hover:bg-[#fceac8] transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
              <span>Skip break</span>
            </button>
          ) : null}
        </div>

        {/* Optional Topic Input */}
        <div className="mt-7 w-full max-w-sm text-left">
          <label htmlFor="timer-topic" className="block text-xs font-bold text-[#5F6B63] mb-1.5">
            What are you working on? (optional)
          </label>
          <input
            id="timer-topic"
            type="text"
            maxLength={80}
            value={timer.topic}
            onChange={(e) => setTimerTopic(e.target.value)}
            placeholder="e.g. Organic chemistry notes"
            className="w-full min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm text-[#1F2A24] placeholder:text-[#89958D]"
          />
          <p className="mt-2 text-xs text-[#5F6B63] text-center">
            One 25-min session completes your daily minimum goal. Going past your target earns Bonus XP!
          </p>
        </div>

        {/* Background Timer & Notification Status */}
        <div className="mt-5 w-full max-w-md">
          {needsIosInstall ? (
            <div className="rounded-2xl bg-[#FEF5E4] border border-[#F6D79C] px-4 py-3 text-left flex items-start gap-3">
              <BellRing className="w-4 h-4 text-[#8F5500] shrink-0 mt-0.5" />
              <p className="text-xs font-semibold text-[#6E490A] leading-relaxed">
                Your timer keeps running if you switch apps. For finish notifications outside Safari on iPhone, tap <strong>Share → Add to Home Screen</strong>.
              </p>
            </div>
          ) : notifPermission === 'default' ? (
            <div className="rounded-2xl bg-[#E6F4EC] border border-[#C8E4D3] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
              <div className="flex items-start gap-2.5 min-w-0">
                <BellRing className="w-4 h-4 text-[#227A52] shrink-0 mt-0.5" />
                <p className="text-xs font-semibold text-[#1F2A24] leading-snug">
                  Studying notes in another app? Turn on alerts so Padhakoo notifies you when time is up.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openNotifPrompt('timer', true)}
                className="min-h-[36px] px-3.5 rounded-xl bg-[#227A52] text-white text-xs font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Enable alerts
              </button>
            </div>
          ) : notifPermission === 'denied' ? (
            <div className="rounded-2xl bg-[#FDF2F0] border border-[#F2CFC9] px-4 py-3 text-left flex items-start gap-2.5">
              <BellOff className="w-4 h-4 text-[#B43D2C] shrink-0 mt-0.5" />
              <p className="text-xs font-semibold text-[#7A2A1E] leading-relaxed">
                Your timer still runs if you close the app, but alerts are blocked. Allow Notifications in your browser site settings to get notified on other apps.
              </p>
            </div>
          ) : notifPermission === 'granted' ? (
            <div className="flex items-center justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EC] px-3 py-1 text-[11px] font-bold text-[#227A52]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isRunning && backgroundAlarmState === 'scheduling'
                    ? 'Setting background alert...'
                    : isRunning && backgroundAlarmState === 'server'
                      ? 'Background alert armed · Safe to switch apps'
                      : 'Runs in background · Alerts ready'}
                </span>
              </span>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
