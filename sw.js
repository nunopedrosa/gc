/* Service worker for Reverse Geocache Helper. Keep VERSION aligned with src/config.js. */

const VERSION = '1.1.1';
const CACHE_PREFIX = 'reverse-geocache-helper-';
const CACHE_VERSION = VERSION;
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
  'src/config.js',
  'src/i18n.js',
  'src/backup.js',
  'src/pwa.js',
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

      // Best-effort prefetch of the pinned Leaflet assets so the first offline
      // launch still has the map library available. Failure never blocks install.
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
            // Runtime fetch handling will cache these once online.
          }
        })
      );
      // Controlled updates: wait for the user to request activation.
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

async function handleNavigation() {
  const cache = await caches.open(SHELL_CACHE);
  const cached =
    (await cache.match(INDEX_URL)) || (await cache.match(ROOT_URL));
  if (cached) return cached;
  try {
    return await fetch(new Request(INDEX_URL, { cache: 'no-store' }));
  } catch {
    return Response.error();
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

async function findMissing(cacheName, urls) {
  const cache = await caches.open(cacheName);
  const missing = [];
  for (const url of urls) {
    const match = await cache.match(url, { ignoreVary: true });
    if (!match) missing.push(url);
  }
  return missing;
}

self.addEventListener('message', (event) => {
  const data = event.data || {};
  const reply = (message) => {
    if (event.ports && event.ports[0]) event.ports[0].postMessage(message);
    else if (event.source) event.source.postMessage(message);
  };

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CACHE_STATUS') {
    Promise.all([
      findMissing(SHELL_CACHE, SHELL_ASSETS),
      findMissing(RUNTIME_CACHE, CDN_ASSETS),
    ])
      .then((results) => {
        const missing = results[0].concat(results[1]);
        reply({
          type: 'CACHE_STATUS_RESULT',
          ready: missing.length === 0,
          missing: missing,
        });
      })
      .catch(() => {
        reply({
          type: 'CACHE_STATUS_RESULT',
          ready: false,
          missing: SHELL_ASSETS.concat(CDN_ASSETS),
        });
      });
  }
});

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
      event.respondWith(handleNavigation());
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
