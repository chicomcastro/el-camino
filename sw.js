/* ============================================================
   Camino — funciona sem internet.
   Na primeira visita, guarda o app inteiro no aparelho; depois, abre sempre
   dali. A lista e a versão são geradas por `npm run sw`: não edite à mão.
   ============================================================ */
/* gerado:início */
const VERSION = '504e6a5c9cdd';
const FILES = [
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './assets/app.js',
  './assets/core.js',
  './assets/courses.js',
  './assets/data.js',
  './assets/en/data.js',
  './assets/en/places.js',
  './assets/en/situations.js',
  './assets/en/testimony.js',
  './assets/en/why.js',
  './assets/fonts/montserrat.woff2',
  './assets/icons/icon-180.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/places.js',
  './assets/situations.js',
  './assets/styles.css',
  './assets/testimony.js',
  './assets/why.js'
];
/* gerado:fim */
const CACHE = 'camino-' + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('camino-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = e.request.mode === 'navigate' ? './index.html' : e.request;
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(key, { ignoreSearch: true }))
    .then((hit) => hit || fetch(e.request)));
});
