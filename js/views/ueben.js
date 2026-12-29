import { h } from '../dom.js';
import { KATEGORIEN } from '../katalog.js';
import { abgelaufen, anzeige, schritt } from '../lauf.js';
import { MAX_MINUTEN, aendereMinuten, begrenze, plane, reroll, schalte, zuletztGeuebt } from '../session.js';

let plan = null;
const katName = id => KATEGORIEN.find(k => k.id === id).name;
const symbol = pfad => {
  const huelle = h('span', { class: 'symbol' });
  huelle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${pfad}"/></svg>`;
  return huelle;
};

export function ueben(app) {
  app.training.beiTick(() => {});
  if (app.training.laeuft()) return uebeansicht(app);
  if (app.training.fertig()) return abschluss(app);
  return baukasten(app);
}

function baukasten({ store, training, neuZeichnen }) {
  const { gewichte } = store.einstellungen();
  const uebungen = store.uebungen();
  const neuerPlan = (gesamt, vorher) => plane({
    gesamt, uebungen, gewichte, zuletzt: zuletztGeuebt(store.eintraege()), vorher });
  // Neu planen, wenn sich der Katalog geändert hat. Eine neue Gewichtung ersetzt die Eingabe von Hand.
  const gewichtung = JSON.stringify(gewichte);
  if (plan && plan.gewichtung !== gewichtung) plan.basis = null;
  const stand = JSON.stringify([gewichte, uebungen.map(u => [u.id, u.geaendert])]);
  if (plan?.stand !== stand) plan = { ...neuerPlan(plan?.gesamt ?? store.einstellungen().dauer, plan), stand, gewichtung };

  const zahl = h('output', { class: 'gesamt', for: 'dauer' });
  const regler = h('input', {
    id: 'dauer', type: 'range', min: 1, max: MAX_MINUTEN, step: 1, 'aria-label': 'Übezeit in Minuten',
    oninput: () => stelle(regler.value), onchange: merke,
  });
  const liste = h('ul', { class: 'plan' });
  const start = h('button', { type: 'button', class: 'btn primaer gross', onclick: () => { const p = plan; plan = null; training.starte(p); } }, 'Los geht’s');

  function merke() { store.speichereEinstellungen({ dauer: plan.gesamt }).catch(console.error); }
  function stelle(minuten) { setze(neuerPlan(begrenze(minuten), plan)); }
  function setze(p) { plan = { ...p, stand, gewichtung }; aktualisiere(); }
  function aktualisiere() {
    const fokus = document.activeElement?.dataset?.fokus;
    zahl.replaceChildren(String(plan.gesamt), h('small', {}, ' min'));
    regler.value = plan.gesamt;
    start.disabled = !plan.zeilen.some(z => z.minuten);
    liste.replaceChildren(...plan.zeilen.map(zeile));
    if (fokus) liste.querySelector(`[data-fokus="${fokus}"]`)?.focus();
  }
  function zeile(z) {
    const an = z.minuten > 0;
    const uebung = store.uebung(z.uebungId);
    const name = katName(z.kategorie);
    return h('li', { class: an ? 'an' : 'aus' },
      h('button', {
        type: 'button', class: 'schalter', 'aria-pressed': String(an), disabled: !z.anzahl, 'data-fokus': `s-${z.kategorie}`,
        onclick: () => setze(schalte(plan, z.kategorie, gewichte)),
      }, h('strong', {}, name), h('span', {}, uebung?.name ?? 'Keine aktive Übung')),
      an && h('button', {
        type: 'button', class: 'rund', disabled: z.anzahl < 2, 'aria-label': `Andere Übung für ${name}`, 'data-fokus': `r-${z.kategorie}`,
        onclick: () => setze(reroll(plan, z.kategorie, uebungen)),
      }, symbol('M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5')),
      an && h('div', { class: 'zeit' },
        h('button', { type: 'button', class: 'rund', 'aria-label': `${name}: 1 Minute weniger`, disabled: z.minuten < 2, 'data-fokus': `m-${z.kategorie}`, onclick: () => setze(aendereMinuten(plan, z.kategorie, -1)) }, '−'),
        h('b', {}, String(z.minuten)),
        h('button', { type: 'button', class: 'rund', 'aria-label': `${name}: 1 Minute mehr`, disabled: plan.gesamt >= MAX_MINUTEN, 'data-fokus': `p-${z.kategorie}`, onclick: () => setze(aendereMinuten(plan, z.kategorie, 1)) }, '+')));
  }
  aktualisiere();

  const offen = training.unterbrochen();
  return [
    offen && h('section', { class: 'hinweis' },
      h('p', {}, h('strong', {}, 'Unterbrochene Session'), h('br'), `${katName(schritt(offen).kategorie)}: ${schritt(offen).uebung.name}`),
      h('div', { class: 'knopfreihe' },
        h('button', { type: 'button', class: 'btn', onclick: () => training.verwirfUnterbrochene() }, 'Beenden'),
        h('button', { type: 'button', class: 'btn primaer', onclick: () => training.setzeFort() }, 'Fortsetzen'))),
    h('h1', { class: 'frage' }, 'Wie lange willst du üben?'),
    h('div', { class: 'dauer' },
      h('button', { type: 'button', class: 'rund', 'aria-label': '1 Minute weniger', onclick: () => { stelle(plan.gesamt - 1); merke(); } }, '−'),
      zahl,
      h('button', { type: 'button', class: 'rund', 'aria-label': '1 Minute mehr', onclick: () => { stelle(plan.gesamt + 1); merke(); } }, '+')),
    regler, liste,
    h('div', { class: 'start' }, start),
  ];
}

