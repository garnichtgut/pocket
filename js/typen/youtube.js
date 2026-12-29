import { h } from '../dom.js';
import { TEMPO_MAX, TEMPO_MIN, liesVideoId, liesZeit, loopSprung, naechstesTempo, pruefeLoop, zeigeZeit } from '../youtube.js';

let api = null;
const ladeApi = () => api ??= new Promise((resolve, reject) => {
  const script = h('script', { src: 'https://www.youtube.com/iframe_api' });
  const scheitert = () => { clearTimeout(uhr); script.remove(); api = null; reject(new Error('offline')); };
  const uhr = setTimeout(scheitert, 15_000);
  window.onYouTubeIframeAPIReady = () => { clearTimeout(uhr); resolve(window.YT); };
  script.onerror = scheitert;
  document.head.append(script);
});

const FEHLER = {
  2: 'Der Link stimmt nicht. Prüfe ihn unter „Übungen“.',
  100: 'Dieses Video gibt es nicht mehr oder es ist privat.',
  101: 'Dieses Video darf nur auf YouTube selbst laufen.',
  150: 'Dieses Video darf nur auf YouTube selbst laufen.',
};

const feld = (name, label, wert, rest) => h('label', { class: 'feld' }, label, h('input', { name, value: wert, autocomplete: 'off', ...rest }));

