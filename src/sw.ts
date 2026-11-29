import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';

interface SwPreCacheEntry {
  url: string;
  revision: string | null;
}

interface SwWindowClient {
  url: string;
  focused?: boolean;
  focus?: () => Promise<SwWindowClient>;
}

interface SwExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface SwMessageEvent extends SwExtendableEvent {
  data?: {
    type?: string;
    payload?: {
      title?: string;
      body?: string;
      tag?: string;
      url?: string;
    };
  };
}

interface SwNotificationEvent extends SwExtendableEvent {
  notification: Notification;
}

interface SwPushEvent extends SwExtendableEvent {
  data?: {
    json?: () => { title?: string; body?: string; url?: string };
    text?: () => string;
  };
}

interface SwScope {
  __WB_MANIFEST: Array<SwPreCacheEntry | string>;
  location: Location;
  skipWaiting: () => Promise<void>;
  registration: ServiceWorkerRegistration;
  clients: {
    matchAll: (options?: { type?: string; includeUncontrolled?: boolean }) => Promise<SwWindowClient[]>;
    openWindow: (url: string) => Promise<SwWindowClient | null>;
  };
  addEventListener: (type: string, listener: (event: never) => void) => void;
}

const sw = self as unknown as SwScope;

sw.skipWaiting();
clientsClaim();

cleanupOutdatedCaches();
precacheAndRoute((self as unknown as SwScope).__WB_MANIFEST);

// SPA Navigation offline fallback (excluding /api/* endpoints)
const navigationHandler = createHandlerBoundToURL('/index.html');
registerRoute(
  new NavigationRoute(navigationHandler, {
    denylist: [/^\/api\//],
  })
);

// Cache Google Fonts stylesheets & font files
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new CacheFirst({
    cacheName: 'google-fonts-stylesheets',
    plugins: [
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'google-fonts-webfonts',
    plugins: [
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

// NetworkFirst runtime caching for live AQI & 7-day trend API responses
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/air-quality'),
  new NetworkFirst({
    cacheName: 'vayucare-aqi-telemetry',
    networkTimeoutSeconds: 4,
    plugins: [
      new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

// NetworkFirst runtime caching for city search lookups
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/locations/search'),
  new NetworkFirst({
    cacheName: 'vayucare-city-search',
    networkTimeoutSeconds: 3,
    plugins: [
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 7 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

type SwNotificationOptions = NotificationOptions & {
  renotify?: boolean;
};

// Air Quality Alert Notifications via Service Worker Registration
sw.addEventListener('message', (event: SwMessageEvent) => {
  if (event.data?.type !== 'VAYUCARE_AQI_ALERT' || !event.data.payload) {
    return;
  }

  const { title, body, tag, url } = event.data.payload;
  const options: SwNotificationOptions = {
    body: body || 'Local air quality has dropped below the healthy threshold.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: tag || 'vayucare-aqi-alert',
    renotify: true,
    data: { url: url || '/' },
  };
  event.waitUntil(
    sw.registration.showNotification(title || 'VayuCare Air Quality Alert', options)
  );
});

sw.addEventListener('push', (event: SwPushEvent) => {
  let title = 'VayuCare Air Quality Alert';
  let body = 'Local air quality has dropped below the healthy threshold.';
  let url = '/';

  if (event.data?.json) {
    try {
      const parsed = event.data.json();
      if (parsed.title) title = parsed.title;
      if (parsed.body) body = parsed.body;
      if (parsed.url) url = parsed.url;
    } catch {
      if (event.data.text) body = event.data.text();
    }
  }

  const options: SwNotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'vayucare-aqi-alert',
    renotify: true,
    data: { url },
  };

  event.waitUntil(sw.registration.showNotification(title, options));
});

sw.addEventListener('notificationclick', (event: SwNotificationEvent) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data as { url?: string } | undefined)?.url || '/';

  event.waitUntil(
    sw.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client && client.focus) {
            return client.focus();
          }
        }
        return sw.clients.openWindow(targetUrl);
      })
  );
});
