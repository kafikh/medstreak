// Naikkan angka versi (v2, v3, dst.) hanya bila ingin memaksa refresh cache ikon/manifest
const CACHE_NAME = 'medstreak-v1';
const APP_ASSETS = [
  './',
  './index.html',
  './questions.json',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.allSettled(
        APP_ASSETS.map(async url => {
          const res = await fetch(url, { cache: 'no-cache' });
          if (res && res.ok) await cache.put(url, res);
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  // Network-first untuk HTML & questions.json agar update soal/tampilan langsung masuk saat online
  const isFreshAsset =
    req.mode === 'navigate' ||
    url.pathname.endsWith('/questions.json') ||
    url.pathname.endsWith('/index.html');

  if (isFreshAsset) {
    event.respondWith(
      fetch(req.url, { cache: 'no-cache' })
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req.url, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req.url);
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return (await caches.match('./index.html')) || (await caches.match('./'));
          }
          return new Response('Offline', { status: 503 });
        })
    );
    return;
  }

  // Cache-first untuk ikon & manifest
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
