import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { BellRing, CheckCircle2, Download, ExternalLink, LayoutGrid, Loader2, LogOut, RefreshCw, Send, Sparkles, Trash2, Upload } from 'lucide-react';
import { DEFAULT_REMINDER_SLOTS, formatReminderSlotLabel } from '@shared/constants';
import { resolveFireTier } from '@shared/notifications';
import { FireIcon3D } from '@/components/FireIcon3D';
import { NotificationGalleryModal } from '@/components/NotificationGalleryModal';
import { PadhakooAnimatedBird } from '@/components/PadhakooAnimatedBird';
import { launchPopoutWidget } from '@/components/PadhakooFloatingWidget';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { useApp } from '@/context/AppContext';
import { AuthModal } from '@/features/sync/AuthModal';
import { apiRequest } from '@/lib/api';
import { getAppBuildInfo } from '@/lib/appUpdate';
import { syncPushSubscriptionWithServer } from '@/lib/pwa';
import { buildBackupPayload, parseBackupFile } from '@/lib/storage';

interface PushStatusResponse {
  configured: boolean;
  subscriptionCount: number;
  schedulerActive: boolean;
  timezone: string;
  lastSentAt: string | null;
  lastSentSlot: string | null;
}

export function SettingsPage() {
  const {
    data,
    stats,
    health,
    syncStatus,
    syncError,
    isOnline,
    setProfileName,
    updateCustomDurations,
    updateSettings,
    sendTestNotification,
    sendServerTestPush,
    pushSyncKey,
    refreshPushSync,
    availableUpdate,
    checkingUpdate,
    runUpdateCheck,
    installPendingUpdate,
    importBackupData,
    resetAllData,
    triggerSync,
    logoutAccount,
    deleteAccountAndClear,
    showToast,
  } = useApp();

  const [nameInput, setNameInput] = useState(data.profile?.name || '');
  const [authOpen, setAuthOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [serverPushBusy, setServerPushBusy] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushStatusResponse | null>(null);
  const [logoutWarning, setLogoutWarning] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const buildInfo = getAppBuildInfo();
  const notifPermission =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported';

  const pushNotSetUp = health !== null && !health.pushConfigured;
  const authNotSetUp = health !== null && (!health.dbConfigured || !health.authConfigured);

  useEffect(() => {
    if (!data.accountUsername || pushNotSetUp) {
      setPushStatus(null);
      return;
    }
    let cancelled = false;
    void apiRequest<PushStatusResponse>('/api/push/status', {
      method: 'GET',
      timeoutMs: 15_000,
    }).then((res) => {
      if (!cancelled && res.ok && res.data) {
        setPushStatus(res.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [data.accountUsername, pushNotSetUp, pushSyncKey]);

  const selectedSlots =
    Array.isArray(data.settings.reminderTimes) && data.settings.reminderTimes.length > 0
      ? data.settings.reminderTimes
      : [...DEFAULT_REMINDER_SLOTS];

  const handleSaveName = () => {
    const clean = nameInput.trim();
    if (!clean) return;
    setProfileName(clean);
    showToast('Name updated.');
  };

  const handleToggleSlot = (slot: string) => {
    const exists = selectedSlots.includes(slot);
    if (exists && selectedSlots.length === 1) {
      showToast('Keep at least one daily reminder time active.');
      return;
    }
    const next = exists
      ? selectedSlots.filter((s) => s !== slot)
      : [...selectedSlots, slot].sort();
    updateSettings({
      reminderTimes: next,
      reminderTime: next[0] || '09:00',
    });
  };

  const handleToggleReminder = async (enabled: boolean) => {
    setReminderError(null);
    if (!enabled) {
      updateSettings({ reminderEnabled: false });
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            await apiRequest('/api/push/subscribe', {
              method: 'DELETE',
              timeoutMs: 15_000,
              body: JSON.stringify({ endpoint: sub.endpoint }),
            });
            await sub.unsubscribe();
          }
        }
      } catch {
        // Ignore unsubscribe error
      }
      showToast('Daily Padhakoo reminders paused.');
      return;
    }

    if (!('Notification' in window)) {
      setReminderError('This browser does not support notifications.');
      return;
    }

    setReminderBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setReminderError('Notifications were blocked. Allow them in your browser settings to turn reminders on.');
        return;
      }

      // Always turn on local foreground notifications once permission is granted
      updateSettings({ reminderEnabled: true });

      // Also subscribe to background Web Push when signed in and MongoDB push keys are ready
      let pushSubscribed = false;
      if (data.accountUsername && !pushNotSetUp) {
        const subRes = await syncPushSubscriptionWithServer();
        pushSubscribed = subRes.ok;
        if (subRes.ok) {
          refreshPushSync();
        } else if (subRes.reason) {
          setReminderError(`In-app alerts are ON, but background push needs attention (${subRes.reason}).`);
        }
      }

      const activeLabels = selectedSlots.slice().sort().map(formatReminderSlotLabel).join(', ');
      if (pushSubscribed) {
        showToast(`Padhakoo push & alerts active for ${activeLabels}!`);
      } else {
        showToast(`Padhakoo alerts active for ${activeLabels}!`);
      }
    } catch {
      setReminderError('Browser notifications enabled, though background push could not connect yet.');
    } finally {
      setReminderBusy(false);
    }
  };

  const handleConnectPush = async () => {
    setReminderError(null);
    setReminderBusy(true);
    try {
      if ('Notification' in window && Notification.permission !== 'granted') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          setReminderError('Notifications were blocked. Allow them in your browser settings first.');
          return;
        }
      }
      updateSettings({ reminderEnabled: true });
      const res = await syncPushSubscriptionWithServer();
      if (!res.ok) {
        setReminderError(res.reason || 'Could not subscribe this device for closed-app push.');
        return;
      }
      refreshPushSync();
      showToast('This device is now connected for closed-app Padhakoo push alerts!');
    } finally {
      setReminderBusy(false);
    }
  };

  const handleServerTestPush = async () => {
    setReminderError(null);
    setServerPushBusy(true);
    try {
      const res = await sendServerTestPush();
      if (!res.ok) {
        setReminderError(res.message);
      } else {
        showToast(res.message);
      }
    } finally {
      setServerPushBusy(false);
    }
  };

  const widgetEnabled = data.settings.widgetEnabled ?? true;
  const fireTier = resolveFireTier(stats.streak.streak, stats.streak.status, stats.todayBonusMinutes > 0);
  const widgetBird =
    fireTier === 'risk'
      ? 'dramatic'
      : fireTier === 'super' || stats.streak.status === 'done_today'
        ? 'party'
        : 'wave';

  const handlePopoutWidget = async () => {
    const ok = await launchPopoutWidget({
      streak: stats.streak.streak,
      todayMinutes: stats.todayMinutes,
      goalMinutes: stats.dailyGoalMinutes,
      fireTier,
      bird: widgetBird,
    });
    if (!ok) {
      showToast('Pop-up blocked — allow pop-ups in your browser to float the widget window.');
    } else {
      showToast('Floating Padhakoo widget opened!');
    }
  };

  const handleTestNotification = async () => {
    setReminderError(null);
    const res = await sendTestNotification();
    if (!res.ok) {
      setReminderError(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleExport = () => {
    const payload = buildBackupPayload(data);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `padhakoo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup file downloaded.');
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError(null);
    const text = await file.text();
    const res = parseBackupFile(text);
    if (!res.ok) {
      setBackupError(res.error);
      return;
    }
    importBackupData(res.data);
  };

  const handleLogout = async () => {
    setLogoutWarning(null);
    const res = await logoutAccount();
    if (!res.synced && res.error) {
      setLogoutWarning(res.error);
    }
    showToast('Signed out and cleared local data.');
  };

  const handleDeleteAccount = async () => {
    const res = await deleteAccountAndClear();
    setConfirmDeleteAccount(false);
    if (!res.ok) {
      showToast(res.error || 'Could not delete account.');
      return;
    }
    showToast('Account deleted.');
  };

  const syncStatusText = (() => {
    if (!data.accountUsername) return 'Guest mode (saved locally)';
    if (!isOnline || syncStatus === 'offline') return 'Offline — changes stay safe on this device';
    if (syncStatus === 'syncing') return 'Connecting to server...';
    if (syncStatus === 'failed') return `Sync failed${syncError ? `: ${syncError}` : ''}`;
    if (syncStatus === 'synced') return 'Synced across devices';
    return 'Waiting to sync';
  })();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#1F2A24]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#5F6B63]">
          Customize your timer, Padhakoo daily check-ins, backup, and cross-device account.
        </p>
      </div>

      {/* Profile */}
      <section className="card-surface p-5 md:p-6 space-y-3">
        <h2 className="text-lg font-extrabold text-[#1F2A24]">Your name</h2>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="settings-name" className="sr-only">
            Display name
          </label>
          <input
            id="settings-name"
            type="text"
            minLength={1}
            maxLength={30}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="flex-1 min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm font-semibold text-[#1F2A24]"
          />
          <button
            type="button"
            onClick={handleSaveName}
            disabled={!nameInput.trim()}
            className="min-h-[44px] px-5 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            Save
          </button>
        </div>
      </section>

      {/* Custom Timer Durations */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2A24]">Custom timer</h2>
          <p className="text-sm text-[#5F6B63]">Focus 1–180 min · Break 0–60 min · Rounds 1–12</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="custom-focus" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Focus (min)
            </label>
            <input
              id="custom-focus"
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
            <label htmlFor="custom-break" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Break (min)
            </label>
            <input
              id="custom-break"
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
            <label htmlFor="custom-rounds" className="block text-xs font-bold text-[#5F6B63] mb-1">
              Rounds
            </label>
            <input
              id="custom-rounds"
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

        {/* Sound toggle */}
        <div className="pt-3 border-t border-[#E9EFEA] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[#1F2A24]">Gentle chime sound</p>
            <p className="text-xs text-[#5F6B63]">Plays softly when a focus or break block ends.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={data.settings.soundEnabled}
            onClick={() => updateSettings({ soundEnabled: !data.settings.soundEnabled })}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
              data.settings.soundEnabled ? 'bg-[#227A52]' : 'bg-[#CFD8D2]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                data.settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
            <span className="sr-only">Toggle sound</span>
          </button>
        </div>
      </section>

      {/* Padhakoo 4x Daily Reminders */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2A24]">Padhakoo daily reminders</h2>
            <p className="text-sm text-[#5F6B63]">
              Get motivating check-ins until you finish today&apos;s simple 25-minute minimum goal.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            disabled={reminderBusy}
            aria-checked={data.settings.reminderEnabled}
            onClick={() => void handleToggleReminder(!data.settings.reminderEnabled)}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
              data.settings.reminderEnabled ? 'bg-[#227A52]' : 'bg-[#CFD8D2]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                data.settings.reminderEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
            <span className="sr-only">Toggle daily reminders</span>
          </button>
        </div>

        {/* Real Notification Status Diagnostics */}
        <div className="rounded-2xl bg-[#FAFBF7] border border-[#E6ECE7] p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-bold text-[#1F2A24]">Browser permission</span>
            <span
              className={`font-extrabold px-2.5 py-0.5 rounded-full ${
                notifPermission === 'granted'
                  ? 'bg-[#E6F4EC] text-[#227A52]'
                  : notifPermission === 'denied'
                    ? 'bg-[#F8E7E4] text-[#B43D2C]'
                    : 'bg-[#FEF5E4] text-[#8F5500]'
              }`}
            >
              {notifPermission === 'granted'
                ? 'Allowed'
                : notifPermission === 'denied'
                  ? 'Blocked in browser'
                  : notifPermission === 'unsupported'
                    ? 'Not supported'
                    : 'Needs permission'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-bold text-[#1F2A24]">Closed-app push</span>
            <span
              className={`font-extrabold px-2.5 py-0.5 rounded-full ${
                pushStatus && pushStatus.subscriptionCount > 0
                  ? 'bg-[#E6F4EC] text-[#227A52]'
                  : 'bg-[#F1F5F2] text-[#5F6B63]'
              }`}
            >
              {pushNotSetUp
                ? 'Server DB not connected'
                : !data.accountUsername
                  ? 'Sign in required'
                  : pushStatus
                    ? pushStatus.subscriptionCount > 0
                      ? `Connected (${pushStatus.subscriptionCount} device${pushStatus.subscriptionCount === 1 ? '' : 's'})`
                      : 'Not connected yet'
                    : 'Checking...'}
            </span>
          </div>

          {pushStatus?.lastSentAt ? (
            <p className="text-[11px] text-[#5F6B63]">
              Last reminder sent: {new Date(pushStatus.lastSentAt).toLocaleString()} ({formatReminderSlotLabel(pushStatus.lastSentSlot || '')})
            </p>
          ) : null}
        </div>

        <div>
          <p className="text-sm font-bold text-[#1F2A24] mb-2">Daily check-in times</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DEFAULT_REMINDER_SLOTS.map((slot) => {
              const active = selectedSlots.includes(slot);
              return (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleSlot(slot)}
                  className={`min-h-[44px] rounded-xl text-sm font-extrabold tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#227A52] text-white'
                      : 'bg-[#FAFBF7] text-[#5F6B63] border border-[#E6ECE7] hover:text-[#1F2A24]'
                  }`}
                >
                  {formatReminderSlotLabel(slot)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {notifPermission !== 'granted' || (data.accountUsername && !pushNotSetUp && (!pushStatus || pushStatus.subscriptionCount === 0)) ? (
            <button
              type="button"
              disabled={reminderBusy}
              onClick={() => void handleConnectPush()}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {reminderBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{notifPermission !== 'granted' ? 'Allow notifications' : 'Connect push'}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#E6F4EC] text-[#227A52] text-sm font-bold hover:bg-[#d7ecdf] transition-colors cursor-pointer"
          >
            <BellRing className="w-4 h-4" />
            <span>Test Padhakoo alert</span>
          </button>

          <button
            type="button"
            onClick={() => setGalleryOpen(true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F3E8FF] text-[#6D28D9] text-sm font-bold hover:bg-[#E9D5FF] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Preview all 32 animations</span>
          </button>

          {data.accountUsername && !pushNotSetUp && pushStatus && pushStatus.subscriptionCount > 0 ? (
            <button
              type="button"
              disabled={serverPushBusy}
              onClick={() => void handleServerTestPush()}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#FEF5E4] text-[#8F5500] text-sm font-bold hover:bg-[#fdeccb] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {serverPushBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>Test server push</span>
            </button>
          ) : null}
        </div>

        {pushNotSetUp ? (
          <p className="text-xs font-semibold text-[#6E490A] bg-[#FEF5E4] rounded-xl px-3.5 py-2.5 leading-relaxed">
            Background push when the app is closed activates automatically once <strong>MONGODB_URI</strong> is connected (no manual VAPID keys required). In-app reminders still fire while Padhakoo is open!
          </p>
        ) : !data.accountUsername ? (
          <p className="text-xs text-[#5F6B63]">
            Sign in with a username &amp; password to receive push notifications even when closed. On iPhone, add Padhakoo to your Home Screen first.
          </p>
        ) : null}

        {reminderError ? (
          <p role="alert" className="text-sm font-semibold text-[#B43D2C]">
            {reminderError}
          </p>
        ) : null}
      </section>

      {/* Account & Sync */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2A24]">Account &amp; sync</h2>
          <p className="text-sm text-[#5F6B63] mt-0.5">{syncStatusText}</p>
        </div>

        {authNotSetUp ? (
          <p className="text-xs font-semibold text-[#6E490A] bg-[#FEF5E4] rounded-xl px-3.5 py-2.5 leading-relaxed">
            Cloud sync needs only <strong>MONGODB_URI</strong> on the server — JWT and push keys are generated automatically in MongoDB. Until then, Padhakoo saves everything locally on this device.
          </p>
        ) : null}

        {logoutWarning ? (
          <p className="text-xs font-semibold text-[#B43D2C]">
            {logoutWarning}
          </p>
        ) : null}

        {data.accountUsername ? (
          <div className="space-y-3">
            <p className="text-sm text-[#1F2A24]">
              Signed in as <strong>@{data.accountUsername}</strong>
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void triggerSync(false)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#E6F4EC] text-[#227A52] text-sm font-bold hover:bg-[#d7ecdf] disabled:opacity-50 cursor-pointer"
              >
                {syncStatus === 'syncing' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>Sync now</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F3F6F3] text-[#1F2A24] text-sm font-bold hover:bg-[#E6ECE7] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Log out</span>
              </button>
            </div>
            <p className="text-xs text-[#5F6B63]">
              Logging out runs a final sync and clears this device so data cannot mix with another account.
            </p>
            <div className="pt-3 border-t border-[#E9EFEA]">
              {confirmDeleteAccount ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm font-bold text-[#B43D2C]">Delete your account permanently?</span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAccount()}
                    className="min-h-[40px] px-4 rounded-xl bg-[#B43D2C] text-white text-xs font-bold cursor-pointer"
                  >
                    Yes, delete account
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(false)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#F3F6F3] text-[#1F2A24] text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(true)}
                  className="text-xs font-bold text-[#B43D2C] hover:underline cursor-pointer min-h-[36px]"
                >
                  Delete account
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="min-h-[44px] px-5 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] transition-colors cursor-pointer"
          >
            Sign in or create account
          </button>
        )}
      </section>

      {/* Home & Floating Padhakoo Bird Widget (NO Background!) */}
      <section className="card-surface p-5 md:p-6 space-y-4 overflow-visible">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2A24] flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-[#227A52]" />
              <span>Padhakoo widget</span>
            </h2>
            <p className="text-sm text-[#5F6B63]">
              Keep the transparent Padhakoo bird &amp; your glowing 3D streak flame floating right in view!
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={widgetEnabled}
            onClick={() => {
              updateSettings({ widgetEnabled: !widgetEnabled });
              showToast(!widgetEnabled ? 'Floating Padhakoo widget enabled!' : 'Floating widget hidden.');
            }}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
              widgetEnabled ? 'bg-[#227A52]' : 'bg-[#CFD8D2]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                widgetEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
            <span className="sr-only">Toggle floating widget</span>
          </button>
        </div>

        {/* Live Transparent Bird Widget Preview */}
        <div className="rounded-3xl bg-gradient-to-br from-[#E6F4EC] via-[#F7FBF8] to-[#FFF4DF] border border-[#D8EAE0] p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="relative shrink-0 flex items-end justify-center">
            <PadhakooAnimatedBird
              bird={widgetBird}
              animation={fireTier === 'risk' ? 'wiggle' : fireTier === 'super' ? 'party' : 'peek'}
              effect={fireTier === 'super' ? 'confetti' : fireTier === 'risk' ? 'embers' : 'sparks'}
              size={112}
            />
            <div className="absolute -bottom-1 -right-1">
              <FireIcon3D tier={fireTier} size={34} withSparks />
            </div>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-2">
            <p className="text-base font-extrabold text-[#1F2A24] tabular-nums">
              {stats.streak.streak}-day streak · {stats.todayMinutes}/{stats.dailyGoalMinutes} min today
            </p>
            <p className="text-xs text-[#4C5951] leading-relaxed">
              No background box — just Padhakoo floating with your live 3D/4D flame! On laptop, pop it out as a mini window over PDFs &amp; lectures.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handlePopoutWidget()}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#227A52] text-white text-xs font-extrabold hover:bg-[#1B6443] transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Pop out floating window</span>
              </button>
              <button
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-white border border-[#DCE6DF] text-[#1F2A24] text-xs font-extrabold hover:bg-[#F3F6F3] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#227A52]" />
                <span>See all bird moods</span>
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAFBF7] border border-[#E6ECE7] p-3.5 text-xs text-[#4C5951] space-y-1.5 leading-relaxed">
          <p className="font-extrabold text-[#1F2A24]">Add to your phone or PC widget board:</p>
          <p>• <strong>Windows Edge / PWA:</strong> Open installed Padhakoo → click the Widgets icon on taskbar (<code className="text-[11px]">Win + W</code>) → pin <strong>Padhakoo Streak &amp; Coach</strong>.</p>
          <p>• <strong>Android:</strong> Install Padhakoo via Chrome → long-press the app icon → drag the quick-launch shortcut to your home screen.</p>
          <p>• <strong>iPhone (Safari):</strong> Tap <strong>Share → Add to Home Screen</strong> so notifications &amp; the Padhakoo icon stay one tap away.</p>
        </div>
      </section>

      {/* Install App & Auto-Updates */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div className="space-y-2">
          <h2 className="text-lg font-extrabold text-[#1F2A24]">Install &amp; updates</h2>
          <PWAInstallButton />
        </div>
        <div className="pt-3 border-t border-[#E9EFEA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#5F6B63] space-y-0.5">
            <p className="font-bold text-[#1F2A24] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#227A52]" />
              <span>Version {buildInfo.version}</span>
              <span className="font-normal text-[#5F6B63] tabular-nums">({buildInfo.buildId})</span>
            </p>
            <p>Updates download automatically in the background — no reinstall needed.</p>
          </div>
          {availableUpdate ? (
            <button
              type="button"
              onClick={() => void installPendingUpdate()}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Update now</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={() => void runUpdateCheck(true)}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#E6F4EC] text-[#227A52] text-sm font-bold hover:bg-[#d7ecdf] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {checkingUpdate ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>{checkingUpdate ? 'Checking...' : 'Check for updates'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Backup & Reset */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2A24]">Backup &amp; data</h2>
          <p className="text-sm text-[#5F6B63]">
            Export a JSON backup anytime. Older StudySprout backups also import cleanly.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#E6F4EC] text-[#227A52] text-sm font-bold hover:bg-[#d7ecdf] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F3F6F3] text-[#1F2A24] text-sm font-bold hover:bg-[#E6ECE7] cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
        </div>

        {backupError ? (
          <p role="alert" className="text-sm font-semibold text-[#B43D2C]">
            {backupError}
          </p>
        ) : null}

        <div className="pt-3 border-t border-[#E9EFEA]">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm font-bold text-[#B43D2C]">
                Clear all local sessions, plan, goals, and reviews?
              </span>
              <button
                type="button"
                onClick={() => {
                  resetAllData();
                  setConfirmReset(false);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-[#B43D2C] text-white text-xs font-bold cursor-pointer"
              >
                Yes, reset everything
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-4 rounded-xl bg-[#F3F6F3] text-[#1F2A24] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 min-h-[40px] text-sm font-bold text-[#B43D2C] hover:underline cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Reset local data</span>
            </button>
          )}
        </div>
      </section>

      <AuthModal open={authOpen} initialMode="login" onClose={() => setAuthOpen(false)} />
      <NotificationGalleryModal open={galleryOpen} onClose={() => setGalleryOpen(false)} />
    </div>
  );
}
