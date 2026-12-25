import { useNavigate } from 'react-router-dom';
import { BellRing, Flame, Play, Sparkles, Trophy, X } from 'lucide-react';
import {
  DEFAULT_REMINDER_SLOTS,
  MASCOT_MOOD_IMAGES,
  formatReminderSlotLabel,
  type MascotMood,
} from '@shared/constants';
import { useApp } from '@/context/AppContext';

export interface PadhakooAlertPayload {
  title: string;
  body: string;
  mood: MascotMood;
  badgeLabel: string;
  ctaLabel: string;
  slot?: string;
}

export function PadhakooAlertModal({
  alert,
  onClose,
}: {
  alert: PadhakooAlertPayload | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { data, stats, selectTechnique } = useApp();

  if (!alert) return null;

  const isAlert = alert.mood === 'alert';
  const isCheer = alert.mood === 'cheer';

  const heroBg = isAlert
    ? 'from-[#FFF4DF] via-[#FFF9EE] to-[#E6F4EC]'
    : isCheer
      ? 'from-[#E6F4EC] via-[#F2FAF5] to-[#FFF6E5]'
      : 'from-[#EAF3F0] via-[#F4FAF6] to-[#FAFBF7]';

  const badgeClass = isAlert
    ? 'bg-gradient-to-r from-[#FF6B00] to-[#F5A524] text-white'
    : isCheer
      ? 'bg-[#227A52] text-white'
      : 'bg-[#1F2A24] text-white';

  const activeSlots =
    Array.isArray(data.settings.reminderTimes) && data.settings.reminderTimes.length > 0
      ? data.settings.reminderTimes
      : [...DEFAULT_REMINDER_SLOTS];

  const handleStartNow = () => {
    selectTechnique('pomodoro');
    onClose();
    navigate('/timer');
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="padhakoo-alert-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-3xl bg-white shadow-2xl border border-[#E6ECE7] overflow-hidden animate-padhakoo-pop relative">
        {/* Top Mascot Stage */}
        <div className={`relative bg-gradient-to-b ${heroBg} px-6 pt-5 pb-4 flex flex-col items-center`}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Padhakoo reminder"
            className="absolute right-3.5 top-3.5 w-9 h-9 inline-flex items-center justify-center rounded-full bg-white/80 text-[#5F6B63] hover:bg-white hover:text-[#1F2A24] transition-colors cursor-pointer shadow-xs"
          >
            <X className="w-4 h-4" />
          </button>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wider uppercase shadow-xs ${badgeClass}`}
          >
            {isAlert ? (
              <Flame className="w-3.5 h-3.5 fill-current" />
            ) : isCheer ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : (
              <BellRing className="w-3.5 h-3.5" />
            )}
            <span>{alert.badgeLabel}</span>
          </span>

          <div className="mt-3 relative">
            <img
              src={MASCOT_MOOD_IMAGES[alert.mood] || MASCOT_MOOD_IMAGES.alert}
              alt="Padhakoo mascot"
              className="w-44 h-44 rounded-3xl object-cover shadow-lg ring-4 ring-white animate-padhakoo-float bg-[#E6F4EC]"
            />
            <div
              className={`absolute -bottom-2 -right-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold shadow-md tabular-nums ${
                stats.streak.status === 'done_today'
                  ? 'bg-gradient-to-r from-[#FF6B00] to-[#F5A524] text-white'
                  : stats.streak.status === 'at_risk' && stats.streak.streak > 0
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#1F2A24] text-white'
              }`}
            >
              <Flame className={`w-3.5 h-3.5 ${stats.streak.status === 'done_today' ? 'fill-current' : 'text-[#F5A524] fill-[#F5A524]'}`} />
              <span>{stats.streak.streak}d</span>
            </div>
          </div>
        </div>

        {/* Speech Bubble Content */}
        <div className="px-6 pt-4 pb-6 text-center space-y-4">
          <div className="rounded-2xl bg-[#FAFBF7] border border-[#E6ECE7] px-4 py-3.5">
            <h2
              id="padhakoo-alert-title"
              className="text-lg font-extrabold text-[#1F2A24] leading-snug text-balance"
            >
              {alert.title}
            </h2>
            <p className="mt-1.5 text-sm text-[#4C5951] leading-relaxed">
              {alert.body}
            </p>
          </div>

          {/* Streak quick stats row */}
          <div className="grid grid-cols-2 gap-2 text-left">
            <div className="rounded-xl bg-[#FFF6E8] border border-[#F8DFB4] px-3 py-2 flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#FF6B00] fill-[#FF6B00] shrink-0" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#9A5B00]">Streak</p>
                <p className="text-sm font-extrabold text-[#1F2A24] tabular-nums">{stats.streak.streak} days</p>
              </div>
            </div>
            <div className="rounded-xl bg-[#E6F4EC] border border-[#C8E4D3] px-3 py-2 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#227A52] shrink-0" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#227A52]">Best</p>
                <p className="text-sm font-extrabold text-[#1F2A24] tabular-nums">{stats.streak.longestStreak} days</p>
              </div>
            </div>
          </div>

          {/* Mini 4-slot daily check-in strip */}
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {activeSlots
              .slice()
              .sort()
              .map((slot) => {
                const isCurrent = alert.slot === slot;
                return (
                  <span
                    key={slot}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums ${
                      isCurrent
                        ? 'bg-[#227A52] text-white'
                        : 'bg-[#F1F5F2] text-[#5F6B63]'
                    }`}
                  >
                    {formatReminderSlotLabel(slot)}
                  </span>
                );
              })}
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleStartNow}
              className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] active:scale-[0.99] transition-all shadow-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{alert.ctaLabel || 'Start 25m focus'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[40px] rounded-xl text-xs font-bold text-[#5F6B63] hover:text-[#1F2A24] hover:bg-[#F3F6F3] transition-colors cursor-pointer"
            >
              I&apos;ll be back in a bit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
