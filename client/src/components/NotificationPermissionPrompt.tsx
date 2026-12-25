import { useEffect, useState } from 'react';
import { BellRing, Check, Loader2, Timer, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MASCOT_MOOD_IMAGES } from '@shared/constants';
import {
  getOrCreatePushSubscription,
  requestPersistentStorage,
  showLocalTimerNotification,
  syncPushSubscriptionWithServer,
} from '@/lib/pwa';
import { FireIcon3D } from './FireIcon3D';
import { PadhakooAnimatedBird } from './PadhakooAnimatedBird';

const WELCOME_DISMISS_KEY = 'padhakoo.notifPromptDismissedAt.v1';
const TIMER_DISMISS_KEY = 'padhakoo.timerNotifPromptDismissedAt.v1';

/**
 * Politely asks the user for notification permission with a clear, friendly prompt:
 * 1) Shortly after entering Padhakoo ('welcome' mode, 24h cooldown on dismiss)
 * 2) Right when starting a timer ('timer' mode, 12h cooldown on dismiss) or on tap
 */
export function NotificationPermissionPrompt() {
  const {
    data,
    timer,
    notifPromptContext,
    openNotifPrompt,
    closeNotifPrompt,
    refreshNotifPermission,
    syncTimerAlarmNow,
    updateSettings,
    refreshPushSync,
    showToast,
    padhakooAlert,
  } = useApp();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data.profile) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'default') return;

    const timerId = window.setTimeout(() => {
      if (Notification.permission === 'default') {
        openNotifPrompt('welcome', false);
      }
    }, 1800);

    return () => window.clearTimeout(timerId);
  }, [data.profile, openNotifPrompt]);

  if (!notifPromptContext || padhakooAlert) return null;

  const isTimerContext = notifPromptContext === 'timer';
  const timerRunning = timer.phase === 'focus' || timer.phase === 'break';

  const handleDismiss = () => {
    closeNotifPrompt();
    try {
      const key = isTimerContext ? TIMER_DISMISS_KEY : WELCOME_DISMISS_KEY;
      window.localStorage.setItem(key, String(Date.now()));
    } catch {
      // Ignore storage failures
    }
  };

  const handleAllow = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      refreshNotifPermission();

      if (perm === 'granted') {
        requestPersistentStorage();
        updateSettings({ reminderEnabled: true });
        refreshPushSync();

        if (timerRunning) {
          await syncTimerAlarmNow(timer);
          if (data.accountUsername) {
            void syncPushSubscriptionWithServer().then((r) => {
              if (r.ok) refreshPushSync();
            });
          }
          showToast("All set! We'll notify you when your timer finishes — even on another app.");
        } else {
          if (data.accountUsername) {
            void syncPushSubscriptionWithServer().then((r) => {
              if (r.ok) refreshPushSync();
            });
          } else {
            // Guest mode still gets Web Push subscription for closed-app timer alerts
            void getOrCreatePushSubscription();
          }
          const name = data.profile?.name || 'champion';
          void showLocalTimerNotification(
            `Welcome aboard, ${name}!`,
            "Your timers will notify you even when Padhakoo is closed, and we'll help protect your streak!",
            {
              image: MASCOT_MOOD_IMAGES.cheer,
              mood: 'cheer',
              tag: 'padhakoo-welcome',
              ctaLabel: 'Start 25m focus',
              url: '/timer',
            }
          );
          showToast('Awesome! Background timer & streak notifications are now active.');
        }

        closeNotifPrompt();
      } else {
        handleDismiss();
        showToast(
          timerRunning
            ? 'Timer is still running! Enable notifications in browser settings anytime for alerts.'
            : 'No problem — you can enable alerts anytime in Settings.'
        );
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
            {isTimerContext ? <Timer className="w-3.5 h-3.5" /> : <BellRing className="w-3.5 h-3.5" />}
            <span>{isTimerContext ? 'Background timer alerts' : 'Timer & streak alerts'}</span>
          </span>

          <div className="mt-2 relative flex items-end justify-center">
            <PadhakooAnimatedBird bird="wave" animation="peek" effect="sparks" size={160} />
            <div className="absolute bottom-2 -right-2">
              <FireIcon3D tier="lit" size={44} withSparks />
            </div>
          </div>
        </div>

        <div className="px-6 pt-3 pb-6 text-center space-y-4">
          <div>
            <h2 id="notif-prompt-title" className="text-xl font-extrabold text-[#1F2A24] leading-snug">
              {isTimerContext && timerRunning
                ? 'Timer started! Alert you when it ends?'
                : 'Get alerted even on other apps?'}
            </h2>
            <p className="mt-1.5 text-sm text-[#5F6B63] leading-relaxed">
              {isTimerContext
                ? "Switch to your notes app or close Padhakoo anytime — your timer keeps going and we'll notify you right when time is up."
                : 'Your timer never stops when you close the app. Allow notifications so Padhakoo alerts you when focus ends and guards your streak.'}
            </p>
          </div>

          <ul className="text-left text-xs font-semibold text-[#3C4A42] space-y-2 bg-[#FAFBF7] border border-[#E6ECE7] rounded-2xl p-3.5">
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-[#227A52] shrink-0 mt-0.5" />
              <span>Timer keeps running if you close Padhakoo or switch apps</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-[#227A52] shrink-0 mt-0.5" />
              <span>Instant alert with vibration when focus or break ends</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-4 h-4 text-[#227A52] shrink-0 mt-0.5" />
              <span>Gentle streak reminders (quiet once your daily goal is done)</span>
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
              <span>
                {busy
                  ? 'Turning on...'
                  : isTimerContext
                    ? 'Yes, alert me when it ends'
                    : 'Allow notifications'}
              </span>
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
