/* Fire Pump Sizer — offline cache (network-first for app shell so updates show) */
const CACHE = 'fire-pump-sizer-v13';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/styles.css?v=2.1.0',
  './assets/pump-rules.js?v=2.7.4',
  './assets/pump-extras.js?v=1.0.0',
  './assets/pump-extras-ui.js?v=1.0.0',
  './assets/app.js?v=2.8.0',
  './assets/pump-report.js?v=2.8.0',
  '../shared/nfpa1-fire-flow.js?v=1.2.1',
  './assets/verify-cases.js?v=2.7.3',
  '../shared/verify-tab.js?v=2.7.3',
  './assets/chart.umd.min.js?v=2.1.0',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first for HTML/JS/CSS so diagram updates are not stuck on old cache
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  const isShell =
    path.endsWith('.html') ||
    path.endsWith('.js') ||
    path.endsWith('.css') ||
    path.endsWith('/') ||
    path.endsWith('sw.js');

  if (isShell) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (!res || res.status !== 200) return res;
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
        return res;
      });
    })
  );
});
