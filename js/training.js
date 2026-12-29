// Verbindet die laufende Session mit Uhr, Ton, Display und Speicher.
import { abgelaufen, eintragVon, naechster, schritt, setzePause, starteEinzeln, starteLauf, ticke, volleMinuten, wiederaufnahme } from './lauf.js';
import { entsperre, signalton } from './klang.js';

const EINZELN_MINUTEN = 5;

export function erstelleTraining(store, neuZeichnen) {
  let lauf = null;
  let fertig = null;
  let intervall = null;
  let sperre = null;
  let sichtbar = !document.hidden;
  let gesichertUm = 0;
  let gewechseltUm = 0;
  let beimTick = () => {};
  let speicherfehler = false;

  const sichere = (neuerLauf, eintrag) => store.sichereLauf(neuerLauf, eintrag)
    .then(() => { speicherfehler = false; }, err => { console.error(err); speicherfehler = true; });

  async function displayAn() {
    if (!lauf || lauf.pause || document.hidden || sperre) return;
    try {
      sperre = await navigator.wakeLock?.request('screen') ?? null;
      sperre?.addEventListener('release', () => { sperre = null; });
      if (!lauf || lauf.pause) displayAus();
    } catch { /* z. B. Energiesparmodus */ }
  }
  function displayAus() { sperre?.release().catch(() => {}); sperre = null; }

  function takt() {
    if (!lauf) return;
    const vorher = lauf;
    lauf = ticke(lauf, Date.now(), sichtbar);
    const geradeFertig = !abgelaufen(vorher) && abgelaufen(lauf);
    if (geradeFertig) signalton();
    if (geradeFertig || volleMinuten(vorher) !== volleMinuten(lauf)) sichereJetzt();
    else if (Date.now() - gesichertUm > 5000 && !lauf.pause) { gesichertUm = Date.now(); sichere(lauf); }
    beimTick();
  }
  function sichereJetzt() { gesichertUm = Date.now(); sichere(lauf, eintragVon(lauf)); }

  function setze(neuerLauf) {
    lauf = neuerLauf;
    clearInterval(intervall);
    if (lauf) intervall = setInterval(takt, 200);
    if (lauf && !lauf.pause) displayAn(); else displayAus();
  }

  // Ohne Autostart wartet jede neue Übung pausiert auf „Start“.
  const bereit = neuerLauf => (store.einstellungen().autostart ? neuerLauf : setzePause(neuerLauf, true, Date.now()));

  function beginne(neuerLauf) {
    entsperre();
    fertig = null;
    setze(bereit(neuerLauf));
    sichere(lauf);
    neuZeichnen();
  }

  document.addEventListener('visibilitychange', () => {
    takt(); // zählt die vergangene Zeit noch mit der bisherigen Sichtbarkeit
    sichtbar = !document.hidden;
    if (lauf) { sichereJetzt(); if (sichtbar) { entsperre(); displayAn(); } }
  });
  addEventListener('pagehide', () => { if (lauf) { takt(); sichereJetzt(); } });

  return {
    lauf: () => lauf,
    laeuft: () => lauf !== null,
    speicherfehler: () => speicherfehler,
    fertig: () => fertig,
    fertigGesehen: () => { fertig = null; },
    unterbrochen: () => (lauf ? null : store.lauf()),
    beiTick: fn => { beimTick = fn; },

    starte: plan => beginne(starteLauf(plan, store.uebungen(), Date.now(), crypto.randomUUID())),
    starteUebung: uebung => beginne(starteEinzeln(uebung, EINZELN_MINUTEN, Date.now(), crypto.randomUUID())),
    setzeFort() {
      entsperre();
      setze(setzePause(wiederaufnahme(store.lauf(), Date.now()), false, Date.now()));
      neuZeichnen();
    },
    async verwirfUnterbrochene() { await sichere(null); neuZeichnen(); },
    pause() {
      entsperre();
      takt();
      setze(setzePause(lauf, !lauf.pause, Date.now()));
      sichereJetzt();
      beimTick(); // nicht neu zeichnen: Video und Click sollen weiterlaufen können
    },
    // Eingestelltes Tempo gehört zum Eintrag dieser Übung.
    setzeBpm(bpm) {
      const s = lauf && schritt(lauf);
      if (!s || s.uebung.typ !== 'metronom') return;
      const uebung = { ...s.uebung, inhalt: { ...s.uebung.inhalt, bpm } };
      lauf = { ...lauf, schritte: lauf.schritte.map(x => (x === s ? { ...s, uebung } : x)) };
    },
    async weiter() {
      // Schutz vor doppeltem Tippen: überspringt sonst eine ganze Übung.
      if (!lauf || Date.now() - gewechseltUm < 700) return;
      gewechseltUm = Date.now();
      entsperre();
      takt();
      const eintrag = eintragVon(lauf);
      const danach = bereit(naechster(lauf, Date.now()));
      if (schritt(danach)) { setze(danach); sichere(danach, eintrag); neuZeichnen(); } else await this.beende();
    },
    async beende() {
      takt();
      const { id } = lauf;
      const eintrag = eintragVon(lauf);
      setze(null);
      await sichere(null, eintrag);
      fertig = store.eintraege().filter(e => e.id.startsWith(`${id}-`));
      neuZeichnen();
      scrollTo(0, 0);
    },
  };
}
