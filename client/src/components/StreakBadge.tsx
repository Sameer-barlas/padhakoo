import { resolveFireTier } from '@shared/notifications';
import { useApp } from '@/context/AppContext';
import { FireIcon3D } from './FireIcon3D';

/**
 * Prominent top-bar Duolingo-style streak pill with volumetric 3D/4D fire icons.
 * Clicking opens the animated Padhakoo bird streak view.
 */
export function StreakBadge({ compact = false }: { compact?: boolean }) {
  const { data, stats, showPadhakooAlert } = useApp();

  const name = data.profile?.name || 'champion';
  const { streak, status, longestStreak } = stats.streak;
  const isDone = status === 'done_today';
  const isAtRisk = status === 'at_risk' && streak > 0;
  const isActive = status === 'active' && streak > 0;
  const minsLeft = Math.max(1, 15 - stats.todayMinutes);
  const tier = resolveFireTier(streak, status, stats.todayBonusMinutes > 0);

  const cls =
    tier === 'super'
      ? 'bg-gradient-to-r from-[#0EA5E9] via-[#7C3AED] to-[#F59E0B] text-white shadow-[0_4px_16px_rgba(124,58,237,0.35)] hover:brightness-105'
      : isDone
        ? 'bg-gradient-to-r from-[#FF6B00] to-[#F5A524] text-white shadow-[0_4px_14px_rgba(255,107,0,0.32)] hover:brightness-105'
        : isAtRisk
          ? 'bg-gradient-to-r from-[#FFF0E0] to-[#FFE4E6] text-[#B91C1C] border border-[#FB923C] shadow-xs hover:brightness-98'
          : isActive
            ? 'bg-[#FEF5E4] text-[#9A5B00] border border-[#F6DFB0] hover:bg-[#FDECCB]'
            : 'bg-white text-[#5F6B63] border border-[#E2E8E4] hover:text-[#1F2A24]';

  const label = isDone
    ? `${streak}-day streak lit today`
    : isAtRisk
      ? `${streak}-day streak at risk!`
      : isActive
        ? `${streak}-day streak — study ${minsLeft}m today`
        : 'Start your streak today';

  const handleClick = () => {
    if (tier === 'super') {
      showPadhakooAlert({
        title: `4D SUPER FLAME! ${streak}-day legend!`,
        body: `Insane focus, ${name}! Your flame evolved into cosmic plasma! Best streak: ${longestStreak} day${longestStreak === 1 ? '' : 's'}. Keep going for even more Bonus XP!`,
        mood: 'cheer',
        badgeLabel: '4D SUPER FLAME',
        ctaLabel: 'Keep flying!',
        bird: 'party',
        animation: 'party',
        fireTier: 'super',
        comicEffect: 'confetti',
      });
    } else if (isDone) {
      showPadhakooAlert({
        title: `${streak}-day streak lit today!`,
        body: `Awesome work, ${name}! Today's flame is blazing bright. Best streak so far: ${longestStreak} day${longestStreak === 1 ? '' : 's'}. Hit 7 days or Bonus mode to unlock the 4D Super Flame!`,
        mood: 'cheer',
        badgeLabel: 'FLAME LIT TODAY',
        ctaLabel: 'Earn bonus XP',
        bird: 'party',
        animation: 'bounce',
        fireTier: 'lit',
        comicEffect: 'confetti',
      });
    } else if (isAtRisk) {
      showPadhakooAlert({
        title: `EMERGENCY: Save your ${streak}-day flame!`,
        body: `${name}, Padhakoo is panicking! Study just ${minsLeft} more minute${minsLeft === 1 ? '' : 's'} today to rescue your ${streak}-day streak before it burns out.`,
        mood: 'alert',
        badgeLabel: 'STREAK AT RISK',
        ctaLabel: `Save my ${streak}-day streak`,
        bird: 'dramatic',
        animation: 'shake',
        fireTier: 'risk',
        comicEffect: 'embers',
      });
    } else if (isActive) {
      showPadhakooAlert({
        title: `Keep your ${streak}-day flame burning!`,
        body: `You're on a roll, ${name}! Just ${minsLeft} minute${minsLeft === 1 ? '' : 's'} of focus today extends your streak to ${streak + 1} days.`,
        mood: 'focus',
        badgeLabel: 'EXTEND STREAK',
        ctaLabel: 'Light today’s flame',
        bird: 'wave',
        animation: 'peek',
        fireTier: 'lit',
        comicEffect: 'sparks',
      });
    } else {
      showPadhakooAlert({
        title: 'Ignite your first 3D streak flame!',
        body: `Hey ${name}, just 15 focused minutes today lights up Day 1 of your streak. Reach 7 days to unlock the mythic 4D Super Flame!`,
        mood: 'logo',
        badgeLabel: 'START STREAK',
        ctaLabel: 'Start 25m focus',
        bird: 'wave',
        animation: 'bounce',
        fireTier: 'idle',
        comicEffect: 'sparks',
      });
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1.5 rounded-full font-extrabold tabular-nums transition-all cursor-pointer shrink-0 active:scale-95 ${
        compact ? 'h-9 pl-1.5 pr-3 text-sm' : 'h-10 pl-1.5 pr-3.5 text-sm'
      } ${cls}`}
    >
      <FireIcon3D
        tier={tier}
        size={compact ? 26 : 30}
        withSparks={tier === 'super' || tier === 'risk'}
      />
      <span>{streak}</span>
      {!compact ? (
        <span className="hidden sm:inline font-bold text-xs opacity-95">
          {isAtRisk
            ? 'at risk!'
            : tier === 'super'
              ? 'super flame'
              : isDone
                ? 'day streak'
                : streak === 1
                  ? 'day'
                  : 'days'}
        </span>
      ) : null}
      {isAtRisk && compact ? (
        <span className="text-[11px] font-black leading-none">!</span>
      ) : null}
    </button>
  );
}
