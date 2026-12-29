import { h } from '../dom.js';
import { legeKontoAn, meldeAn } from '../konto.js';
import { alsLink, liesSchluessel, neuerSchluessel } from '../schluessel.js';

export function schluesselkarte(schluessel) {
  const meldung = h('small', { role: 'status' });
  const kopiere = async () => {
    try { await navigator.clipboard.writeText(alsLink(schluessel, location.href)); meldung.textContent = 'Link kopiert'; }
    catch { meldung.textContent = 'Kopieren geht hier nicht. Schreib den Schlüssel ab.'; }
  };
  return h('div', { class: 'schluessel' },
    h('code', {}, schluessel),
    h('button', { type: 'button', class: 'btn', onclick: kopiere }, 'Persönlichen Link kopieren'), meldung);
}

export function anmelden({ angemeldet, vorgabe }) {
  const huelle = h('section', { class: 'anmelden' });
  const fehler = h('p', { class: 'fehler', role: 'alert' });
  const beschaeftigt = an => huelle.querySelectorAll('button').forEach(b => { b.disabled = an; });
  async function versuche(aktion) {
    fehler.textContent = '';
    beschaeftigt(true);
    try { await aktion(); } catch (e) { fehler.textContent = e.message; }
    beschaeftigt(false);
  }
  const eingabe = h('input', { value: vorgabe ?? '', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Schlüssel oder Link' });
  const mitSchluessel = () => versuche(async () => {
    const schluessel = liesSchluessel(eingabe.value);
    if (!schluessel) throw new Error('Das ist kein vollständiger Schlüssel.');
    await meldeAn(schluessel);
    await angemeldet(schluessel);
  });
  const neu = () => versuche(async () => {
    const schluessel = neuerSchluessel();
    await legeKontoAn(schluessel);
    await angemeldet(schluessel, { zeigen: false });
    huelle.replaceChildren(
      h('h1', {}, 'Dein persönlicher Link'),
      h('p', {}, 'Damit öffnest du pocket auf deinen anderen Geräten. Bewahr ihn gut auf: Ohne ihn kommst du nicht mehr an deine Daten, und wer ihn hat, sieht sie.'),
      schluesselkarte(schluessel),
      h('button', { type: 'button', class: 'btn primaer gross', onclick: () => angemeldet(schluessel) }, 'Weiter'));
  });
  huelle.append(
    h('h1', {}, 'Üben ohne Planung'),
    h('p', {}, 'Zeit einstellen, loslegen. pocket sucht die Übungen aus und merkt sich alles.'),
    h('button', { type: 'button', class: 'btn primaer gross', onclick: neu }, 'Neu anfangen'),
    h('form', { class: 'formular', onsubmit: e => { e.preventDefault(); mitSchluessel(); } },
      h('label', { class: 'feld' }, 'Schon auf einem anderen Gerät? Schlüssel oder Link einfügen', eingabe),
      h('button', { class: 'btn' }, 'Anmelden')),
    fehler);
  if (vorgabe) queueMicrotask(mitSchluessel);
  return [huelle];
}
