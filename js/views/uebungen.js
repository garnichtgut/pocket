import { h, symbol } from '../dom.js';
import { typ as inhaltstyp } from '../typen/index.js';
import { KATEGORIEN, STATUS, TYPEN, gruppiert, zaehleStatus } from '../katalog.js';

let filter = 'aktiv';
const typName = id => TYPEN.find(t => t.id === id).name;

export function uebungen({ store, neuZeichnen, ablage, training }, id) {
  if (id === 'neu') return formular(store, null, ablage);
  if (id) {
    const uebung = store.uebung(id);
    if (uebung) return formular(store, uebung, ablage);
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
        h('a', { href: `#uebungen/${u.id}` }, h('span', {}, u.name), h('small', {}, typName(u.typ))),
        h('button', { type: 'button', class: 'rund los', 'aria-label': `${u.name} jetzt üben`, title: 'Jetzt üben', onclick: () => { training.starteUebung(u); location.hash = '#ueben'; } },
          symbol('M8 5l11 7-11 7z')))))))
      : h('p', { class: 'leer' }, `Keine Übung mit Status „${STATUS.find(s => s.id === filter).name}“.`),
  ];
}

const auswahl = (name, label, liste, wert, onchange) => h('label', { class: 'feld' }, label,
  h('select', { name, onchange }, liste.map(x => h('option', { value: x.id, selected: x.id === wert }, x.name))));

function formular(store, uebung, ablage) {
  const felder = h('div', { class: 'formular' });
  const zeigeFelder = id => felder.replaceChildren(...inhaltstyp(id).felder(id === uebung?.typ ? uebung.inhalt : {}, ablage, store));
  zeigeFelder(uebung?.typ ?? 'frei');
  let speichert = false;
  const fehler = h('p', { class: 'fehler', role: 'alert' });
  const zurueck = () => { location.hash = '#uebungen'; };
  const versuche = async aktion => {
    if (speichert) return;
    speichert = true;
    fehler.textContent = '';
    try { await aktion(); zurueck(); } catch (e) { fehler.textContent = e.message || 'Speichern hat nicht geklappt. Versuch es noch einmal.'; }
    speichert = false;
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
        const form = event.target;
        const { name, kategorie, typ, status } = Object.fromEntries(new FormData(form));
        versuche(async () => {
          if (!name.trim()) throw new Error('Gib der Übung einen Namen.');
          const inhalt = await inhaltstyp(typ).lies(form, typ === uebung?.typ ? uebung.inhalt : {}, ablage);
          await store.speichereUebung({ ...uebung, name, kategorie, typ, status, inhalt });
        });
      },
    },
    h('label', { class: 'feld' }, 'Name',
      h('input', { name: 'name', value: uebung?.name ?? '', maxlength: 120, autocomplete: 'off', enterkeyhint: 'done' })),
    auswahl('kategorie', 'Kategorie', KATEGORIEN, uebung?.kategorie ?? 'technik'),
    auswahl('typ', 'Typ', TYPEN, uebung?.typ ?? 'frei', e => zeigeFelder(e.target.value)),
    felder,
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
