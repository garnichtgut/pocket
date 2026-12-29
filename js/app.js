import { h } from './dom.js';
import { parseRoute } from './router.js';
import { applyTheme } from './theme.js';
import { einstellungen } from './views/einstellungen.js';

const views = {
  ueben: () => [h('h1', {}, 'Üben')],
  uebungen: () => [h('h1', {}, 'Übungen')],
  kalender: () => [h('h1', {}, 'Kalender')],
  einstellungen,
};

function render() {
  const route = parseRoute(location.hash);
  document.getElementById('view').replaceChildren(...views[route.name](route.param));
  for (const a of document.querySelectorAll('.tabs a, .icon-btn')) {
    if (a.getAttribute('href') === `#${route.name}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
}

applyTheme(document.documentElement.dataset.theme, { save: false });
addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline-Modus nicht verfügbar:', err));
}
