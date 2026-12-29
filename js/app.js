import { h } from './dom.js';
import { oeffneDb } from './db.js';
import { erstelleAblage } from './ablage.js';
import { SITZUNG, erstelleFern, erstelleSende } from './konto.js';
import { parseRoute } from './router.js';
import { liesSchluessel } from './schluessel.js';
import { erstelleStore } from './store.js';
import { erstelleSync } from './sync.js';
import { applyTheme } from './theme.js';
import { erstelleTraining } from './training.js';
import { anmelden } from './views/anmelden.js';
import { einstellungen } from './views/einstellungen.js';
import { kalender } from './views/kalender.js';
import { ueben } from './views/ueben.js';
import { uebungen } from './views/uebungen.js';

const views = { ueben, uebungen, kalender, einstellungen };
const view = document.getElementById('view');
let verlassen = () => {};
const app = { store: null, training: null, ablage: null, beimVerlassen: fn => { verlassen = fn; }, neuZeichnen: zeichne, abmelden, sync: { text: syncText } };
let abgleich = async () => false;
let syncStatus = '';
let syncTimer = null;
let vorgabe = null;
let neueVersion = false;
let beruehrt = false;

function zeichne() {
  verlassen();
  verlassen = () => {};
  const gast = !app.store.schluessel();
  const route = parseRoute(location.hash);
  document.body.classList.toggle('gast', gast);
  document.body.classList.toggle('uebt', !gast && route.name === 'ueben' && app.training.laeuft());
  const inhalt = gast ? anmelden({ angemeldet, vorgabe }) : views[route.name](app, route.param);
  vorgabe = null;
  view.replaceChildren(...inhalt.flat().filter(Boolean));
  for (const a of document.querySelectorAll('.tabs a, .icon-btn')) {
    if (a.getAttribute('href') === `#${route.name}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

// Link mit Schlüssel geöffnet: Schlüssel übernehmen und aus der Adresszeile entfernen.
function liesLink() {
  if (!location.hash.includes('schluessel=')) return;
  const schluessel = liesSchluessel(location.hash);
  history.replaceState(null, '', `${location.pathname}#ueben`);
  if (!app.store.schluessel()) vorgabe = schluessel ?? 'unvollständig';
  else if (schluessel !== app.store.schluessel()) alert('Auf diesem Gerät ist schon ein anderer Schlüssel angemeldet. Melde ihn zuerst in den Einstellungen ab.');
}

async function angemeldet(schluessel, { zeigen = true } = {}) {
  if (app.store.schluessel() !== schluessel) {
    await app.store.setzeSchluessel(schluessel);
    navigator.storage?.persist?.().catch(() => {}); // bittet den Browser, die Daten nicht aufzuräumen
    if (await abgleich()) gleicheDateienAb();
  }
  if (zeigen) { zeichne(); scrollTo(0, 0); }
}

async function abmelden() {
  if (app.training.laeuft()) throw new Error('Beende zuerst deine Session.');
  await app.ablage.abgleich().catch(() => {});
  if (!(await abgleich()) || app.store.offene().length || app.ablage.offen()) throw new Error('Noch ist nicht alles online gesichert. Verbinde dich mit dem Internet und versuch es noch einmal.');
  await app.store.leere();
  localStorage.removeItem(SITZUNG);
  location.reload();
}

function planeAbgleich(ms = 1500) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { if (app.store?.schluessel() && navigator.onLine) abgleich().then(ok => ok && gleicheDateienAb()); }, ms);
}

// Neue App-Version übernehmen: gleich nach dem Start oder sobald die App im Hintergrund ist,
// aber nie beim Üben, in einem Formular oder beim Anmelden.
function ladeNeueVersion() {
  if (!neueVersion || !app.store || (beruehrt && !document.hidden)) return;
  if (app.training?.laeuft() || parseRoute(location.hash).param || document.querySelector('.anmelden, dialog[open]')) return;
  neueVersion = false;
  location.reload();
}

async function gleicheDateienAb() {
  try { await app.ablage.abgleich(); } catch (err) { console.warn('Dateien:', err.message); }
  zeigeSync('ok');
}

function zeigeSync(status, fehler) {
  if (fehler) console.warn('Abgleich:', fehler.message);
  syncStatus = status;
  zeigeSyncText();
}

// Sagt nur dann „gesichert“, wenn wirklich nichts mehr aussteht.
function syncText() {
  if (syncStatus === 'fehler') return 'Gerade keine Verbindung. Deine Daten sind auf diesem Gerät gesichert und werden später abgeglichen.';
  if (syncStatus !== 'ok' || app.store.offene().length) return 'Wird abgeglichen …';
  return app.ablage.offen() ? 'Deine Dateien werden noch hochgeladen …' : 'Alles ist online gesichert.';
}

function zeigeSyncText() {
  const el = document.getElementById('syncstatus');
  if (el) el.textContent = syncText();
}

// Neues von anderen Geräten zeigen, aber nie mitten im Üben oder Tippen.
function zeigeNeues() {
  if (app.training.laeuft() || parseRoute(location.hash).param || document.activeElement?.matches('input') || document.querySelector('dialog[open]')) return;
  zeichne();
}

applyTheme(document.documentElement.dataset.theme, { save: false });
if ('serviceWorker' in navigator) {
  const hatteVersion = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(err => console.warn('Offline-Modus nicht verfügbar:', err));
  navigator.serviceWorker.addEventListener('controllerchange', () => { neueVersion = hatteVersion; ladeNeueVersion(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) ladeNeueVersion(); });
  for (const art of ['pointerdown', 'keydown']) addEventListener(art, () => { beruehrt = true; }, { capture: true, once: true });
  setTimeout(() => {
    if (navigator.serviceWorker.controller) for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) fetch(`vendor/pdfjs/${f}`).catch(() => {});
  }, 8000);
}

try {
  const db = await oeffneDb();
  app.store = await erstelleStore(db, { beiAenderung: () => { planeAbgleich(); zeigeSyncText(); } });
  app.training = erstelleTraining(app.store, zeichne);
  abgleich = erstelleSync(app.store, erstelleSende(() => app.store.schluessel()), { beiStatus: zeigeSync, beiNeuem: zeigeNeues });
  app.ablage = await erstelleAblage(db, app.store, erstelleFern(() => app.store.schluessel()));
  liesLink();
  addEventListener('hashchange', () => { liesLink(); zeichne(); scrollTo(0, 0); });
  addEventListener('online', () => planeAbgleich(0));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) planeAbgleich(0); });
  setInterval(() => { if (!document.hidden) planeAbgleich(0); }, 60_000);
  zeichne();
  planeAbgleich(0);
  ladeNeueVersion();
} catch (err) {
  console.error(err);
  view.replaceChildren(
    h('h1', {}, 'pocket kann hier nichts speichern'),
    h('p', {}, 'Öffne die Seite in einem normalen Fenster, nicht im privaten Modus, und lade sie neu.'));
}
