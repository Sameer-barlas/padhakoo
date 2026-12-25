import { apiRequest } from './api';

export interface LocalNotificationOptions {
  image?: string;
  tag?: string;
  requireInteraction?: boolean;
  url?: string;
  ctaLabel?: string;
  mood?: 'logo' | 'cheer' | 'alert' | 'focus';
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
          renotify: true,
          requireInteraction: Boolean(options.requireInteraction),
          vibrate: [140, 70, 140],
          data: {
            url: options.url || '/timer',
            mood: options.mood || 'cheer',
            title,
            body,
          },
          ...(options.ctaLabel
            ? {
                actions: [
                  { action: 'start', title: options.ctaLabel },
                  { action: 'dismiss', title: 'Later' },
                ],
              }
            : {}),
        } as NotificationOptions);
        return true;
      } catch {
        // Retry with minimal options for browsers that reject `image`/`actions`/`vibrate`
        await reg.showNotification(title, {
          body,
          icon,
          badge,
          tag,
        });
        return true;
      }
    }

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

export interface PushSyncResult {
  ok: boolean;
  reason?: string;
}

/**
 * Ensures this browser/phone is subscribed to Web Push and synced to the signed-in user.
 * Safe to call repeatedly on login, app open, permission grant, or settings toggle.
 */
export async function syncPushSubscriptionWithServer(): Promise<PushSyncResult> {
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
    { method: 'GET', timeoutMs: 25_000 }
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

  const saveRes = await apiRequest<{ ok: boolean }>('/api/push/subscribe', {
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

  if (!saveRes.ok) {
    return { ok: false, reason: saveRes.error || 'subscribe_failed' };
  }

  return { ok: true };
}