function zeige(uebung, ablage, store) {
  const { url } = uebung.inhalt;
  let { start = null, ende = null } = uebung.inhalt;
  let tempo = uebung.inhalt.tempo ?? 100;
  let player = null;
  let bereit = false;
  let beendet = false;
  let sollSpielen = false;
  let blockiert = null;
  let pruefung = null;
  let langsam = null;

  const buehne = h('div', { class: 'video' });
  const meldung = h('p', { class: 'muted', role: 'status' });
  const nochmal = h('button', { type: 'button', class: 'btn klein', hidden: true, onclick: starte }, 'Noch einmal versuchen');
  const anzeige = h('output', {});
  const langsamer = h('button', { type: 'button', class: 'rund', 'aria-label': 'Langsamer', onclick: () => setzeTempo(naechstesTempo(tempo, -5)) }, '−');
  const schneller = h('button', { type: 'button', class: 'rund', 'aria-label': 'Schneller', onclick: () => setzeTempo(naechstesTempo(tempo, 5)) }, '+');
  const zeigeTempo = () => { anzeige.textContent = `${tempo} %`; langsamer.disabled = tempo <= TEMPO_MIN; schneller.disabled = tempo >= TEMPO_MAX; };

  function setzeTempo(neu) {
    tempo = neu;
    zeigeTempo();
    if (!bereit) return;
    player.setPlaybackRate(tempo / 100);
    clearTimeout(pruefung);
    pruefung = setTimeout(() => {
      // Was der Player wirklich spielt, zählt. Falls YouTube feine Schritte je abschafft, sieht man es hier.
      const echt = Math.round(player.getPlaybackRate() * 100);
      if (echt !== tempo) { meldung.textContent = `${tempo} % geht bei diesem Video nicht, es läuft mit ${echt} %.`; tempo = echt; zeigeTempo(); }
      else meldung.textContent = '';
      store.merkeInhalt(uebung.id, { tempo }).catch(console.error);
    }, 700);
  }
  const vonKnopf = h('button', { type: 'button', class: 'btn klein', onclick: () => setzeLoop('start') });
  const bisKnopf = h('button', { type: 'button', class: 'btn klein', onclick: () => setzeLoop('ende') });
  const ausKnopf = h('button', { type: 'button', class: 'btn klein', onclick: () => setzeLoop('aus') }, 'Loop aus');
  function zeigeLoop() {
    vonKnopf.textContent = start === null ? 'Loop ab hier' : `Ab ${zeigeZeit(start)}`;
    bisKnopf.textContent = ende === null ? 'Loop bis hier' : `Bis ${zeigeZeit(ende)}`;
    ausKnopf.hidden = start === null && ende === null;
  }
  function setzeLoop(was) {
    if (was === 'aus') start = ende = null;
    else {
      if (!bereit) return;
      const jetzt = Math.round(player.getCurrentTime() * 10) / 10;
      if (was === 'start') {
        start = jetzt;
        if (ende !== null && ende < start + 1) ende = null; // neuer Loop weiter hinten: Ende neu wählen
      } else if (jetzt < (start ?? 0) + 1) {
        meldung.textContent = 'Das Ende muss mindestens 1 Sekunde nach dem Anfang liegen.';
        return;
      } else ende = jetzt;
    }
    meldung.textContent = '';
    zeigeLoop();
    store.merkeInhalt(uebung.id, { start, ende }).catch(console.error);
  }
  // Manche Browser starten Videos mit Ton nur nach einem Tippen auf das Video selbst.
  function spiele() {
    player.playVideo();
    clearTimeout(blockiert);
    blockiert = setTimeout(() => {
      if (bereit && sollSpielen && ![1, 3].includes(player.getPlayerState())) meldung.textContent = 'Tippe auf das Video, um es zu starten.';
    }, 3000);
  }
  function scheitere(text, wiederholbar) {
    clearTimeout(langsam);
    buehne.classList.add('leer-video');
    meldung.textContent = text;
    nochmal.hidden = !wiederholbar;
  }
  async function starte() {
    nochmal.hidden = true;
    bereit = false;
    meldung.textContent = 'Video lädt …';
    clearTimeout(langsam);
    langsam = setTimeout(() => { meldung.textContent = 'Das Video lädt sehr langsam. Die Zeit läuft trotzdem weiter.'; nochmal.hidden = false; }, 20_000);
    buehne.classList.remove('leer-video');
    const videoId = liesVideoId(url);
    if (!videoId) return scheitere(FEHLER[2], false);
    try {
      const YT = await ladeApi();
      if (beendet) return;
      const ziel = h('div');
      buehne.replaceChildren(ziel);
      player = new YT.Player(ziel, {
        width: '100%', height: '100%', videoId,
        playerVars: { playsinline: 1, rel: 0, ...(start ? { start } : {}) },
        events: {
          onReady: () => { bereit = true; if (beendet) return ende_(); clearTimeout(langsam); meldung.textContent = ''; nochmal.hidden = true; if (tempo !== 100) player.setPlaybackRate(tempo / 100); if (sollSpielen) spiele(); },
          onError: e => scheitere(FEHLER[e.data] ?? 'Das Video lässt sich gerade nicht abspielen.', !FEHLER[e.data]),
          onStateChange: e => { if (e.data === 1) { clearTimeout(blockiert); if (meldung.textContent.startsWith('Tippe')) meldung.textContent = ''; } if (e.data === 0 && (start !== null || ende !== null)) { player.seekTo(start ?? 0, true); player.playVideo(); } },
        },
      });
    } catch { if (!beendet) scheitere('Für YouTube brauchst du Internet. Die Zeit läuft trotzdem weiter.', true); }
  }
  const waechter = setInterval(() => {
    if (bereit && player.getPlayerState() === 1 && loopSprung(player.getCurrentTime(), start, ende)) player.seekTo(start ?? 0, true);
  }, 150);
  function ende_() {
    beendet = true;
    clearInterval(waechter);
    clearTimeout(pruefung);
    clearTimeout(langsam);
    clearTimeout(blockiert);
    if (bereit) player.destroy();
  }
  zeigeTempo();
  zeigeLoop();
  starte();

  return {
    el: h('div', { class: 'youtube' }, buehne,
      h('div', { class: 'steuerung' }, h('span', { class: 'muted' }, 'Tempo'), langsamer, anzeige, schneller),
      h('div', { class: 'steuerung' }, vonKnopf, bisKnopf, ausKnopf),
      meldung, nochmal),
    start() { sollSpielen = true; if (bereit) spiele(); },
    pause(an) {
      if (!bereit) { sollSpielen = !an; return; }
      if (an) { sollSpielen = [1, 3].includes(player.getPlayerState()); player.pauseVideo(); } else if (sollSpielen) spiele();
    },
    ende: ende_,
  };
}

export const youtube = {
  felder: inhalt => [
    feld('url', 'YouTube-Link', inhalt.url ?? '', { type: 'text', inputmode: 'url', placeholder: 'https://www.youtube.com/watch?v=…' }),
    h('div', { class: 'knopfreihe' },
      feld('start', 'Loop von (optional)', zeigeZeit(inhalt.start), { placeholder: '1:30' }),
      feld('ende', 'bis', zeigeZeit(inhalt.ende), { placeholder: '2:15' })),
  ],
  lies(form, alt) {
    const url = form.elements.url.value.trim();
    if (!liesVideoId(url)) throw new Error('Das ist kein YouTube-Link zu einem Video.');
    const start = liesZeit(form.elements.start.value);
    const ende = liesZeit(form.elements.ende.value);
    const fehler = pruefeLoop(start, ende);
    if (fehler) throw new Error(fehler);
    return { url, start, ende, tempo: liesVideoId(alt.url) === liesVideoId(url) ? alt.tempo ?? 100 : 100 };
  },
  zeige,
};
