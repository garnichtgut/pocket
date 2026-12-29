import { h } from '../dom.js';
import { schluesselkarte } from './anmelden.js';
import { THEMES, applyTheme } from '../theme.js';

export function einstellungen({ store, sync, abmelden }) {
  const current = document.documentElement.dataset.theme;
  const meldung = h('p', { class: 'fehler', role: 'alert' });
  const dialog = h('dialog', {},
    h('p', {}, 'Auf diesem Gerät abmelden?'),
    h('p', { class: 'muted' }, 'Deine Daten bleiben online. Zum Anmelden brauchst du deinen Link.'), meldung,
    h('div', { class: 'knopfreihe' },
      h('button', { type: 'button', class: 'btn', onclick: () => dialog.close() }, 'Abbrechen'),
      h('button', { type: 'button', class: 'btn gefahr', onclick: () => abmelden().catch(e => { meldung.textContent = e.message; }) }, 'Abmelden')));
  const schalter = (feld, name, hinweis) => h('label', { class: 'wahl' },
    h('input', { type: 'checkbox', name: feld, checked: store.einstellungen()[feld], onchange: e => store.speichereEinstellungen({ [feld]: e.target.checked }).catch(console.error) }),
    h('span', {}, name, h('small', {}, hinweis)));
  return [
    h('h1', {}, 'Einstellungen'),
    h('fieldset', { class: 'themes' },
      h('legend', {}, 'Aussehen'),
      THEMES.map(t => h('label', { class: 'theme', 'data-theme': t.id },
        h('input', { type: 'radio', name: 'theme', value: t.id, checked: t.id === current, onchange: () => applyTheme(t.id) }),
        h('span', { class: 'swatch' }),
        t.name))),
    h('fieldset', { class: 'verhalten' },
      h('legend', {}, 'Beim Üben'),
      schalter('autostart', 'Autostart', 'Übungen und Videos laufen sofort los. Aus: Jede Übung wartet, bis du auf „Start“ tippst.'),
      schalter('einzaehlen', 'Einzählen', '4 Schläge vor dem Start. Videos starten immer ohne.')),
    h('section', {},
      h('h2', {}, 'Andere Geräte'),
      h('p', { class: 'muted' }, 'Öffne deinen Link auf dem anderen Gerät. In der installierten App auf iPhone und iPad fügst du ihn ein. Wer ihn hat, sieht deine Daten.'),
      schluesselkarte(store.schluessel()),
      h('p', { id: 'syncstatus', class: 'muted', role: 'status' }, sync.text()),
      h('button', { type: 'button', class: 'btn leise', onclick: () => dialog.showModal() }, 'Auf diesem Gerät abmelden')),
    dialog,
  ];
}
