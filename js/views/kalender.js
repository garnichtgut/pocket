import { h } from '../dom.js';
import { monatsraster, tagesdetails, tagesstatus, verschiebeMonat } from '../kalender.js';
import { tagVon } from '../lauf.js';

let monat = null;
let tag = null;
const datum = (t, format) => new Date(`${t}T12:00`).toLocaleDateString('de-DE', format);

export function kalender({ store, neuZeichnen }) {
  const heute = tagVon(Date.now());
  const jetzt = { jahr: Number(heute.slice(0, 4)), monat: Number(heute.slice(5, 7)) };
  monat ??= jetzt;
  tag ??= heute;
  const eintraege = store.eintraege();
  const status = tagesstatus(eintraege);
  const amEnde = monat.jahr === jetzt.jahr && monat.monat === jetzt.monat;
  const blaettere = um => { monat = verschiebeMonat(monat, um); neuZeichnen(); };
  const text = { gruen: 'geübt', angefangen: 'angefangen' };

  return [
    h('h1', {}, 'Kalender'),
    h('div', { class: 'monat' },
      h('button', { type: 'button', class: 'rund', 'aria-label': 'Voriger Monat', onclick: () => blaettere(-1) }, '‹'),
      h('strong', {}, new Date(monat.jahr, monat.monat - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })),
      h('button', { type: 'button', class: 'rund', 'aria-label': 'Nächster Monat', disabled: amEnde, onclick: () => blaettere(1) }, '›')),
    h('div', { class: 'raster' },
      ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => h('small', {}, t)),
      monatsraster(monat.jahr, monat.monat).map(t => (t === null ? h('span') : h('button', {
        type: 'button', class: `tag ${status.get(t) ?? ''}${t === heute ? ' heute' : ''}`, disabled: t > heute, 'aria-pressed': String(t === tag),
        'aria-label': `${datum(t, { day: 'numeric', month: 'long' })}${status.has(t) ? `, ${text[status.get(t)]}` : ''}`,
        onclick: () => { tag = t; neuZeichnen(); },
      }, String(Number(t.slice(8))))))),
    tagesansicht(store, eintraege),
  ];
}

function tagesansicht(store, eintraege) {
  const gruppen = tagesdetails(eintraege, tag);
  const summe = gruppen.reduce((s, g) => s + g.minuten, 0);
  return h('section', { class: 'tagesansicht' },
    h('div', { class: 'kopf' },
      h('h2', {}, datum(tag, { weekday: 'long', day: 'numeric', month: 'long' })),
      summe > 0 && h('strong', {}, `${summe} min`)),
    gruppen.length ? gruppen.map(g => h('div', { class: 'gruppe' },
      h('div', { class: 'gruppenkopf' }, h('strong', {}, g.kategorie.name), h('span', {}, `${g.minuten} min`)),
      g.uebungen.map(u => uebungszeile(store, u))))
      : h('p', { class: 'muted' }, 'An diesem Tag ist nichts eingetragen.'));
}

function uebungszeile(store, u) {
  const meldung = h('small', { role: 'status' });
  // Eine Notiz pro Übung und Tag: Sie steht beim letzten Durchgang, die übrigen werden erst danach geleert.
  const speichere = async text => {
    const [letzter, ...rest] = [...u.ids].reverse();
    await store.speichereNotiz(letzter, text);
    for (const id of rest) await store.speichereNotiz(id, '');
  };
  return h('details', {},
    h('summary', {}, h('span', {}, u.name), h('small', {}, `${u.minuten} min`)),
    u.bpm.length > 0 && h('p', {}, `${u.bpm.length > 1 ? `${u.bpm[0]}–${u.bpm.at(-1)}` : u.bpm[0]} BPM`),
    h('label', { class: 'feld' }, 'Notiz',
      h('input', {
        value: u.notiz, maxlength: 300, autocomplete: 'off', placeholder: 'z. B. linke Hand noch unruhig', enterkeyhint: 'done',
        onkeydown: event => { if (event.key === 'Enter') event.target.blur(); },
        onchange: event => speichere(event.target.value).then(
          () => { meldung.textContent = 'Gespeichert'; },
          () => { meldung.textContent = 'Speichern hat nicht geklappt. Versuch es noch einmal.'; }),
      })),
    meldung);
}
