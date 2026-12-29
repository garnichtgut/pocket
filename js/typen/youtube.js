import { h } from '../dom.js';
import { TEMPO_MAX, TEMPO_MIN, liesVideoId, liesZeit, loopAus, loopSprung, loopVorgabe, naechstesTempo, pruefeLoop, stelleLoop, zeigeZeit } from '../youtube.js';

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
  let loop = loopAus(uebung.inhalt);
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
  const schalter = h('input', { type: 'checkbox', checked: loop.an, onchange: () => schalteLoop(schalter.checked) });
  const kurz = h('span', { class: 'muted' });
  const zeile = (was, name) => {
    const eingabe = h('input', {
      class: 'zeitfeld', autocomplete: 'off', 'aria-label': `Loop ${name}`, enterkeyhint: 'done',
      onkeydown: e => { if (e.key === 'Enter') eingabe.blur(); },
      onchange: () => { const wert = liesZeit(eingabe.value); if (wert === null || Number.isNaN(wert)) { meldung.textContent = 'Schreib Zeiten so: 3:45'; zeigeLoop(); } else setzeLoop(was, wert); },
    });
    const wert = () => loop[was] ?? Math.floor(player?.getDuration?.() ?? 0);
    const el = h('div', { class: 'loopzeile' }, h('span', {}, name),
      h('button', { type: 'button', class: 'rund', 'aria-label': `${name}: 1 Sekunde früher`, onclick: () => setzeLoop(was, wert() - 1) }, '−'), eingabe,
      h('button', { type: 'button', class: 'rund', 'aria-label': `${name}: 1 Sekunde später`, onclick: () => setzeLoop(was, wert() + 1) }, '+'),
      h('button', { type: 'button', class: 'btn klein', 'aria-label': `${name}: aktuelle Stelle`, onclick: () => { if (bereit) setzeLoop(was, Math.round(player.getCurrentTime())); } }, 'Jetzt'));
    return { el, eingabe };
  };
  const von = zeile('von', 'Von'), bis = zeile('bis', 'Bis');
  const zeiten = h('div', { class: 'loopzeiten' }, von.el, bis.el);
  function zeigeLoop() {
    schalter.checked = loop.an;
    zeiten.hidden = !loop.an;
    von.eingabe.value = zeigeZeit(loop.von);
    bis.eingabe.value = loop.bis === null ? 'Ende' : zeigeZeit(loop.bis);
    kurz.textContent = !loop.an && loop.gesetzt ? `${zeigeZeit(loop.von)} – ${loop.bis === null ? 'Ende' : zeigeZeit(loop.bis)}` : '';
  }
  function merkeLoop() {
    loop.gesetzt = true;
    zeigeLoop();
    store.merkeInhalt(uebung.id, { start: loop.von, ende: loop.bis, loop: loop.an }).catch(console.error);
  }
  function setzeLoop(was, wert) {
    meldung.textContent = '';
    loop = { ...loop, ...stelleLoop(loop, was, wert, player?.getDuration?.()) };
    merkeLoop();
  }
  // Ausschalten behält die Zeiten. Beim allerersten Einschalten: 15 s ab der aktuellen Stelle.
  function schalteLoop(an) {
    if (an && !loop.gesetzt) {
      const jetzt = bereit ? Math.floor(player.getCurrentTime()) : 0;
      loop = { ...loop, ...stelleLoop({ von: jetzt, bis: null }, 'bis', jetzt + 15, player?.getDuration?.()) };
    }
    loop.an = an;
    merkeLoop();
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
        playerVars: { playsinline: 1, rel: 0, ...(loop.an && loop.von ? { start: loop.von } : {}) },
        events: {
          onReady: () => { bereit = true; if (beendet) return ende_(); clearTimeout(langsam); meldung.textContent = ''; nochmal.hidden = true; if (tempo !== 100) player.setPlaybackRate(tempo / 100); if (sollSpielen) spiele(); },
          onError: e => scheitere(FEHLER[e.data] ?? 'Das Video lässt sich gerade nicht abspielen.', !FEHLER[e.data]),
          onStateChange: e => { if (e.data === 1) { clearTimeout(blockiert); if (meldung.textContent.startsWith('Tippe')) meldung.textContent = ''; } if (e.data === 0 && loop.an) { player.seekTo(loop.von, true); player.playVideo(); } },
        },
      });
    } catch { if (!beendet) scheitere('Für YouTube brauchst du Internet. Die Zeit läuft trotzdem weiter.', true); }
  }
  const waechter = setInterval(() => {
    if (bereit && player.getPlayerState() === 1 && loopSprung(player.getCurrentTime(), loop)) player.seekTo(loop.von, true);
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
      h('div', { class: 'steuerung' }, h('label', { class: 'wahl' }, schalter, 'Loop'), kurz), zeiten,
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
  felder(inhalt, ablage, store) {
    const an = h('input', { type: 'checkbox', name: 'loop', checked: inhalt.url ? loopAus(inhalt).an : loopVorgabe(store.uebungen()) });
    const zeit = { oninput: e => { if (e.target.value.trim()) an.checked = true; } }; // wer Zeiten einträgt, will den Loop
    return [
      feld('url', 'YouTube-Link', inhalt.url ?? '', { type: 'text', inputmode: 'url', placeholder: 'https://www.youtube.com/watch?v=…' }),
      h('label', { class: 'wahl' }, an, h('span', {}, 'Loop', h('small', {}, 'Ohne Zeiten wiederholt sich das ganze Video.'))),
      h('div', { class: 'knopfreihe' },
        feld('start', 'Loop von (optional)', zeigeZeit(inhalt.start), { placeholder: '1:30', ...zeit }),
        feld('ende', 'bis', zeigeZeit(inhalt.ende), { placeholder: '2:15', ...zeit })),
    ];
  },
  lies(form, alt) {
    const url = form.elements.url.value.trim();
    if (!liesVideoId(url)) throw new Error('Das ist kein YouTube-Link zu einem Video.');
    const start = liesZeit(form.elements.start.value);
    const ende = liesZeit(form.elements.ende.value);
    const fehler = pruefeLoop(start, ende);
    if (fehler) throw new Error(fehler);
    const gleich = liesVideoId(alt.url) === liesVideoId(url);
    return { url, start, ende, loop: form.elements.loop.checked, tempo: gleich ? alt.tempo ?? 100 : 100 };
  },
  zeige,
};
