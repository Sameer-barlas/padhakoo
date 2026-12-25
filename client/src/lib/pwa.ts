import type { TechniqueId } from '@shared/types';
import { apiRequest } from './api';
import { createUuid } from './uuid';

const DEVICE_ID_KEY = 'padhakoo.deviceId.v1';
const CANCEL_TOKEN_KEY = 'padhakoo.timerCancelToken.v1';

export interface LocalNotificationOptions {
  image?: string;
  tag?: string;
  requireInteraction?: boolean;
  silent?: boolean;
  vibrate?: number[];
  kind?: 'reminder' | 'timer';
  timerKey?: string;
  phase?: 'focus' | 'break';
  url?: string;
  ctaLabel?: string;
  mood?: 'logo' | 'cheer' | 'alert' | 'focus';
}

export type NotificationPermissionState = NotificationPermission | 'unsupported';

export function getNotificationPermissionState(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isIosSafariNeedingInstall(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return !isStandalone;
}

export function requestPersistentStorage(): void {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return;
  void navigator.storage.persist().catch(() => undefined);
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const id = createUuid();
    window.localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return createUuid();
  }
}

export function getOrCreateGuestCancelToken(): string {
  try {
    const existing = window.localStorage.getItem(CANCEL_TOKEN_KEY);
    if (existing && existing.length >= 16) return existing;
    const token = `${createUuid()}${createUuid()}`.replaceAll('-', '');
    window.localStorage.setItem(CANCEL_TOKEN_KEY, token);
    return token;
  } catch {
    return `${createUuid()}${createUuid()}`.replaceAll('-', '');
  }
}

export function isServiceWorkerSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isServiceWorkerSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    // Ask browser to check for an updated SW immediately on registration
    void reg.update().catch(() => undefined);
    return reg;
  } catch {
    return null;
  }
}

async function getActiveServiceWorkerRegistration(
  timeoutMs = 1500
): Promise<ServiceWorkerRegistration | null> {
  if (!isServiceWorkerSupported()) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (!existing) return null;
    if (existing.active) return existing;
    const reg = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
    ]);
    return reg;
  } catch {
    return null;
  }
}

export async function showLocalTimerNotification(
  title: string,
  body: string,
  options: LocalNotificationOptions = {}
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const icon = '/pwa-192x192.png';
  const badge = '/pwa-192x192.png';
  const tag = options.tag || 'padhakoo-alert';
  const image = options.image;

  try {
    const reg = await getActiveServiceWorkerRegistration(1500);
    if (reg) {
      try {
        await reg.showNotification(title, {
          body,
          icon,
          badge,
          ...(image ? { image } : {}),
          tag,
          renotify: !options.silent,
          silent: Boolean(options.silent),
          requireInteraction: Boolean(options.requireInteraction),
          ...(options.silent ? {} : { vibrate: options.vibrate || [140, 70, 140] }),
          data: {
            kind: options.kind || 'reminder',
            timerKey: options.timerKey,
            phase: options.phase,
            url: options.url || '/timer',
            mood: options.mood || 'cheer',
            title,
            body,
          },
          ...(options.ctaLabel
            ? {
                actions: [
                  { action: options.kind === 'timer' ? 'open-timer' : 'start', title: options.ctaLabel },
                  { action: 'dismiss', title: options.kind === 'timer' ? 'Dismiss' : 'Later' },
                ],
              }
            : {}),
        } as NotificationOptions);
        return true;
      } catch {
        if (options.silent) return false;
        // Retry with minimal options for browsers that reject `image`/`actions`/`vibrate`
        await reg.showNotification(title, {
          body,
          icon,
          badge,
          tag,
          data: {
            kind: options.kind || 'reminder',
            url: options.url || '/timer',
          },
        });
        return true;
      }
    }

    if (options.silent) return false;

    // Fallback when SW isn't registered (e.g., dev mode or restricted browser)
    const notif = new Notification(title, {
      body,
      icon,
      badge,
      tag,
    });
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function showRunningTimerNotification(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const reg = await getActiveServiceWorkerRegistration(1200);
  if (reg?.active) {
    reg.active.postMessage({
      type: 'PADHAKOO_TIMER_RUNNING_SHOW',
      title,
      body,
    });
  }
}

export async function closeRunningTimerNotification(): Promise<void> {
  const reg = await getActiveServiceWorkerRegistration(800);
  if (reg?.active) {
    reg.active.postMessage({ type: 'PADHAKOO_TIMER_RUNNING_CLOSE' });
    return;
  }
  if (reg) {
    try {
      const open = await reg.getNotifications({ tag: 'padhakoo-timer-running' });
      for (const n of open) n.close();
    } catch {
      // Ignore
    }
  }
}

export async function notifyTimerCompletedToSw(timerKey: string | null): Promise<void> {
  const reg = await getActiveServiceWorkerRegistration(800);
  if (reg?.active) {
    reg.active.postMessage({
      type: 'PADHAKOO_TIMER_COMPLETED_LOCAL',
      timerKey: timerKey || '',
    });
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushSyncResult {
  ok: boolean;
  reason?: string;
}

/**
 * Fetches or creates this browser's Web Push subscription without requiring sign-in.
 * Used for both signed-in account sync and guest-mode background timer completion alerts.
 */
export async function getOrCreatePushSubscription(): Promise<{
  ok: boolean;
  subscription?: PushSubscriptionPayload;
  reason?: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, reason: 'notifications_unsupported' };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, reason: 'permission_not_granted' };
  }
  if (!isServiceWorkerSupported() || !('PushManager' in window)) {
    return { ok: false, reason: 'push_unsupported' };
  }

  const keyRes = await apiRequest<{ configured: boolean; publicKey: string }>(
    '/api/push/public-key',
    { method: 'GET', timeoutMs: 20_000 }
  );
  if (!keyRes.ok || !keyRes.data?.publicKey) {
    return { ok: false, reason: keyRes.error || 'push_not_configured' };
  }

  let reg = await getActiveServiceWorkerRegistration(4000);
  if (!reg) {
    reg = await registerServiceWorker();
    if (reg) {
      reg = await Promise.race<ServiceWorkerRegistration | null>([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000)),
      ]);
    }
  }
  if (!reg) {
    return { ok: false, reason: 'service_worker_unavailable' };
  }

  try {
    const appServerKey = urlBase64ToUint8Array(keyRes.data.publicKey);
    const existing = await reg.pushManager.getSubscription();
    const subscription =
      existing ||
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer as ArrayBuffer,
      }));

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { ok: false, reason: 'invalid_subscription' };
    }

    return {
      ok: true,
      subscription: {
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      },
    };
  } catch {
    return { ok: false, reason: 'subscribe_failed' };
  }
}

