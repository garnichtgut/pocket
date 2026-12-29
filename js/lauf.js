// Eine laufende Session als reine Daten. Zeiten in Millisekunden.
export const MINUTE = 60_000;
// Zwei Takte der Uhr liegen normal < 1 s auseinander. Größere Lücken heißen:
// App im Hintergrund oder Gerät im Ruhezustand.
const LUECKE = 5000;

export function starteLauf(plan, uebungen, jetzt, id) {
  const schritte = plan.zeilen.filter(z => z.minuten).map((z, i) => ({
    id: `${id}-${i}`, kategorie: z.kategorie, soll: z.minuten * MINUTE,
    uebung: uebungen.find(u => u.id === z.uebungId),
  }));
  return { id, schritte, index: 0, gezaehlt: 0, start: jetzt, zuletzt: jetzt, pause: false };
}

// Eine einzelne Übung direkt aus dem Katalog.
export const starteEinzeln = (uebung, minuten, jetzt, id) => ({
  id, schritte: [{ id: `${id}-0`, kategorie: uebung.kategorie, soll: minuten * MINUTE, uebung }],
  index: 0, gezaehlt: 0, start: jetzt, zuletzt: jetzt, pause: false,
});

export const schritt = lauf => lauf.schritte[lauf.index] ?? null;
export const abgelaufen = lauf => lauf.gezaehlt >= schritt(lauf).soll;
export const volleMinuten = lauf => Math.floor(lauf.gezaehlt / MINUTE);

// Zählt die Zeit seit dem letzten Aufruf dazu. Im Hintergrund höchstens bis zur doppelten Übezeit.
export function ticke(lauf, jetzt, sichtbar) {
  const delta = Math.max(0, jetzt - lauf.zuletzt);
  if (lauf.pause || !schritt(lauf)) return { ...lauf, zuletzt: jetzt };
  let gezaehlt = lauf.gezaehlt + delta;
  if (!sichtbar || delta > LUECKE) gezaehlt = Math.max(lauf.gezaehlt, Math.min(gezaehlt, 2 * schritt(lauf).soll));
  return { ...lauf, gezaehlt, zuletzt: jetzt };
}

export const setzePause = (lauf, pause, jetzt) => ({ ...lauf, pause, zuletzt: jetzt });

export const naechster = (lauf, jetzt) =>
  ({ ...lauf, index: lauf.index + 1, gezaehlt: 0, start: jetzt, zuletzt: jetzt, pause: false });

// Nach Schließen oder Absturz: pausiert weitermachen. Die Zeit dazwischen zählt nicht.
export const wiederaufnahme = (lauf, jetzt) => ({ ...lauf, pause: true, zuletzt: jetzt });

// Kalendertag in Ortszeit. Es zählt der Tag, an dem die Übung begonnen hat.
export function tagVon(zeit) {
  const d = new Date(zeit);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Eintrag fürs Tracking oder null, solange keine volle Minute geübt wurde.
export function eintragVon(lauf) {
  const s = schritt(lauf);
  const minuten = volleMinuten(lauf);
  if (!s || minuten < 1) return null;
  return {
    id: s.id, tag: tagVon(lauf.start), start: lauf.start, minuten, abgeschlossen: abgelaufen(lauf),
    kategorie: s.kategorie, uebungId: s.uebung.id, name: s.uebung.name, typ: s.uebung.typ,
    bpm: s.uebung.typ === 'metronom' ? s.uebung.inhalt.bpm ?? null : null,
  };
}

// Restzeit aufgerundet, Zeit darüber abgerundet: 5:00 … 0:01, dann +0:00 …
export function anzeige(lauf) {
  const rest = schritt(lauf).soll - lauf.gezaehlt;
  const s = rest > 0 ? Math.ceil(rest / 1000) : Math.floor(-rest / 1000);
  return `${rest > 0 ? '' : '+'}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
