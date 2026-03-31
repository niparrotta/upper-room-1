const CACHE_VERSION = 'v36';
const STATIC_CACHE = 'upper-room-static-' + CACHE_VERSION;
const DYNAMIC_CACHE = 'upper-room-dynamic-' + CACHE_VERSION;
const MEDIA_CACHE = 'upper-room-media-v1';

// API paths that should NEVER be cached (always network-only)
const NO_CACHE_API_PATHS = [
  '/api/meditation-scripts',
  '/api/meditations',
  '/api/voice-meditations',
  '/api/stats',
  '/api/leaderboard',
  '/api/stats/stream',
  '/api/progress',
  '/api/progress/journey',
  '/api/achievements'
];

// IMPORTANT: Do NOT cache '/' (HTML) - it must always fetch fresh to get latest JS bundles
const STATIC_ASSETS = [
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker version:', CACHE_VERSION);
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('[SW] Caching static assets');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker:', CACHE_VERSION);
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => {
          if (key === MEDIA_CACHE) return false;
          if (key.startsWith('upper-room-static-') && key !== STATIC_CACHE) return true;
          if (key.startsWith('upper-room-dynamic-') && key !== DYNAMIC_CACHE) return true;
          if (key.startsWith('upper-room-') && !key.includes(CACHE_VERSION) && key !== MEDIA_CACHE) return true;
          return false;
        }).map((key) => {
          console.log('[SW] Deleting old cache:', key);
          return caches.delete(key);
        })
      );
    }).then(() => {
      console.log('[SW] Now controlling all clients');
      return self.clients.claim();
    })
  );
});

function isMediaRequest(request, url) {
  return request.destination === 'audio' || 
         request.destination === 'video' ||
         url.pathname.endsWith('.mp3') || 
         url.pathname.endsWith('.mp4') ||
         url.pathname.endsWith('.webm') || 
         url.pathname.endsWith('.ogg') ||
         url.pathname.endsWith('.wav');
}

// Vite fingerprinted assets: URL contains /assets/ and has a content hash segment.
// These are immutable — same URL always equals same bytes, new builds get new URLs.
function isFingerprintedAsset(url) {
  return /\/assets\/[^/]+-[a-zA-Z0-9]{8,}\.(js|css)$/.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') {
    return;
  }

  if (isMediaRequest(request, url)) {
    event.respondWith(cacheFirstMedia(request));
    return;
  }

  if (url.origin !== location.origin) {
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    const shouldNeverCache = NO_CACHE_API_PATHS.some(path => url.pathname.startsWith(path));
    if (shouldNeverCache) {
      event.respondWith(networkOnly(request));
      return;
    }
    event.respondWith(networkFirst(request));
    return;
  }

  // HTML navigation: always fetch fresh so the browser gets the latest JS bundle URLs.
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(networkOnly(request));
    return;
  }

  // sw.js and manifest.json must always be fresh.
  if (url.pathname === '/sw.js' || url.pathname === '/manifest.json') {
    event.respondWith(networkOnly(request));
    return;
  }

  // Fingerprinted Vite assets: cache-first is correct — URL uniquely identifies content.
  // A new deploy always produces new URLs, so cached entries are always valid.
  if (isFingerprintedAsset(url)) {
    event.respondWith(cacheFirstStatic(request));
    return;
  }

  // Everything else (images, fonts, icons): network-first so a new publish is
  // always reflected on the very next request, with cache as offline fallback.
  event.respondWith(networkFirst(request));
});

// Cache-first for fingerprinted Vite assets: always safe since URL = content.
async function cacheFirstStatic(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    return new Response('Offline', { status: 503 });
  }
}

async function cacheFirstMedia(request) {
  const cached = await caches.match(request);
  if (cached) {
    console.log('[SW] Serving media from cache:', request.url);
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') {
      const cache = await caches.open(MEDIA_CACHE);
      cache.put(request, response.clone());
      console.log('[SW] Cached media:', request.url);
      return response;
    }
    return response;
  } catch (error) {
    console.log('[SW] CORS fetch failed, trying no-cors:', request.url);
    try {
      const noCorsResponse = await fetch(request.url, { mode: 'no-cors' });
      if (noCorsResponse.type === 'opaque') {
        const cache = await caches.open(MEDIA_CACHE);
        cache.put(request.url, noCorsResponse.clone());
        console.log('[SW] Cached opaque media:', request.url);
        return noCorsResponse;
      }
    } catch (e) {
      console.log('[SW] No-cors fetch also failed:', e);
    }
    return new Response('Offline - Media not available', {
      status: 503,
      statusText: 'Service Unavailable'
    });
  }
}

