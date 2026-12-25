import { useNavigate } from 'react-router-dom';
import { BellRing, Play, Shuffle, Sparkles, Trophy, X } from 'lucide-react';
import { DEFAULT_REMINDER_SLOTS, formatReminderSlotLabel, type MascotMood } from '@shared/constants';
import {
  resolveFireTier,
  type BirdAnimationStyle,
  type BirdCutoutId,
  type ComicEffect,
  type FireTier,
} from '@shared/notifications';
import { useApp } from '@/context/AppContext';
import { FireIcon3D } from './FireIcon3D';
import { PadhakooAnimatedBird } from './PadhakooAnimatedBird';

export interface PadhakooAlertPayload {
  title: string;
  body: string;
  mood: MascotMood;
  badgeLabel: string;
  ctaLabel: string;
  slot?: string;
  bird?: BirdCutoutId;
  animation?: BirdAnimationStyle;
  fireTier?: FireTier;
  comicEffect?: ComicEffect;
  onNextVariant?: () => void;
}

function defaultBirdForMood(mood: MascotMood): {
  bird: BirdCutoutId;
  animation: BirdAnimationStyle;
  effect: ComicEffect;
} {
  if (mood === 'alert') return { bird: 'dramatic', animation: 'shake', effect: 'embers' };
  if (mood === 'cheer') return { bird: 'party', animation: 'party', effect: 'confetti' };
  if (mood === 'focus') return { bird: 'sleepy', animation: 'cozy', effect: 'zzz' };
  return { bird: 'wave', animation: 'peek', effect: 'sparks' };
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

  const fallback = defaultBirdForMood(alert.mood);
  const bird = alert.bird || fallback.bird;
  const animation = alert.animation || fallback.animation;
  const effect = alert.comicEffect || fallback.effect;
  const fireTier =
    alert.fireTier ||
    resolveFireTier(stats.streak.streak, stats.streak.status, stats.todayBonusMinutes > 0);

  const isSuper = fireTier === 'super';
  const isRisk = fireTier === 'risk' || alert.mood === 'alert';
  const isCheer = alert.mood === 'cheer';

  const heroBg = isSuper
    ? 'from-[#E0F2FE] via-[#F3E8FF] to-[#FEF3C7]'
    : isRisk
      ? 'from-[#FEE2E2] via-[#FFF3E0] to-[#FEF9EC]'
      : isCheer
        ? 'from-[#E6F4EC] via-[#F3FCF7] to-[#FFF6E5]'
        : 'from-[#EAF4F0] via-[#F6FBF8] to-[#FAFBF7]';

  const badgeClass = isSuper
    ? 'bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#F59E0B] text-white'
    : isRisk
      ? 'bg-gradient-to-r from-[#DC2626] to-[#F97316] text-white'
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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="padhakoo-alert-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-[28px] bg-white shadow-[0_24px_70px_rgba(0,0,0,0.32)] border border-white/80 overflow-hidden animate-padhakoo-pop relative">
        {/* Top 3D Cartoon Bird Stage — Transparent Cutout with NO Square Box! */}
        <div className={`relative bg-gradient-to-b ${heroBg} px-6 pt-5 pb-3 flex flex-col items-center overflow-hidden`}>
          {/* Soft glowing radial spotlight behind transparent bird */}
          <span
            aria-hidden="true"
            className="absolute top-12 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-white/65 blur-2xl pointer-events-none"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Padhakoo reminder"
            className="absolute right-3.5 top-3.5 z-20 w-9 h-9 inline-flex items-center justify-center rounded-full bg-white/85 text-[#5F6B63] hover:bg-white hover:text-[#1F2A24] transition-colors cursor-pointer shadow-xs"
          >
            <X className="w-4 h-4" />
          </button>

          <span
            className={`relative z-20 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-extrabold tracking-wider uppercase shadow-sm ${badgeClass}`}
          >
            {isSuper || isCheer ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : (
              <BellRing className="w-3.5 h-3.5" />
            )}
            <span>{alert.badgeLabel}</span>
          </span>

          <div className="mt-2 relative flex items-end justify-center">
            <PadhakooAnimatedBird
              bird={bird}
              animation={animation}
              effect={effect}
              size={188}
            />
            {/* Floating 3D/4D Flame Badge beside bird */}
            <div className="absolute -bottom-1 -right-1 z-30 flex items-center gap-1 rounded-full bg-white/95 pl-1 pr-2.5 py-1 shadow-lg border border-white tabular-nums">
              <FireIcon3D tier={fireTier} size={28} withSparks />
              <span className="text-xs font-extrabold text-[#1F2A24]">
                {stats.streak.streak}d
              </span>
            </div>
          </div>
        </div>

        {/* Speech Bubble Content */}
        <div className="px-5 pt-4 pb-5 text-center space-y-3.5">
          <div className="relative rounded-2xl bg-[#FAFBF7] border border-[#E6ECE7] px-4 py-3.5 shadow-xs">
            {/* Little speech-bubble tail pointing up to the bird */}
            <span
              aria-hidden="true"
              className="w-3.5 h-3.5 bg-[#FAFBF7] border-l border-t border-[#E6ECE7] rotate-45 absolute -top-2 left-1/2 -translate-x-1/2"
            />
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

          {/* 3D Flame & Best Streak Cards */}
          <div className="grid grid-cols-2 gap-2 text-left">
            <div className="rounded-xl bg-gradient-to-br from-[#FFF8EB] to-[#FFF1D6] border border-[#F8DFB4] px-3 py-2 flex items-center gap-2">
              <FireIcon3D tier={fireTier} size={30} />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#9A5B00]">Streak</p>
                <p className="text-sm font-extrabold text-[#1F2A24] tabular-nums">{stats.streak.streak} days</p>
              </div>
            </div>
            <div className="rounded-xl bg-[#E6F4EC] border border-[#C8E4D3] px-3 py-2 flex items-center gap-2">
              <Trophy className="w-6 h-6 text-[#227A52] shrink-0" />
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
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${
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

          <div className="space-y-2 pt-0.5">
            <button
              type="button"
              onClick={handleStartNow}
              className={`w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl text-white text-base font-extrabold active:scale-[0.99] transition-all shadow-md cursor-pointer ${
                isSuper
                  ? 'bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#F59E0B] hover:brightness-105'
                  : isRisk
                    ? 'bg-gradient-to-r from-[#DC2626] to-[#F97316] hover:brightness-105'
                    : 'bg-[#227A52] hover:bg-[#1B6443]'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{alert.ctaLabel || 'Start 25m focus'}</span>
            </button>

            <div className="flex items-center justify-center gap-2">
              {alert.onNextVariant ? (
                <button
                  type="button"
                  onClick={alert.onNextVariant}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#F3F6F3] text-xs font-bold text-[#1F2A24] hover:bg-[#E6ECE7] transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Next message</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] px-3.5 rounded-xl text-xs font-bold text-[#5F6B63] hover:text-[#1F2A24] hover:bg-[#F3F6F3] transition-colors cursor-pointer"
              >
                Maybe later
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
