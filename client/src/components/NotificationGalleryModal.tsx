import { useState } from 'react';
import { Play, X } from 'lucide-react';
import {
  BIRD_CUTOUT_IMAGES,
  PADHAKOO_NOTIFICATIONS,
  interpolateNotification,
  type NotificationCategory,
} from '@shared/notifications';
import { useApp } from '@/context/AppContext';
import { FireIcon3D } from './FireIcon3D';

const TABS: Array<{ id: 'all' | NotificationCategory; label: string }> = [
  { id: 'all', label: 'All (32)' },
  { id: 'midnight', label: 'Midnight (5)' },
  { id: 'morning', label: 'Morning (5)' },
  { id: 'midmorning', label: '9 AM (5)' },
  { id: 'prenoon', label: '11 AM (5)' },
  { id: 'risk', label: 'Streak Risk (5)' },
  { id: 'celebrate', label: 'Wins (7)' },
];

export function NotificationGalleryModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { data, stats, showPadhakooAlert } = useApp();
  const [tab, setTab] = useState<'all' | NotificationCategory>('all');

  if (!open) return null;

  const list =
    tab === 'all'
      ? PADHAKOO_NOTIFICATIONS
      : PADHAKOO_NOTIFICATIONS.filter((n) => n.category === tab);

  const openPreviewAt = (idx: number) => {
    const template = list[idx];
    if (!template) return;
    const rendered = interpolateNotification(template, {
      name: data.profile?.name || 'champion',
      streak: Math.max(1, stats.streak.streak || 7),
      rem: Math.max(1, 25 - stats.todayMinutes),
      bonus: Math.max(15, stats.todayBonusMinutes || 30),
    });

    showPadhakooAlert({
      title: rendered.title,
      body: rendered.body,
      mood: rendered.mood,
      badgeLabel: rendered.badgeLabel,
      ctaLabel: rendered.ctaLabel,
      bird: rendered.bird,
      animation: rendered.animation,
      fireTier: rendered.fireTier,
      comicEffect: rendered.comicEffect,
      onNextVariant: () => openPreviewAt((idx + 1) % list.length),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-3xl bg-white shadow-2xl border border-[#E6ECE7] overflow-hidden animate-gentle-in">
        <div className="px-6 py-4 border-b border-[#E6ECE7] flex items-center justify-between gap-3">
          <div>
            <h2 id="gallery-title" className="text-lg font-extrabold text-[#1F2A24]">
              Padhakoo Notification Studio (32 animations)
            </h2>
            <p className="text-xs text-[#5F6B63]">
              Tap any card to preview the live 3D bird animation, comic stickers, and 3D/4D flame!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gallery"
            className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-[#F1F5F2] text-[#5F6B63] hover:text-[#1F2A24] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#E6ECE7] flex items-center gap-1.5 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[#227A52] text-white'
                  : 'bg-[#F3F6F3] text-[#5F6B63] hover:text-[#1F2A24]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {list.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openPreviewAt(idx)}
              className="text-left rounded-2xl bg-[#FAFBF7] border border-[#E6ECE7] hover:border-[#227A52] hover:bg-[#F3FAF6] p-3 flex items-center gap-3 transition-colors cursor-pointer group"
            >
              <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                <img
                  src={BIRD_CUTOUT_IMAGES[item.bird]}
                  alt=""
                  className="w-14 h-14 object-contain group-hover:scale-110 transition-transform"
                />
                <span className="absolute -bottom-1 -right-1">
                  <FireIcon3D tier={item.fireTier} size={20} />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#227A52]">
                    {item.badgeLabel}
                  </span>
                  <span className="text-[10px] font-semibold text-[#7C8980]">
                    · {item.animation}
                  </span>
                </div>
                <p className="text-xs font-extrabold text-[#1F2A24] truncate mt-0.5">
                  {item.title}
                </p>
                <p className="text-[11px] text-[#5F6B63] line-clamp-2 mt-0.5">
                  {item.shortLine}
                </p>
              </div>
              <Play className="w-4 h-4 text-[#227A52] shrink-0 opacity-60 group-hover:opacity-100" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
