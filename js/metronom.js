// Zeitplan des Metronoms. Ohne DOM und ohne Ton, 4/4-Takt.
export const SCHLAEGE = 4;
export const BPM_MIN = 30;
export const BPM_MAX = 240;

// Eine Zahl pro Takt: So oft wird jeder Viertelpuls dieses Takts unterteilt.
export const MUSTER = [
  { id: 'viertel', name: 'Viertelklick', stufen: [1] },
  { id: 'pyramide', name: 'Unterteilungs-Pyramide 1–8–2', stufen: [1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2] },
];
export const muster = id => MUSTER.find(m => m.id === id) ?? MUSTER[0];
export const begrenzeBpm = wert => Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(Number(wert)) || 60));

// Takt -1 ist der Vorzähler, er lässt sich abschalten. zeit = Beginn des aktuellen Viertels in Sekunden.
export const anfang = (zeit, vorzaehler = true) => ({ takt: vorzaehler ? -1 : 0, schlag: 0, zeit });

// Alle Töne eines Viertels und der Beginn des nächsten. Zeiten werden je Viertel neu
// aus dessen Anfang berechnet, deshalb summieren sich keine Rundungsfehler innerhalb der Unterteilung.
export function viertel(stelle, bpm, stufen) {
  const dauer = 60 / bpm;
  const vorzaehler = stelle.takt < 0;
  const stufe = vorzaehler ? 1 : stufen[stelle.takt % stufen.length];
  const naechste = vorzaehler ? stufen[0] : stufen[(stelle.takt + 1) % stufen.length];
  const toene = Array.from({ length: stufe }, (_, teil) => ({
    zeit: stelle.zeit + teil * dauer / stufe,
    art: teil ? 'teil' : stelle.schlag ? 'schlag' : 'eins',
    vorzaehler, stufe, naechste, schlag: stelle.schlag, teil,
  }));
  const letzter = stelle.schlag === SCHLAEGE - 1;
  return { toene, weiter: { takt: stelle.takt + (letzter ? 1 : 0), schlag: letzter ? 0 : stelle.schlag + 1, zeit: stelle.zeit + dauer } };
}

// Nach einer Unterbrechung (Gerät schlief): im gleichen Raster beim nächsten Viertel weitermachen.
export function holeAuf(stelle, bpm, jetzt) {
  const dauer = 60 / bpm;
  const verpasst = Math.ceil((jetzt - stelle.zeit) / dauer);
  if (verpasst <= 0) return stelle;
  const gesamt = stelle.schlag + verpasst;
  return { takt: stelle.takt + Math.floor(gesamt / SCHLAEGE), schlag: gesamt % SCHLAEGE, zeit: stelle.zeit + verpasst * dauer };
}
