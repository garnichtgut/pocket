import { h } from '../dom.js';
import { KATEGORIEN } from '../katalog.js';

const MAX = 5;

export function gewichtung(store, beiSchluss) {
  const vorher = JSON.stringify(store.einstellungen().gewichte);
  const liste = h('ul', { class: 'liste' });
  const aendere = (id, um) => {
    const { gewichte } = store.einstellungen();
    store.speichereEinstellungen({ gewichte: { ...gewichte, [id]: gewichte[id] + um } }).catch(console.error);
    zeige(`${id}${um}`);
  };
  function zeige(fokus) {
    const { gewichte } = store.einstellungen();
    liste.replaceChildren(...KATEGORIEN.map(k => {
      const g = gewichte[k.id];
      return h('li', { class: 'gewicht' },
        h('span', {}, k.name),
        h('button', { type: 'button', class: 'rund', 'aria-label': `${k.name}: weniger`, 'data-g': `${k.id}-1`, disabled: g <= 0, onclick: () => aendere(k.id, -1) }, '−'),
        h('span', { class: 'punkte', role: 'img', 'aria-label': `${g} von ${MAX}` }, Array.from({ length: MAX }, (_, i) => h('i', { class: i < g ? 'voll' : '' }))),
        h('button', { type: 'button', class: 'rund', 'aria-label': `${k.name}: mehr`, 'data-g': `${k.id}1`, disabled: g >= MAX, onclick: () => aendere(k.id, 1) }, '+'));
    }));
    if (fokus) liste.querySelector(`[data-g="${fokus}"]`)?.focus();
  }
  zeige();
  const dialog = h('dialog', { class: 'breit', onclose: () => { if (JSON.stringify(store.einstellungen().gewichte) !== vorher) beiSchluss(); } },
    h('p', {}, h('strong', {}, 'Gewichtung')),
    h('p', { class: 'muted' }, 'Mehr Punkte heißt mehr Übezeit. Ohne Punkte wird die Kategorie nicht vorgeschlagen.'),
    liste,
    h('button', { type: 'button', class: 'btn primaer', onclick: () => dialog.close() }, 'Fertig'));
  return dialog;
}
