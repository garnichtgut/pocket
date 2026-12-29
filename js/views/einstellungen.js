import { h } from '../dom.js';
import { KATEGORIEN } from '../katalog.js';
import { THEMES, applyTheme } from '../theme.js';

const MAX_GEWICHT = 5;

export function einstellungen({ store, neuZeichnen }) {
  const current = document.documentElement.dataset.theme;
  const { gewichte } = store.einstellungen();
  const aendere = (id, um) => {
    store.speichereEinstellungen({ gewichte: { ...gewichte, [id]: gewichte[id] + um } }).catch(console.error);
    neuZeichnen();
  };
  return [
    h('h1', {}, 'Einstellungen'),
    h('fieldset', { class: 'themes' },
      h('legend', {}, 'Aussehen'),
      THEMES.map(t => h('label', { class: 'theme', 'data-theme': t.id },
        h('input', { type: 'radio', name: 'theme', value: t.id, checked: t.id === current, onchange: () => applyTheme(t.id) }),
        h('span', { class: 'swatch' }),
        t.name))),
    h('section', {},
      h('h2', {}, 'Gewichtung'),
      h('p', { class: 'muted' }, 'Mehr Punkte heißt mehr Übezeit. Ohne Punkte wird die Kategorie nicht vorgeschlagen.'),
      h('ul', { class: 'liste' }, KATEGORIEN.map(k => h('li', { class: 'gewicht' },
        h('span', {}, k.name),
        h('button', { type: 'button', class: 'rund', 'aria-label': `${k.name}: weniger`, disabled: gewichte[k.id] <= 0, onclick: () => aendere(k.id, -1) }, '−'),
        h('span', { class: 'punkte', role: 'img', 'aria-label': `${gewichte[k.id]} von ${MAX_GEWICHT}` },
          Array.from({ length: MAX_GEWICHT }, (_, i) => h('i', { class: i < gewichte[k.id] ? 'voll' : '' }))),
        h('button', { type: 'button', class: 'rund', 'aria-label': `${k.name}: mehr`, disabled: gewichte[k.id] >= MAX_GEWICHT, onclick: () => aendere(k.id, 1) }, '+'))))),
  ];
}
