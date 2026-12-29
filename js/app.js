import { h } from './dom.js';
import { oeffneDb } from './db.js';
import { parseRoute } from './router.js';
import { erstelleStore } from './store.js';
import { applyTheme } from './theme.js';
import { einstellungen } from './views/einstellungen.js';
import { uebungen } from './views/uebungen.js';
import { kalender } from './views/kalender.js';
import { ueben } from './views/ueben.js';
import { erstelleTraining } from './training.js';

const views = {
  ueben,
  uebungen,
  kalender,
  einstellungen,
};
const app = { store: null, training: null, neuZeichnen: zeichne };
const view = document.getElementById('view');

function zeichne() {
  const route = parseRoute(location.hash);
  document.body.classList.toggle('uebt', route.name === 'ueben' && app.training.laeuft());
  view.replaceChildren(...views[route.name](app, route.param).flat().filter(Boolean));
  for (const a of document.querySelectorAll('.tabs a, .icon-btn')) {
    if (a.getAttribute('href') === `#${route.name}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

applyTheme(document.documentElement.dataset.theme, { save: false });
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline-Modus nicht verfügbar:', err));
}

try {
  app.store = await erstelleStore(await oeffneDb());
  app.training = erstelleTraining(app.store, zeichne);
  addEventListener('hashchange', () => { zeichne(); scrollTo(0, 0); });
  zeichne();
} catch (err) {
  console.error(err);
  view.replaceChildren(
    h('h1', {}, 'pocket kann hier nichts speichern'),
    h('p', {}, 'Öffne die Seite in einem normalen Fenster, nicht im privaten Modus, und lade sie neu.'));
}
