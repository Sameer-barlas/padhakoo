import { useEffect, useState } from 'react';
import { BellRing, Check, Loader2, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MASCOT_MOOD_IMAGES } from '@shared/constants';
import { showLocalTimerNotification, syncPushSubscriptionWithServer } from '@/lib/pwa';
import { FireIcon3D } from './FireIcon3D';
import { PadhakooAnimatedBird } from './PadhakooAnimatedBird';

const DISMISS_KEY = 'padhakoo.notifPromptDismissedAt.v1';
const DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000; // Re-ask softly after 24h if still default

/**
 * Automatically and politely asks the user for notification permission
 * shortly after entering Padhakoo (when Notification.permission === 'default').
 */
export function NotificationPermissionPrompt() {
  const { data, updateSettings, refreshPushSync, showToast, padhakooAlert } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data.profile) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'default') return;

    try {
      const lastDismissed = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
      if (lastDismissed > 0 && Date.now() - lastDismissed < DISMISS_COOLDOWN_MS) {
        return;
      }
    } catch {
      // Ignore storage failures
    }

    const timer = window.setTimeout(() => {
      if (Notification.permission === 'default') {
        setOpen(true);
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [data.profile]);

  if (!open || padhakooAlert) return null;

  const handleDismiss = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage failures
    }
  };

  const handleAllow = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        updateSettings({ reminderEnabled: true });
        refreshPushSync();
        if (data.accountUsername) {
          void syncPushSubscriptionWithServer().then((r) => {
            if (r.ok) refreshPushSync();
          });
        }
        const name = data.profile?.name || 'champion';
        void showLocalTimerNotification(
          `Welcome aboard, ${name}!`,
          'Padhakoo will now guard your streak flame with funny reminders & celebrate your wins!',
          {
            image: MASCOT_MOOD_IMAGES.cheer,
            mood: 'cheer',
            tag: 'padhakoo-welcome',
            ctaLabel: 'Start 25m focus',
            url: '/timer',
          }
        );
        showToast('Awesome! Padhakoo notifications are now active.');
        setOpen(false);
      } else {
        handleDismiss();
        showToast('No problem — you can enable alerts anytime in Settings.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[58] flex items-center justify-center bg-black/50 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-prompt-title"
    >
      <div className="w-full max-w-sm rounded-[28px] bg-white shadow-2xl border border-white/80 overflow-hidden animate-padhakoo-pop relative">
        <div className="relative bg-gradient-to-b from-[#E6F4EC] via-[#F2FBF6] to-[#FFF6E5] px-6 pt-5 pb-3 flex flex-col items-center">
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Not now"
            className="absolute right-3.5 top-3.5 w-9 h-9 inline-flex items-center justify-center rounded-full bg-white/80 text-[#5F6B63] hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#227A52] text-white px-3 py-1 text-[11px] font-extrabold tracking-wider uppercase">
            <BellRing className="w-3.5 h-3.5" />
            <span>Protect your streak</span>
          </span>

          <div className="mt-2 relative flex items-end justify-center">
            <PadhakooAnimatedBird bird="wave" animation="peek" effect="sparks" size={168} />
            <div className="absolute bottom-2 -right-2">
              <FireIcon3D tier="lit" size={44} withSparks />
            </div>
          </div>
        </div>

        <div className="px-6 pt-3 pb-6 text-center space-y-4">
          <div>
            <h2 id="notif-prompt-title" className="text-xl font-extrabold text-[#1F2A24] leading-snug">
              Let Padhakoo guard your flame?
            </h2>
            <p className="mt-1.5 text-sm text-[#5F6B63] leading-relaxed">
              Get funny, motivating reminders so your study streak never breaks — even when the app is closed.
            </p>
          </div>

          <ul className="text-left text-xs font-semibold text-[#3C4A42] space-y-2 bg-[#FAFBF7] border border-[#E6ECE7] rounded-2xl p-3.5">
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#227A52] shrink-0" />
              <span>Smart daily check-ins at the times you choose</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#227A52] shrink-0" />
              <span>Fresh, motivating streak nudges every day</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#227A52] shrink-0" />
              <span>Automatically quiet once your daily goal is done</span>
            </li>
          </ul>

          <div className="space-y-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAllow()}
              className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#227A52] text-white text-base font-extrabold hover:bg-[#1B6443] disabled:opacity-60 transition-all shadow-md cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <BellRing className="w-4 h-4" />}
              <span>{busy ? 'Turning on...' : 'Yes, keep my streak alive!'}</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="w-full min-h-[38px] rounded-xl text-xs font-bold text-[#5F6B63] hover:text-[#1F2A24] cursor-pointer"
            >
              Not right now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
