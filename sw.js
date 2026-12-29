// Legt alle App-Dateien lokal ab, damit pocket ohne Internet startet.
// VERSION und FILES schreibt "node tools/version.mjs"; ein Test prüft, dass beides stimmt.
const VERSION = '28e9ad6350ec';
const FILES = [
  'css/style.css',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
  'index.html',
  'js/app.js',
  'js/config.js',
  'js/db.js',
  'js/dom.js',
  'js/kalender.js',
  'js/katalog.js',
  'js/klang.js',
  'js/konto.js',
  'js/lauf.js',
  'js/metronom.js',
  'js/router.js',
  'js/schluessel.js',
  'js/session.js',
  'js/sticking.js',
  'js/store.js',
  'js/sync.js',
  'js/theme-early.js',
  'js/theme.js',
  'js/training.js',
  'js/typen/frei.js',
  'js/typen/index.js',
  'js/typen/metronom.js',
  'js/typen/sticking.js',
  'js/typen/youtube.js',
  'js/views/anmelden.js',
  'js/views/einstellungen.js',
  'js/views/gewichtung.js',
  'js/views/kalender.js',
  'js/views/ueben.js',
  'js/views/uebungen.js',
  'js/youtube.js',
  'manifest.webmanifest',
];
const CACHE = `pocket-app-${VERSION}`;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(['./', ...FILES].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('pocket-app-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(event.request.mode === 'navigate' ? './' : event.request, { ignoreSearch: true });
    return hit ?? fetch(event.request);
  })());
});
