import { useRef, useState, type ChangeEvent } from 'react';
import { BellRing, Download, Loader2, LogOut, RefreshCw, Trash2, Upload } from 'lucide-react';
import { DEFAULT_REMINDER_SLOTS, REMINDER_SLOT_LABELS } from '@shared/constants';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { useApp } from '@/context/AppContext';
import { AuthModal } from '@/features/sync/AuthModal';
import { apiRequest } from '@/lib/api';
import { urlBase64ToUint8Array } from '@/lib/pwa';
import { buildBackupPayload, parseBackupFile } from '@/lib/storage';

export function SettingsPage() {
  const {
    data,
    health,
    syncStatus,
    syncError,
    isOnline,
    setProfileName,
    updateCustomDurations,
    updateSettings,
    sendTestNotification,
    importBackupData,
    resetAllData,
    triggerSync,
    logoutAccount,
    deleteAccountAndClear,
    showToast,
  } = useApp();

  const [nameInput, setNameInput] = useState(data.profile?.name || '');
  const [authOpen, setAuthOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [logoutWarning, setLogoutWarning] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pushNotSetUp = health !== null && !health.pushConfigured;
  const authNotSetUp = health !== null && (!health.dbConfigured || !health.authConfigured);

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
      showToast('Daily Hud Hud reminders paused.');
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
      if (data.accountUsername && !pushNotSetUp && 'serviceWorker' in navigator) {
        const keyRes = await apiRequest<{ configured: boolean; publicKey: string }>(
          '/api/push/public-key',
          { method: 'GET', timeoutMs: 25_000 }
        );
        if (keyRes.ok && keyRes.data?.publicKey) {
          const reg = await navigator.serviceWorker.ready;
          const appServerKey = urlBase64ToUint8Array(keyRes.data.publicKey);
          const existing = await reg.pushManager.getSubscription();
          const subscription =
            existing ||
            (await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: appServerKey.buffer as ArrayBuffer,
            }));

          const json = subscription.toJSON();
          if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
            await apiRequest('/api/push/subscribe', {
              method: 'POST',
              timeoutMs: 30_000,
              body: JSON.stringify({
                endpoint: json.endpoint,
                keys: {
                  p256dh: json.keys.p256dh,
                  auth: json.keys.auth,
                },
              }),
            });
          }
        }
      }

      showToast('Hud Hud reminders active for 12 AM, 6 AM, 9 AM, and 11 AM!');
    } catch {
      setReminderError('Browser notifications enabled, though background push could not connect yet.');
    } finally {
      setReminderBusy(false);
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
          Customize your timer, Hud Hud daily check-ins, backup, and cross-device account.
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

      {/* Hud Hud 4x Daily Reminders */}
      <section className="card-surface p-5 md:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2A24]">Hud Hud daily reminders</h2>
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
                  {REMINDER_SLOT_LABELS[slot] || slot}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#E6F4EC] text-[#227A52] text-sm font-bold hover:bg-[#d7ecdf] transition-colors cursor-pointer"
          >
            <BellRing className="w-4 h-4" />
            <span>Send test notification</span>
          </button>
          <span className="text-xs text-[#5F6B63]">
            Shows right in your notification bar.
          </span>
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

      {/* Install App */}
      <section className="card-surface p-5 md:p-6 space-y-3">
        <h2 className="text-lg font-extrabold text-[#1F2A24]">Install app</h2>
        <PWAInstallButton />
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
    </div>
  );
}
