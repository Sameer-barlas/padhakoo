const CACHE_VERSION = '__PADHAKOO_CACHE_VERSION__';
const STATIC_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/widget-template.json',
  '/widget-data.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/padhakoo-logo.jpg',
  '/assets/padhakoo-cheer.jpg',
  '/assets/padhakoo-alert.jpg',
  '/assets/padhakoo-focus.jpg',
  '/assets/padhakoo-cutout-wave.png',
  '/assets/padhakoo-cutout-dramatic.png',
  '/assets/padhakoo-cutout-party.png',
  '/assets/padhakoo-cutout-sleepy.png',
  '/assets/fire-idle.png',
  '/assets/fire-lit.png',
  '/assets/fire-super.png',
  '/assets/fire-risk.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          STATIC_SHELL.map((asset) =>
            cache.add(new Request(asset, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
          for (const client of clients) {
            client.postMessage({ type: 'PADHAKOO_SW_ACTIVATED', cacheVersion: CACHE_VERSION });
          }
        })
      )
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isViteHashedBundle(url) {
  return /^\/assets\/.+-[A-Za-z0-9_-]{6,}\.(?:js|css)$/.test(url.pathname);
}

function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/assets/') ||
    /\.(?:js|css|woff2?|png|jpe?g|svg|ico|webp)$/.test(url.pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache /api, sw.js, or version.json so updates and data are always fresh
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname === '/sw.js' ||
    url.pathname === '/version.json'
  ) {
    return;
  }

  // Network-first (no-store) for HTML pages, navigations, and manifest
  if (
    request.mode === 'navigate' ||
    request.headers.get('accept')?.includes('text/html') ||
    url.pathname === '/manifest.webmanifest'
  ) {
    event.respondWith(
      fetch(new Request(request.url, { cache: 'no-store' }))
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('/index.html'))
        )
    );
    return;
  }

  // Cache-first ONLY for immutable Vite-hashed JS/CSS bundles
  if (isViteHashedBundle(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Stale-while-revalidate for mascot images, icons, fonts, and other unhashed assets
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Padhakoo checked the clock!',
    body: 'Ready for a calm 25-minute focus session? Your streak flame is waiting!',
    url: '/timer',
    slot: 'daily',
    mood: 'alert',
    badgeLabel: 'PADHAKOO REMINDER',
    ctaLabel: 'Start 25m focus',
    bird: 'dramatic',
    animation: 'shake',
    fireTier: 'risk',
    comicEffect: 'embers',
    image: '/assets/padhakoo-alert.jpg',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' ? parsed.body : payload.body,
          url: typeof parsed.url === 'string' ? parsed.url : payload.url,
          slot: typeof parsed.slot === 'string' ? parsed.slot : payload.slot,
          mood: typeof parsed.mood === 'string' ? parsed.mood : payload.mood,
          badgeLabel: typeof parsed.badgeLabel === 'string' ? parsed.badgeLabel : payload.badgeLabel,
          ctaLabel: typeof parsed.ctaLabel === 'string' ? parsed.ctaLabel : payload.ctaLabel,
          bird: typeof parsed.bird === 'string' ? parsed.bird : payload.bird,
          animation: typeof parsed.animation === 'string' ? parsed.animation : payload.animation,
          fireTier: typeof parsed.fireTier === 'string' ? parsed.fireTier : payload.fireTier,
          comicEffect: typeof parsed.comicEffect === 'string' ? parsed.comicEffect : payload.comicEffect,
          image: typeof parsed.image === 'string' ? parsed.image : payload.image,
          icon: typeof parsed.icon === 'string' ? parsed.icon : payload.icon,
          badge: typeof parsed.badge === 'string' ? parsed.badge : payload.badge,
        };
      }
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  const notifyOptions = {
    body: payload.body,
    icon: payload.icon,
    badge: payload.badge,
    image: payload.image,
    vibrate: [140, 70, 140, 70, 200],
    data: {
      url: payload.url,
      mood: payload.mood,
      title: payload.title,
      body: payload.body,
      badgeLabel: payload.badgeLabel,
      ctaLabel: payload.ctaLabel,
      bird: payload.bird,
      animation: payload.animation,
      fireTier: payload.fireTier,
      comicEffect: payload.comicEffect,
      slot: payload.slot,
    },
    tag: `padhakoo-reminder-${payload.slot || 'daily'}`,
    renotify: true,
    requireInteraction: payload.mood === 'alert',
    actions: [
      { action: 'start', title: payload.ctaLabel || 'Start 25m' },
      { action: 'dismiss', title: 'Later' },
    ],
  };

  event.waitUntil(
    Promise.allSettled([
      self.registration.showNotification(payload.title, notifyOptions).catch(() => {
        // Fallback for browsers that reject `actions` or `image` on showNotification
        return self.registration.showNotification(payload.title, {
          body: payload.body,
          icon: payload.icon,
          badge: payload.badge,
          data: notifyOptions.data,
          tag: notifyOptions.tag,
          renotify: true,
        });
      }),
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'PADHAKOO_PUSH', payload });
        }
      }),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const data = event.notification.data || {};
  const targetUrl = event.action === 'start' ? '/timer' : data.url || '/timer';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client && client.url.includes(self.location.origin)) {
          return client.focus().then(() => {
            client.postMessage({ type: 'PADHAKOO_REMINDER_OPEN', payload: data });
            if ('navigate' in client && targetUrl) {
              return client.navigate(targetUrl).catch(() => undefined);
            }
            return undefined;
          });
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
