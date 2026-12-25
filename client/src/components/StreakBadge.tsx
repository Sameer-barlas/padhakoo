import { Flame } from 'lucide-react';
import { useApp } from '@/context/AppContext';

/**
 * Prominent top-bar Duolingo-style streak fire badge.
 * Shows current streak count and flame state (lit, pending, at-risk, or ready).
 * Clicking opens the Padhakoo streak detail & motivational popup.
 */
export function StreakBadge({ compact = false }: { compact?: boolean }) {
  const { data, stats, showPadhakooAlert } = useApp();

  const name = data.profile?.name || 'champion';
  const { streak, status, longestStreak } = stats.streak;
  const isDone = status === 'done_today';
  const isAtRisk = status === 'at_risk' && streak > 0;
  const isActive = status === 'active' && streak > 0;
  const minsLeft = Math.max(1, 15 - stats.todayMinutes);

  const cls = isDone
    ? 'bg-gradient-to-r from-[#FF6B00] to-[#F5A524] text-white shadow-xs hover:brightness-105'
    : isAtRisk
      ? 'bg-[#FFF0E0] text-[#C2410C] border border-[#FB923C] shadow-xs hover:bg-[#FFE4C4]'
      : isActive
        ? 'bg-[#FEF5E4] text-[#9A5B00] border border-[#F6DFB0] hover:bg-[#FDECCB]'
        : 'bg-[#F1F5F2] text-[#5F6B63] border border-[#E2E8E4] hover:text-[#1F2A24]';

  const label = isDone
    ? `${streak}-day streak lit today`
    : isAtRisk
      ? `${streak}-day streak at risk!`
      : isActive
        ? `${streak}-day streak — study ${minsLeft}m today`
        : 'Start your streak today';

  const handleClick = () => {
    if (isDone) {
      showPadhakooAlert({
        title: `🔥 ${streak}-day streak lit!`,
        body: `Awesome work, ${name}! Today's flame is glowing bright. Best streak so far: ${longestStreak} day${longestStreak === 1 ? '' : 's'}. Go past your target for Bonus XP!`,
        mood: 'cheer',
        badgeLabel: 'FLAME LIT TODAY',
        ctaLabel: 'Earn bonus XP',
      });
    } else if (isAtRisk) {
      showPadhakooAlert({
        title: `🔥 Save your ${streak}-day streak!`,
        body: `${name}, your flame is flickering! Study just ${minsLeft} more minute${minsLeft === 1 ? '' : 's'} today to keep your ${streak}-day streak alive.`,
        mood: 'alert',
        badgeLabel: 'STREAK AT RISK',
        ctaLabel: `Save my ${streak}-day streak`,
      });
    } else if (isActive) {
      showPadhakooAlert({
        title: `Keep your ${streak}-day flame burning!`,
        body: `You're on a roll, ${name}! Just ${minsLeft} minute${minsLeft === 1 ? '' : 's'} of focus today extends your streak to ${streak + 1} days.`,
        mood: 'focus',
        badgeLabel: 'EXTEND STREAK',
        ctaLabel: 'Light today’s flame',
      });
    } else {
      showPadhakooAlert({
        title: 'Light your first streak flame!',
        body: `Hey ${name}, just 15 focused minutes today lights up Day 1 of your streak. Padhakoo is cheering for you!`,
        mood: 'logo',
        badgeLabel: 'START STREAK',
        ctaLabel: 'Start 25m focus',
      });
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1.5 rounded-full font-extrabold tabular-nums transition-all cursor-pointer shrink-0 ${
        compact ? 'h-9 px-3 text-sm' : 'h-10 px-3.5 text-sm'
      } ${cls}`}
    >
      <Flame
        className={`shrink-0 ${compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'} ${
          isDone
            ? 'fill-white text-white'
            : isAtRisk
              ? 'fill-[#EA580C] text-[#EA580C] animate-flame-pulse'
              : isActive
                ? 'fill-[#F5A524] text-[#D97706]'
                : 'text-[#849188]'
        }`}
      />
      <span>{streak}</span>
      {!compact ? (
        <span className="hidden sm:inline font-bold text-xs opacity-95">
          {isAtRisk ? 'at risk!' : isDone ? 'day streak' : streak === 1 ? 'day' : 'days'}
        </span>
      ) : null}
      {isAtRisk && compact ? (
        <span className="text-[11px] font-black leading-none">!</span>
      ) : null}
    </button>
  );
}
