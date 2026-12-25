export interface AppBuildInfo {
  version: string;
  buildId: string;
  builtAt: string;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  latest?: AppBuildInfo;
  error?: string;
}

const RELOAD_GUARD_KEY = 'padhakoo.autoReloadedBuild.v1';

export function getAppBuildInfo(): AppBuildInfo {
  return {
    version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '1.0.0',
    buildId: typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : 'dev',
    builtAt: typeof __APP_BUILT_AT__ === 'string' ? __APP_BUILT_AT__ : '',
  };
}

export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  if (typeof window === 'undefined') return { hasUpdate: false };
  // In Vite dev mode, HMR handles updates directly
  if (import.meta.env.DEV) return { hasUpdate: false };

  const current = getAppBuildInfo();

  try {
    // Also nudge Service Worker to check for a fresh sw.js in parallel
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg) {
        void reg.update().catch(() => undefined);
      }
    }

    const res = await fetch(`/version.json?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) {
      return { hasUpdate: false, error: 'Could not reach update check endpoint.' };
    }

    const remote = (await res.json()) as Partial<AppBuildInfo>;
    if (!remote || typeof remote.buildId !== 'string' || !remote.buildId) {
      return { hasUpdate: false };
    }

    const hasUpdate = remote.buildId !== current.buildId;
    return {
      hasUpdate,
      latest: {
        version: typeof remote.version === 'string' ? remote.version : current.version,
        buildId: remote.buildId,
        builtAt: typeof remote.builtAt === 'string' ? remote.builtAt : '',
      },
    };
  } catch {
    return { hasUpdate: false, error: 'Offline — will check again when connected.' };
  }
}

export function canAutoReloadForBuild(targetBuildId: string): boolean {
  try {
    const alreadyTried = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
    return alreadyTried !== targetBuildId;
  } catch {
    return false;
  }
}

export async function applyAppUpdate(targetBuildId?: string): Promise<void> {
  if (typeof window === 'undefined') return;

  if (targetBuildId) {
    try {
      window.sessionStorage.setItem(RELOAD_GUARD_KEY, targetBuildId);
    } catch {
      // Ignore storage failures
    }
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      if (reg) {
        await reg.update().catch(() => undefined);
      }
    }

    // Clear old caches so reload pulls the brand-new index & assets immediately
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    // Reload even if cache cleanup throws
  }

  window.location.reload();
}
