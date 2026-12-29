import { h } from '../dom.js';
import { entsperre } from '../klang.js';
import { BPM_MAX, BPM_MIN, MUSTER, SCHLAEGE, anfang, begrenzeBpm, holeAuf, muster, viertel } from '../metronom.js';

const KLANG = { eins: [1760, 0.5], schlag: [1175, 0.38], teil: [620, 0.24] };

// Plant Töne ein Stück im Voraus auf der Audio-Uhr. Die ist genau, JavaScript-Timer sind es nicht.
function erstelleKlick({ bpm, stufen, beiTon }) {
  let audio = null, busse = null, stelle = null, timer = null, bild = null, geplant = [], quellen = new Set();
  const an = { klick: true, teil: true };

  function ton({ zeit, art, vorzaehler }) {
    const [frequenz, laut] = KLANG[art];
    const osc = new OscillatorNode(audio, { frequency: frequenz, type: art === 'teil' ? 'triangle' : 'sine' });
    const gain = new GainNode(audio, { gain: 0 });
    gain.gain.setValueAtTime(laut, zeit);
    gain.gain.exponentialRampToValueAtTime(0.0001, zeit + 0.05);
    osc.connect(gain).connect(vorzaehler ? busse.aus : art === 'teil' ? busse.teil : busse.klick);
    osc.start(zeit);
    osc.stop(zeit + 0.06);
    quellen.add(osc);
    osc.onended = () => quellen.delete(osc);
  }
  function plane() {
    const jetzt = audio.currentTime;
    if (stelle.zeit < jetzt - 0.02) stelle = holeAuf(stelle, bpm, jetzt + 0.05);
    // Im Hintergrund bremst der Browser Timer auf etwa 1 s, daher dort weiter vorausplanen.
    const bis = jetzt + (document.hidden ? 2.5 : 0.5);
    while (stelle.zeit < bis) {
      const v = viertel(stelle, bpm, stufen);
      for (const t of v.toene) { ton(t); geplant.push(t); }
      stelle = v.weiter;
    }
  }
  function zeichne() {
    const jetzt = audio.currentTime - (audio.outputLatency || 0);
    let aktuell = null;
    while (geplant.length && geplant[0].zeit <= jetzt) aktuell = geplant.shift();
    if (aktuell) beiTon(aktuell);
    bild = requestAnimationFrame(zeichne);
  }
  const beiWechsel = () => { if (!document.hidden) entsperre(); plane(); };
  return {
    laeuft: () => timer !== null,
    setzeBpm: neu => { bpm = neu; },
    schalte(welcher, wert) { an[welcher] = wert; if (busse) busse[welcher].gain.value = wert ? 1 : 0; },
    start() {
      audio = entsperre();
      if (!audio || timer !== null) return;
      const aus = new GainNode(audio, { gain: 0.9 });
      aus.connect(audio.destination);
      busse = { aus, klick: new GainNode(audio, { gain: an.klick ? 1 : 0 }), teil: new GainNode(audio, { gain: an.teil ? 1 : 0 }) };
      busse.klick.connect(aus);
      busse.teil.connect(aus);
      stelle = anfang(audio.currentTime + 0.12);
      geplant = [];
      timer = setInterval(plane, 25);
      document.addEventListener('visibilitychange', beiWechsel);
      plane();
      zeichne();
    },
    stopp() {
      if (timer === null) return;
      clearInterval(timer);
      timer = null;
      cancelAnimationFrame(bild);
      document.removeEventListener('visibilitychange', beiWechsel);
      for (const q of quellen) q.disconnect();
      quellen.clear();
      busse.aus.disconnect();
    },
  };
}

