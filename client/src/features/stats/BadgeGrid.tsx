import { Award } from 'lucide-react';
import type { BadgeInfo } from '@/lib/stats';

export function BadgeGrid({ badges }: { badges: BadgeInfo[] }) {
  const earnedCount = badges.filter((b) => b.earned).length;

  return (
    <section className="card-surface p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3 mb-4">
        <h2 className="text-lg font-extrabold text-[#1F2A24]">Milestones</h2>
        <span className="text-sm font-semibold text-[#5F6B63] tabular-nums">
          {earnedCount} / {badges.length} earned
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {badges.map((badge) => (
          <div
            key={badge.id}
            className={`rounded-xl p-3.5 transition-colors ${
              badge.earned
                ? 'bg-[#E6F4EC] text-[#1F2A24]'
                : 'bg-[#FAFBF7] text-[#5F6B63]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  badge.earned
                    ? 'bg-[#227A52] text-white'
                    : 'bg-[#E6ECE7] text-[#5F6B63]'
                }`}
              >
                <Award className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-snug">{badge.title}</p>
                <p className="text-xs text-[#5F6B63] mt-0.5 leading-snug">{badge.description}</p>
                <p className={`text-xs font-bold mt-1.5 tabular-nums ${badge.earned ? 'text-[#227A52]' : 'text-[#5F6B63]'}`}>
                  {badge.progress}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
