// Regeln für Übungen. Ohne DOM und ohne Speicher, damit alles testbar bleibt.
export const KATEGORIEN = [
  { id: 'warmup', name: 'Warmup', gewicht: 1 },
  { id: 'technik', name: 'Technik', gewicht: 2 },
  { id: 'timing', name: 'Timing', gewicht: 1 },
  { id: 'unabhaengigkeit', name: 'Unabhängigkeit', gewicht: 1 },
  { id: 'repertoire', name: 'Repertoire', gewicht: 1 },
  { id: 'musik', name: 'Zu Musik', gewicht: 2 },
];

export const STATUS = [
  { id: 'aktiv', name: 'Aktiv', hinweis: 'Wird beim Üben gezogen' },
  { id: 'geparkt', name: 'Geparkt', hinweis: 'Interessant, aber gerade nicht dran' },
  { id: 'sitzt', name: 'Sitzt', hinweis: 'Kannst du jederzeit abrufen' },
  { id: 'verworfen', name: 'Verworfen', hinweis: 'Aus dem Sinn' },
];

export const TYPEN = [
  { id: 'sticking', name: 'Sticking' },
  { id: 'youtube', name: 'YouTube' },
  { id: 'metronom', name: 'Metronom' },
  { id: 'datei', name: 'Datei' },
  { id: 'frei', name: 'Frei' },
];

// Feste IDs und Zeitstempel 0: Zwei Geräte erzeugen so nie doppelte Startübungen,
// und jede echte Änderung gewinnt gegen den Startkatalog.
export const STARTKATALOG = [
  { id: 'start-singles-doubles', name: 'Singles & Doubles', kategorie: 'warmup', typ: 'sticking',
    inhalt: { text: 'RLRL ×4 · RRLL ×4\nRLRL ×4 · RLLR ×4\nLRLR ×4 · LLRR ×4\nLRLR ×4 · LRRL ×4' } },
  { id: 'start-igoe', name: 'Tommy Igoe – Better Hands for a Lifetime', kategorie: 'technik', typ: 'youtube',
    inhalt: { url: 'https://www.youtube.com/watch?v=hEbgzvFdSpk' } },
  { id: 'start-pyramide', name: 'Unterteilungs-Pyramide', kategorie: 'timing', typ: 'metronom',
    inhalt: { bpm: 60, muster: 'pyramide' } },
  { id: 'start-ostinato', name: 'Ostinato + eine Gliedmaße auf Reise', kategorie: 'unabhaengigkeit', typ: 'metronom',
    inhalt: { bpm: 60, muster: 'viertel' } },
  { id: 'start-frei', name: 'Frei spielen', kategorie: 'musik', typ: 'frei', inhalt: {} },
].map(u => ({ ...u, status: 'aktiv', geaendert: 0, geloescht: false }));

const kennt = (liste, id) => liste.some(x => x.id === id);

// Liefert eine Fehlermeldung für den Nutzer oder null.
export function pruefeUebung(u) {
  if (!u.name?.trim()) return 'Gib der Übung einen Namen.';
  if (!kennt(KATEGORIEN, u.kategorie)) return 'Wähle eine Kategorie.';
  if (!kennt(TYPEN, u.typ)) return 'Wähle einen Typ.';
  if (!kennt(STATUS, u.status)) return 'Wähle einen Status.';
  return null;
}

export const vorhandene = uebungen => uebungen.filter(u => !u.geloescht);
export const pool = (uebungen, kategorie) =>
  vorhandene(uebungen).filter(u => u.status === 'aktiv' && u.kategorie === kategorie);

export function gruppiert(uebungen, status) {
  return KATEGORIEN
    .map(k => ({
      kategorie: k,
      uebungen: vorhandene(uebungen)
        .filter(u => u.status === status && u.kategorie === k.id)
        .sort((a, b) => a.name.localeCompare(b.name, 'de')),
    }))
    .filter(g => g.uebungen.length);
}

export const zaehleStatus = uebungen =>
  Object.fromEntries(STATUS.map(s => [s.id, vorhandene(uebungen).filter(u => u.status === s.id).length]));