async function getExistingPushEndpoint(): Promise<string | null> {
  if (!isServiceWorkerSupported() || !('PushManager' in window)) return null;
  try {
    const reg = await getActiveServiceWorkerRegistration(1200);
    if (!reg) return null;
    const existing = await reg.pushManager.getSubscription();
    return existing?.endpoint ?? null;
  } catch {
    return null;
  }
}

/**
 * Ensures this browser/phone is subscribed to Web Push and synced to the signed-in user.
 * Safe to call repeatedly on login, app open, permission grant, or settings toggle.
 */
export async function syncPushSubscriptionWithServer(): Promise<PushSyncResult> {
  const subRes = await getOrCreatePushSubscription();
  if (!subRes.ok || !subRes.subscription) {
    return { ok: false, reason: subRes.reason };
  }

  const saveRes = await apiRequest<{ ok: boolean }>('/api/push/subscribe', {
    method: 'POST',
    timeoutMs: 30_000,
    body: JSON.stringify(subRes.subscription),
  });

  if (!saveRes.ok) {
    return { ok: false, reason: saveRes.error || 'subscribe_failed' };
  }

  return { ok: true };
}

export interface ScheduleTimerAlarmInput {
  timerKey: string;
  phase: 'focus' | 'break';
  technique: TechniqueId;
  topic: string;
  plannedDurationSec: number;
  hasBreakAfter: boolean;
  breakMinutes: number;
  isLongBreak: boolean;
  endsAt: number;
}

export async function scheduleBackgroundTimerAlarm(
  input: ScheduleTimerAlarmInput
): Promise<{ ok: boolean; reason?: string }> {
  if (getNotificationPermissionState() !== 'granted') {
    return { ok: false, reason: 'permission_not_granted' };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }

  const subRes = await getOrCreatePushSubscription();
  if (!subRes.ok || !subRes.subscription) {
    return { ok: false, reason: subRes.reason || 'push_unavailable' };
  }

  const res = await apiRequest<{ ok: boolean }>('/api/push/timer/schedule', {
    method: 'POST',
    timeoutMs: 15_000,
    body: JSON.stringify({
      deviceId: getOrCreateDeviceId(),
      cancelToken: getOrCreateGuestCancelToken(),
      timerKey: input.timerKey,
      phase: input.phase,
      technique: input.technique,
      topic: input.topic.slice(0, 80),
      plannedDurationSec: Math.max(1, Math.min(14400, Math.round(input.plannedDurationSec))),
      hasBreakAfter: input.hasBreakAfter,
      breakMinutes: Math.max(0, Math.min(60, Math.round(input.breakMinutes))),
      isLongBreak: input.isLongBreak,
      endsAt: Math.round(input.endsAt),
      subscription: subRes.subscription,
    }),
  });

  if (!res.ok) {
    return { ok: false, reason: res.error || 'schedule_failed' };
  }
  return { ok: true };
}

export async function cancelBackgroundTimerAlarm(timerKey?: string): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const endpoint = await getExistingPushEndpoint();
  const payload: Record<string, string> = {
    deviceId: getOrCreateDeviceId(),
    cancelToken: getOrCreateGuestCancelToken(),
  };
  if (timerKey) payload.timerKey = timerKey;
  if (endpoint) payload.endpoint = endpoint;

  void apiRequest('/api/push/timer/cancel', {
    method: 'POST',
    timeoutMs: 10_000,
    keepalive: true,
    body: JSON.stringify(payload),
  }).catch(() => undefined);
}
