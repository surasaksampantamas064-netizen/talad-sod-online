const CACHE_NAME = 'market-app-v47';
const APP_FILES = [
  './',
  './index.html',
  './style.css?v=47',
  './app.js?v=47',
  './manifest.json',
  './images/app-icon-180.png',
  './images/app-icon-192.png',
  './images/app-icon-512.png',
  './images/market-logo.png',
  './images/banana.png',
  './images/carrot.png',
  './images/chicken-breast.png',
  './images/chicken-thigh.png',
  './images/chicken-wings.png',
  './images/chinese-kale.png',
  './images/cucumber.png',
  './images/grapes.png',
  './images/tangerine.png',
  './images/tomato.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const results = await Promise.allSettled(APP_FILES.map(file => cache.add(file)));
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        console.error('Failed to precache app file', APP_FILES[index], result.reason);
      }
    });
  })());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const requestUrl = new URL(event.request.url);
  if (requestUrl.hostname.endsWith('.supabase.co')) return;
  if (event.request.method !== 'GET') return;
  if (requestUrl.pathname.endsWith('/supabase-config.js')) {
    event.respondWith(fetch(event.request));
    return;
  }
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy))
            .catch(error => console.error('Failed to update cached app page', error));
        }
        return response;
      }).catch(() => caches.match('./index.html').then(cached => cached || Response.error()))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      if (response && response.ok && requestUrl.origin === self.location.origin) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy))
          .catch(error => console.error('Failed to cache app response', event.request.url, error));
      }
      return response;
    }).catch(() => caches.match(event.request).then(cached => cached || Response.error())))
  );
});
