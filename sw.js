// Legt alle App-Dateien lokal ab, damit pocket ohne Internet startet.
// VERSION und FILES schreibt "node tools/version.mjs"; ein Test prüft, dass beides stimmt.
const VERSION = 'b7c517358cd0';
const FILES = [
  'css/style.css',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
  'index.html',
  'js/app.js',
  'js/dom.js',
  'js/router.js',
  'js/theme-early.js',
  'js/theme.js',
  'js/views/einstellungen.js',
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
