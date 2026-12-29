import { h } from '../dom.js';
import { KATEGORIEN, STATUS, TYPEN, gruppiert, zaehleStatus } from '../katalog.js';

let filter = 'aktiv';
const typName = id => TYPEN.find(t => t.id === id).name;

export function uebungen({ store, neuZeichnen }, id) {
  if (id === 'neu') return formular(store, null);
  if (id) {
    const uebung = store.uebung(id);
    if (uebung) return formular(store, uebung);
  }
  const alle = store.uebungen();
  const anzahl = zaehleStatus(alle);
  const gruppen = gruppiert(alle, filter);
  return [
    h('div', { class: 'kopf' },
      h('h1', {}, 'Übungen'),
      h('a', { class: 'btn primaer', href: '#uebungen/neu' }, '+ Neu')),
    h('div', { class: 'segmente', role: 'group', 'aria-label': 'Status' },
      STATUS.map(s => h('button', {
        type: 'button', 'aria-pressed': String(s.id === filter),
        onclick: () => { filter = s.id; neuZeichnen(); },
      }, s.name, h('small', {}, anzahl[s.id])))),
    gruppen.length ? gruppen.map(g => h('section', {},
      h('h2', {}, g.kategorie.name),
      h('ul', { class: 'liste' }, g.uebungen.map(u => h('li', {},
        h('a', { href: `#uebungen/${u.id}` }, h('span', {}, u.name), h('small', {}, typName(u.typ))))))))
      : h('p', { class: 'leer' }, `Keine Übung mit Status „${STATUS.find(s => s.id === filter).name}“.`),
  ];
}

const auswahl = (name, label, liste, wert) => h('label', { class: 'feld' }, label,
  h('select', { name }, liste.map(x => h('option', { value: x.id, selected: x.id === wert }, x.name))));

function formular(store, uebung) {
  const fehler = h('p', { class: 'fehler', role: 'alert' });
  const zurueck = () => { location.hash = '#uebungen'; };
  const versuche = async aktion => {
    try { await aktion(); zurueck(); } catch (e) { fehler.textContent = e.message || 'Speichern hat nicht geklappt. Versuch es noch einmal.'; }
  };
  const dialog = uebung && h('dialog', {},
    h('p', {}, `„${uebung.name}“ löschen?`),
    h('p', { class: 'muted' }, 'Deine geübte Zeit bleibt im Kalender.'),
    h('div', { class: 'knopfreihe' },
      h('button', { type: 'button', class: 'btn', onclick: () => dialog.close() }, 'Abbrechen'),
      h('button', { type: 'button', class: 'btn gefahr', onclick: () => versuche(() => store.loescheUebung(uebung.id)) }, 'Löschen')));

  return [
    h('h1', {}, uebung ? 'Übung bearbeiten' : 'Neue Übung'),
    h('form', {
      class: 'formular', novalidate: true,
      onsubmit: event => {
        event.preventDefault();
        const werte = Object.fromEntries(new FormData(event.target));
        versuche(() => store.speichereUebung({ ...uebung, ...werte }));
      },
    },
    h('label', { class: 'feld' }, 'Name',
      h('input', { name: 'name', value: uebung?.name ?? '', maxlength: 120, autocomplete: 'off', enterkeyhint: 'done' })),
    auswahl('kategorie', 'Kategorie', KATEGORIEN, uebung?.kategorie ?? 'technik'),
    auswahl('typ', 'Typ', TYPEN, uebung?.typ ?? 'frei'),
    h('fieldset', {},
      h('legend', {}, 'Status'),
      STATUS.map(s => h('label', { class: 'wahl' },
        h('input', { type: 'radio', name: 'status', value: s.id, checked: s.id === (uebung?.status ?? 'aktiv') }),
        h('span', {}, s.name, h('small', {}, s.hinweis))))),
    fehler,
    h('div', { class: 'knopfreihe' },
      h('a', { class: 'btn', href: '#uebungen' }, 'Abbrechen'),
      h('button', { class: 'btn primaer' }, 'Speichern')),
    uebung && h('button', { type: 'button', class: 'btn leise', onclick: () => dialog.showModal() }, 'Übung löschen')),
    dialog,
  ];
}