// Network-only: NEVER cache these responses
async function networkOnly(request) {
  try {
    console.log('[SW] Network-only fetch (no cache):', request.url);
    const response = await fetch(request);
    return response;
  } catch (error) {
    console.log('[SW] Network-only failed, no fallback:', request.url);
    return new Response(JSON.stringify({ error: 'Offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }
    return new Response(JSON.stringify({ error: 'Offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(DYNAMIC_CACHE);
  const cached = await cache.match(request);
  
  const fetchPromise = fetch(request).then((response) => {
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  }).catch(() => cached);

  return cached || fetchPromise;
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    console.log('[SW] Received SKIP_WAITING message');
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'CACHE_MEDIA') {
    const { url, id } = event.data;
    cacheMedia(url, id).then((result) => {
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage(result);
      }
    });
  }

  if (event.data && event.data.type === 'DELETE_MEDIA') {
    const { url } = event.data;
    deleteMedia(url).then((success) => {
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage({ success });
      }
    });
  }

  if (event.data && event.data.type === 'GET_CACHE_STATUS') {
    getCacheStatus().then((status) => {
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage(status);
      }
    });
  }

  // Clear all caches except media cache
  if (event.data && event.data.type === 'CLEAR_ALL_CACHES') {
    console.log('[SW] Clearing all caches (except media)...');
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter(key => key !== MEDIA_CACHE).map(key => {
          console.log('[SW] Deleting cache:', key);
          return caches.delete(key);
        })
      );
    }).then(() => {
      console.log('[SW] All caches cleared');
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage({ success: true });
      }
    });
  }

  if (event.data && event.data.type === 'SCHEDULE_NOTIFICATION') {
    const { title, body, delay, notificationType, url } = event.data;
    
    setTimeout(() => {
      self.registration.showNotification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        vibrate: [100, 50, 100],
        data: { url, type: notificationType }
      });
    }, delay);
  }
});

async function cacheMedia(url, id) {
  try {
    const cache = await caches.open(MEDIA_CACHE);
    
    const existing = await cache.match(url);
    if (existing) {
      console.log('[SW] Media already cached:', url);
      return { success: true, id, cached: true };
    }

    const response = await fetch(url, { mode: 'cors' });
    
    if (response.ok || response.type === 'opaque') {
      await cache.put(url, response);
      console.log('[SW] Successfully cached media:', url);
      return { success: true, id };
    }
    
    const noCorsResponse = await fetch(url, { mode: 'no-cors' });
    if (noCorsResponse.type === 'opaque') {
      await cache.put(url, noCorsResponse);
      console.log('[SW] Cached opaque media response:', url);
      return { success: true, id, opaque: true };
    }

    console.error('[SW] Failed to cache media - response not ok:', url);
    return { success: false, id, error: 'Response not ok' };
  } catch (error) {
    console.error('[SW] Failed to cache media:', url, error);
    return { success: false, id, error: error.message };
  }
}

async function deleteMedia(url) {
  try {
    const cache = await caches.open(MEDIA_CACHE);
    await cache.delete(url);
    return true;
  } catch (error) {
    console.error('[SW] Failed to delete media:', error);
    return false;
  }
}

async function getCacheStatus() {
  const cache = await caches.open(MEDIA_CACHE);
  const keys = await cache.keys();
  let totalSize = 0;
  
  for (const request of keys) {
    const response = await cache.match(request);
    if (response) {
      try {
        const blob = await response.clone().blob();
        totalSize += blob.size;
      } catch (e) {
        totalSize += 0;
      }
    }
  }

  return {
    itemCount: keys.length,
    totalSize,
    urls: keys.map(k => k.url)
  };
}

self.addEventListener('push', (event) => {
  const data = event.data?.json() || {};
  
  const options = {
    body: data.body || 'You have a new notification',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/',
      type: data.type
    },
    actions: data.actions || []
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'The Upper Room', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url || '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.navigate(url);
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(url);
        }
      })
  );
});
