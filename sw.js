/* Service worker for Reverse Geocache Helper */

const CACHE_PREFIX = 'reverse-geocache-helper-';
const CACHE_VERSION = 'v1';
const SHELL_CACHE = `${CACHE_PREFIX}shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = `${CACHE_PREFIX}runtime-${CACHE_VERSION}`;
const TILE_CACHE = `${CACHE_PREFIX}tiles-${CACHE_VERSION}`;
const TILE_CACHE_LIMIT = 350;

const ROOT_URL = new URL('./', self.location.href).href;
const INDEX_URL = new URL('./index.html', self.location.href).href;

const SHELL_PATHS = [
  '',
  'index.html',
  'styles.css',
  'src/app.js',
  'src/geo.js',
  'manifest.webmanifest',
  'icons/favicon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];
const SHELL_ASSETS = SHELL_PATHS.map((path) => new URL(path, ROOT_URL).href);

const CDN_ASSETS = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers-2x.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      await shellCache.addAll(
        SHELL_ASSETS.map((url) => new Request(url, { cache: 'reload' }))
      );

      // Best-effort prefetch of the pinned Leaflet assets so the first
      // offline launch still has the map library available. Failure to fetch
      // a CDN asset should never block installation of the service worker.
      const runtimeCache = await caches.open(RUNTIME_CACHE);
      await Promise.allSettled(
        CDN_ASSETS.map(async (url) => {
          try {
            const response = await fetch(
              new Request(url, { mode: 'cors', cache: 'reload' })
            );
            if (response && response.ok) {
              await runtimeCache.put(url, response);
            }
          } catch {
            // Offline during install: runtime fetch handling will cache later.
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, RUNTIME_CACHE, TILE_CACHE]);
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && !keep.has(key))
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

function isCacheable(response) {
  return Boolean(response && (response.ok || response.type === 'opaque'));
}

async function trimCache(cache, maxEntries) {
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return cached || Response.error();
  }
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      const url = new URL(request.url);
      if (url.pathname === '/' || url.pathname.endsWith('/index.html')) {
        await cache.put(INDEX_URL, response.clone());
      }
    }
    return response;
  } catch {
    return (
      (await cache.match(INDEX_URL)) ||
      (await cache.match(ROOT_URL)) ||
      (await cache.match(request)) ||
      Response.error()
    );
  }
}

function handleStaleWhileRevalidate(event, request, cacheName, maxEntries) {
  const update = (async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request, { ignoreVary: true });
    try {
      const response = await fetch(request);
      if (isCacheable(response)) {
        await cache.put(request, response.clone());
        if (maxEntries) await trimCache(cache, maxEntries);
      }
      return response;
    } catch {
      return cached || Response.error();
    }
  })();

  event.waitUntil(update.then(() => undefined).catch(() => undefined));
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(request, { ignoreVary: true });
      if (cached) return cached;
      return update;
    })()
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') {
      event.respondWith(networkFirstNavigation(request));
    } else {
      event.respondWith(cacheFirst(request, SHELL_CACHE));
    }
    return;
  }

  if (url.hostname === 'unpkg.com') {
    handleStaleWhileRevalidate(event, request, RUNTIME_CACHE);
    return;
  }

  if (
    url.hostname.endsWith('tile.openstreetmap.org') ||
    url.hostname === 'server.arcgisonline.com'
  ) {
    handleStaleWhileRevalidate(event, request, TILE_CACHE, TILE_CACHE_LIMIT);
  }
});