function zeige(uebung, ablage, store, training) {
  const m = muster(uebung.inhalt.muster);
  const mitStufen = m.stufen.length > 1;
  let bpm = begrenzeBpm(uebung.inhalt.bpm);
  let liefVorPause = false;
  let merker = null;

  const gross = h('div', { class: 'stufe', 'aria-hidden': 'true' });
  const neben = h('p', { class: 'muted' });
  const punkte = h('div', { class: 'schlaege', 'aria-hidden': 'true' }, Array.from({ length: SCHLAEGE }, () => h('i')));
  const ruhe = () => {
    gross.textContent = mitStufen ? String(m.stufen[0]) : '–';
    gross.classList.add('ruhig');
    neben.textContent = mitStufen ? 'Schläge pro Viertel, 1 Takt pro Stufe' : 'Viertelklick';
    for (const p of punkte.children) p.className = '';
  };
  const klick = erstelleKlick({ bpm, stufen: m.stufen, beiTon(t) {
    gross.classList.toggle('ruhig', t.vorzaehler);
    gross.textContent = String(mitStufen && !t.vorzaehler ? t.stufe : t.schlag + 1);
    neben.textContent = t.vorzaehler ? 'Vorzähler' : mitStufen ? `Danach: ${t.naechste}` : 'Viertelklick';
    [...punkte.children].forEach((p, i) => { p.className = i === t.schlag ? 'an' : ''; });
  } });

  const zahl = h('output', {});
  const regler = h('input', { type: 'range', min: BPM_MIN, max: BPM_MAX, step: 1, 'aria-label': 'Tempo in BPM', oninput: () => setze(regler.value) });
  const merke = () => { clearTimeout(merker); merker = null; store.merkeInhalt(uebung.id, { bpm }).catch(console.error); };
  function setze(wert) {
    bpm = begrenzeBpm(wert);
    zahl.replaceChildren(String(bpm), h('small', {}, ' BPM'));
    regler.value = bpm;
    klick.setzeBpm(bpm);
    training.setzeBpm(bpm);
    clearTimeout(merker);
    merker = setTimeout(merke, 800);
  }
  const knopf = h('button', { type: 'button', class: 'btn gross', onclick: () => { schalte(!klick.laeuft()); liefVorPause = false; } });
  function schalte(an) {
    if (an) klick.start(); else { klick.stopp(); ruhe(); }
    knopf.textContent = klick.laeuft() ? 'Klick stoppen' : 'Klick starten';
  }
  const umschalter = (id, name) => h('label', { class: 'wahl' },
    h('input', { type: 'checkbox', checked: true, onchange: e => klick.schalte(id, e.target.checked) }), name);
  setze(bpm);
  schalte(false);

  return {
    el: h('div', { class: 'metronom' }, gross, punkte, neben,
      h('div', { class: 'steuerung' },
        h('button', { type: 'button', class: 'rund', 'aria-label': 'Langsamer', onclick: () => setze(bpm - 1) }, '−'), zahl,
        h('button', { type: 'button', class: 'rund', 'aria-label': 'Schneller', onclick: () => setze(bpm + 1) }, '+')),
      regler,
      mitStufen && h('div', { class: 'steuerung' }, umschalter('klick', 'Viertel'), umschalter('teil', 'Unterteilung')),
      knopf),
    pause(an) {
      if (an) { liefVorPause = klick.laeuft(); schalte(false); } else if (liefVorPause) schalte(true);
    },
    ende() { klick.stopp(); if (merker) merke(); },
  };
}

export const metronom = {
  felder: inhalt => [
    h('label', { class: 'feld' }, `Tempo in BPM (${BPM_MIN} bis ${BPM_MAX})`,
      h('input', { name: 'bpm', type: 'number', inputmode: 'numeric', min: BPM_MIN, max: BPM_MAX, value: inhalt.bpm ?? 80 })),
    h('label', { class: 'feld' }, 'Muster',
      h('select', { name: 'muster' }, MUSTER.map(m => h('option', { value: m.id, selected: m.id === inhalt.muster }, m.name)))),
  ],
  lies(form) {
    const bpm = Number(form.elements.bpm.value);
    if (!Number.isInteger(bpm) || bpm < BPM_MIN || bpm > BPM_MAX) throw new Error(`Gib ein Tempo zwischen ${BPM_MIN} und ${BPM_MAX} BPM ein.`);
    return { bpm, muster: muster(form.elements.muster.value).id };
  },
  zeige,
};
