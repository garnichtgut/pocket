// Regeln für Bild- und PDF-Dateien. Ohne DOM.
export const MAX_BYTES = 20 * 1024 * 1024;
const TAG = 86_400_000;

const beginnt = (bytes, muster, ab = 0) => muster.every((b, i) => bytes[ab + i] === b);

// Erkennt den Typ am Inhalt. Dateiname und Angabe des Browsers können falsch sein.
export function erkenneTyp(bytes) {
  if (beginnt(bytes, [0x25, 0x50, 0x44, 0x46])) return 'application/pdf';
  if (beginnt(bytes, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (beginnt(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (beginnt(bytes, [0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (beginnt(bytes, [0x52, 0x49, 0x46, 0x46]) && beginnt(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

export function pruefeDatei(bytes) {
  if (!bytes.length) return 'Die Datei ist leer.';
  if (bytes.length > MAX_BYTES) return 'Die Datei ist zu groß. Höchstens 20 MB gehen.';
  if (!erkenneTyp(bytes)) return 'Nur Bilder (JPG, PNG, WebP, GIF) und PDF gehen.';
  return null;
}

// Was ist zu tun, damit Gerät und Server die richtigen Dateien haben?
// lokal = [{ id, oben, seit }]. Unbenutztes bleibt einen Tag liegen, falls gerade erst gewählt.
export function dateiplan(uebungen, lokal, jetzt) {
  const gebraucht = new Set(uebungen.filter(u => !u.geloescht && u.typ === 'datei' && u.inhalt.dateiId).map(u => u.inhalt.dateiId));
  const da = new Set(lokal.map(d => d.id));
  return {
    hoch: lokal.filter(d => !d.oben && gebraucht.has(d.id)).map(d => d.id),
    runter: [...gebraucht].filter(id => !da.has(id)),
    weg: lokal.filter(d => !gebraucht.has(d.id) && jetzt - d.seit > TAG).map(d => d.id),
  };
}

// Breite einer PDF-Seite in Bildpunkten: Displayauflösung mal 1,5 als Zoomreserve.
// Nach oben begrenzt, weil Handys bei sehr großen Flächen nichts mehr anzeigen.
export const zielbreite = (cssBreite, dichte) => Math.round(Math.min(2600, cssBreite * Math.max(2, dichte || 1) * 1.5));