function uebeansicht({ training }) {
  const lauf = training.lauf();
  const s = schritt(lauf);
  const danach = lauf.schritte[lauf.index + 1];
  const uhr = h('div', { class: 'uhr', role: 'timer' });
  const balken = h('div', { class: 'balken' }, h('i'));
  const warnung = h('p', { class: 'fehler', role: 'alert' });
  const zeige = () => {
    const l = training.lauf();
    if (!l) return;
    uhr.textContent = anzeige(l);
    uhr.classList.toggle('fertig', abgelaufen(l));
    balken.firstChild.style.width = `${Math.min(100, 100 * l.gezaehlt / schritt(l).soll)}%`;
    warnung.textContent = training.speicherfehler() ? 'Speichern klappt gerade nicht. Lass die App offen.' : '';
  };
  zeige();
  training.beiTick(zeige);
  return [h('section', { class: 'uebe' },
    h('header', {},
      h('span', {}, `${katName(s.kategorie)} · ${lauf.index + 1} von ${lauf.schritte.length}`),
      h('button', { type: 'button', class: 'btn leise', onclick: () => training.beende() }, 'Session beenden')),
    h('h1', {}, s.uebung.name),
    h('div', { class: 'inhalt' }),
    warnung, uhr, balken,
    h('div', { class: 'knopfreihe' },
      h('button', { type: 'button', class: 'btn gross', onclick: () => training.pause() }, lauf.pause ? 'Weiterüben' : 'Pause'),
      h('button', { type: 'button', class: 'btn primaer gross', onclick: () => training.weiter() }, danach ? 'Weiter' : 'Fertig')),
    h('p', { class: 'muted danach' }, danach ? `Danach: ${katName(danach.kategorie)} – ${danach.uebung.name}` : 'Letzte Übung'))];
}

function abschluss({ training, neuZeichnen }) {
  const eintraege = training.fertig();
  const minuten = eintraege.reduce((summe, e) => summe + e.minuten, 0);
  return [h('section', { class: 'abschluss' },
    h('h1', {}, minuten ? `${minuten} min geübt` : 'Session beendet'),
    minuten ? h('ul', { class: 'liste' }, eintraege.map(e => h('li', {}, h('div', {}, h('span', {}, e.name), h('small', {}, `${e.minuten} min`)))))
      : h('p', { class: 'muted' }, 'Gespeichert wird ab einer vollen Minute.'),
    h('div', { class: 'knopfreihe' },
      h('a', { class: 'btn', href: '#kalender', onclick: () => training.fertigGesehen() }, 'Zum Kalender'),
      h('button', { type: 'button', class: 'btn primaer', onclick: () => { training.fertigGesehen(); neuZeichnen(); } }, 'Neue Session')))];
}
