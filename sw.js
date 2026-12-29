// Legt alle App-Dateien lokal ab, damit pocket ohne Internet startet.
// VERSION und FILES schreibt "node tools/version.mjs"; ein Test prüft, dass beides stimmt.
const VERSION = '7c3478a797fa';
const FILES = [
  'css/style.css',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
  'index.html',
  'js/ablage.js',
  'js/app.js',
  'js/config.js',
  'js/datei.js',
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
  'js/typen/datei.js',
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
// Die große PDF-Anzeige ändert sich selten und wird nicht bei jeder neuen App-Version neu geladen.
const PDF_CACHE = 'pocket-pdfjs-6.5.438';
const PDF_FILES = ['vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(['./', ...FILES].map(url => new Request(url, { cache: 'reload' })));
    // Scheitert der große PDF-Teil, soll der Rest trotzdem offline gehen. Er wird dann beim ersten PDF geholt.
    try {
      const pdf = await caches.open(PDF_CACHE);
      for (const f of PDF_FILES) if (!(await pdf.match(f))) await pdf.add(f);
    } catch (err) { console.warn('PDF-Anzeige noch nicht offline:', err); }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('pocket-') && key !== CACHE && key !== PDF_CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(url.pathname.includes('/vendor/') ? PDF_CACHE : CACHE);
    const hit = await cache.match(event.request.mode === 'navigate' ? './' : event.request, { ignoreSearch: true });
    if (hit) return hit;
    const antwort = await fetch(event.request);
    if (antwort.ok && url.pathname.includes('/vendor/')) await cache.put(event.request, antwort.clone());
    return antwort;
  })());
});
