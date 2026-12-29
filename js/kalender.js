import { KATEGORIEN } from './katalog.js';

// Tage eines Monats (monat 1–12), aufgefüllt mit null, Woche beginnt am Montag.
export function monatsraster(jahr, monat) {
  const leer = (new Date(jahr, monat - 1, 1).getDay() + 6) % 7;
  const tage = new Date(jahr, monat, 0).getDate();
  const praefix = `${jahr}-${String(monat).padStart(2, '0')}-`;
  return [
    ...new Array(leer).fill(null),
    ...Array.from({ length: tage }, (_, i) => praefix + String(i + 1).padStart(2, '0')),
  ];
}

export function verschiebeMonat({ jahr, monat }, um) {
  const d = new Date(jahr, monat - 1 + um, 1);
  return { jahr: d.getFullYear(), monat: d.getMonth() + 1 };
}

// 'gruen' = mindestens eine Übung abgeschlossen, 'angefangen' = nur Zeit getrackt.
export function tagesstatus(eintraege) {
  const status = new Map();
  for (const e of eintraege) {
    if (e.abgeschlossen) status.set(e.tag, 'gruen');
    else if (!status.has(e.tag)) status.set(e.tag, 'angefangen');
  }
  return status;
}

export function tagesdetails(eintraege, tag) {
  const desTages = eintraege.filter(e => e.tag === tag).sort((a, b) => a.start - b.start);
  return KATEGORIEN
    .map(kategorie => {
      const liste = desTages.filter(e => e.kategorie === kategorie.id);
      return { kategorie, eintraege: liste, minuten: liste.reduce((s, e) => s + e.minuten, 0) };
    })
    .filter(g => g.eintraege.length);
}
