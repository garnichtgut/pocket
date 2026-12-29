import { h, symbol } from '../dom.js';
import { KATEGORIEN } from '../katalog.js';
import { klick } from '../klang.js';
import { MINUTE, abgelaufen, anzeige, schritt } from '../lauf.js';
import { MAX_MINUTEN, RASTEN, aendereMinuten, begrenze, naechsteRaste, plane, reroll, schalte, zuletztGeuebt } from '../session.js';
import { typ } from '../typen/index.js';
import { gewichtung as gewichtungsdialog } from './gewichtung.js';

let plan = null;
const katName = id => KATEGORIEN.find(k => k.id === id).name;

export function ueben(app) {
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
    id: 'dauer', type: 'range', min: 0, max: RASTEN.length - 1, step: 1, 'aria-label': 'Übezeit in Minuten',
    oninput: () => stelle(RASTEN[regler.value]), onchange: merke,
  });
  const liste = h('ul', { class: 'plan' });
  const start = h('button', { type: 'button', class: 'btn primaer gross', onclick: () => { const p = plan; plan = null; training.starte(p); } }, 'Los geht’s');

  function merke() { store.speichereEinstellungen({ dauer: plan.gesamt }).catch(console.error); }
  function stelle(minuten) { setze(neuerPlan(begrenze(minuten), plan)); }
  function setze(p) { plan = { ...p, stand, gewichtung }; aktualisiere(); }
  function aktualisiere() {
    const fokus = document.activeElement?.dataset?.fokus;
    zahl.replaceChildren(String(plan.gesamt), h('small', {}, ' min'));
    regler.value = naechsteRaste(plan.gesamt);
    regler.setAttribute('aria-valuetext', `${plan.gesamt} Minuten`);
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
  const dialog = gewichtungsdialog(store, neuZeichnen);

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
    regler,
    h('div', { class: 'planleiste' }, h('span', { class: 'muted' }, 'Antippen schaltet an und aus'),
      h('button', { type: 'button', class: 'btn klein', onclick: () => dialog.showModal() }, 'Gewichtung')),
    liste, dialog,
    h('div', { class: 'start' }, start),
  ];
}

// Zählt im Sekundentakt von 4 herunter. Die Übezeit läuft dabei schon.
function einzaehler() {
  const el = h('div', { class: 'einzaehler', hidden: true, 'aria-hidden': 'true' });
  let timer = null;
  const stopp = () => { clearTimeout(timer); el.hidden = true; };
  const zeige = zahl => {
    if (!zahl) return stopp();
    el.hidden = false;
    el.textContent = String(zahl);
    klick(zahl === 4);
    timer = setTimeout(zeige, 1000, zahl - 1);
  };
  return { el, start: () => { stopp(); zeige(4); }, stopp };
}

