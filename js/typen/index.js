// Ein Inhaltstyp besteht aus:
//   felder(inhalt, ablage, store)  Eingabefelder im Formular
//   lies(form, alt)       geprüfter Inhalt aus dem Formular, wirft Fehler mit Text für den Nutzer
//   zeige(uebung, ablage) { el, start?(), pause?(an), ende?() } für die Übeansicht.
//                         Ohne start() zählt die Übeansicht selbst von 4 herunter.
import { datei } from './datei.js';
import { frei } from './frei.js';
import { metronom } from './metronom.js';
import { sticking } from './sticking.js';
import { youtube } from './youtube.js';

const typen = { sticking, youtube, metronom, datei, frei };
export const typ = id => typen[id] ?? frei;