function uebeansicht(app) {
  const { training, store } = app;
  const lauf = training.lauf();
  const s = schritt(lauf);
  const danach = lauf.schritte[lauf.index + 1];
  const inhalt = typ(s.uebung.typ).zeige(s.uebung, app.ablage, store, training);
  const pauseknopf = h('button', { type: 'button', class: 'btn gross', onclick: () => training.pause() });
  const weiterknopf = h('button', { type: 'button', class: 'btn primaer gross naechste', onclick: () => training.weiter() },
    danach ? [h('span', {}, 'Nächste Übung starten'), h('small', {}, `${danach.soll / MINUTE} min`)] : 'Fertig');
  const vorlauf = einzaehler();
  let pausiert = null;
  let begonnen = false;
  const uhr = h('div', { class: 'uhr', role: 'timer' });
  const balken = h('div', { class: 'balken' }, h('i'));
  const ecke = h('button', { type: 'button', class: 'ecke', 'aria-label': 'Bedienung ein- und ausblenden', onclick: () => ansicht.classList.toggle('bedienung') });
  const warnung = h('p', { class: 'fehler', role: 'alert' });
  const zeige = () => {
    const l = training.lauf();
    if (!l) return;
    if (l.pause !== pausiert) {
      if (!l.pause && !begonnen) {
        begonnen = true;
        ansicht.classList.remove('bedienung');
        if (inhalt.start) inhalt.start(); else if (store.einstellungen().einzaehlen) vorlauf.start();
      }
      else if (begonnen) { if (l.pause) vorlauf.stopp(); inhalt.pause?.(l.pause); }
      pausiert = l.pause;
      pauseknopf.textContent = !begonnen ? 'Start' : pausiert ? 'Weiterüben' : 'Pause';
      // Hervorgehoben ist, was als Nächstes dran ist.
      pauseknopf.classList.toggle('primaer', !begonnen);
      weiterknopf.classList.toggle('primaer', begonnen);
    }
    uhr.textContent = anzeige(l);
    uhr.classList.toggle('fertig', abgelaufen(l));
    ecke.textContent = `${l.pause ? '❚❚ ' : ''}${uhr.textContent}`;
    ecke.classList.toggle('fertig', abgelaufen(l));
    balken.firstChild.style.width = `${Math.min(100, 100 * l.gezaehlt / schritt(l).soll)}%`;
    warnung.textContent = training.speicherfehler() ? 'Speichern klappt gerade nicht. Lass die App offen.' : '';
  };
  // Noten im Vollbild: auf dem quer gehaltenen Handy von selbst, sonst per Knopf.
  const quer = matchMedia('(orientation: landscape) and (max-height: 32rem)');
  const vollbild = an => {
    ansicht.classList.toggle('voll', an);
    ansicht.classList.toggle('bedienung', an && !begonnen); // ohne Autostart ist „Start“ gleich zu sehen
    document.body.classList.toggle('vollbild', an);
  };
  const beiDrehung = () => vollbild(quer.matches || Boolean(document.fullscreenElement));
  // Vollbild mit Esc oder Zurück-Geste verlassen
  const beiVollbild = () => { if (!document.fullscreenElement && !quer.matches) vollbild(false); };
  const perKnopf = an => {
    vollbild(an);
    // Blendet auch die Browserleisten aus, wo das geht (nicht auf dem iPhone).
    if (an) document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  app.beimVerlassen(() => { training.beiTick(() => {}); vorlauf.stopp(); inhalt.ende?.(); quer.removeEventListener('change', beiDrehung); document.removeEventListener('fullscreenchange', beiVollbild); document.body.classList.remove('vollbild'); });
  const ansicht = h('section', { class: 'uebe' },
    h('header', {},
      h('span', {}, `${katName(s.kategorie)} · ${lauf.index + 1} von ${lauf.schritte.length}`),
      h('button', { type: 'button', class: 'btn leise', onclick: () => training.beende() }, 'Beenden')),
    h('h1', {}, s.uebung.name),
    h('div', { class: 'inhalt' }, inhalt.el, vorlauf.el,
      inhalt.vollbild && h('button', { type: 'button', class: 'rund aufgross', 'aria-label': 'Vollbild', onclick: () => perKnopf(true) }, symbol('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'))),
    warnung, uhr, balken, inhalt.vollbild && ecke,
    h('div', { class: 'knopfreihe uebeknoepfe' },
      inhalt.vollbild && h('button', { type: 'button', class: 'btn gross nur-voll', onclick: () => perKnopf(false) }, 'Vollbild aus'),
      pauseknopf,
      weiterknopf),
    h('p', { class: 'muted danach' }, danach ? `Danach: ${katName(danach.kategorie)} – ${danach.uebung.name}` : 'Letzte Übung'));
  zeige();
  training.beiTick(zeige);
  if (inhalt.vollbild) { beiDrehung(); quer.addEventListener('change', beiDrehung); document.addEventListener('fullscreenchange', beiVollbild); }
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  return [ansicht];
}

function abschluss({ training, neuZeichnen }) {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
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
