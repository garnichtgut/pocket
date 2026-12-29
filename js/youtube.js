// Links und Zeiten für YouTube-Übungen. Ohne DOM.
const ID = /^[\w-]{11}$/;
export const TEMPO_MIN = 25;
export const TEMPO_MAX = 200;

export function liesVideoId(text) {
  const roh = String(text ?? '').trim();
  let url;
  try { url = new URL(/^https?:\/\//i.test(roh) ? roh : `https://${roh}`); } catch { return null; }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const pfad = url.pathname.split('/').filter(Boolean);
  let id = null;
  if (host === 'youtu.be') id = pfad[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.searchParams.get('v') ?? (['embed', 'shorts', 'live'].includes(pfad[0]) ? pfad[1] : null);
  }
  return ID.test(id ?? '') ? id : null;
}

// "1:30", "1:02:03" oder "90" → ganze Sekunden. Leer → null, Unsinn → NaN.
export function liesZeit(text) {
  const roh = String(text ?? '').trim();
  if (!roh) return null;
  if (!/^\d+(:[0-5]?\d){0,2}$/.test(roh)) return NaN;
  return roh.split(':').reduce((s, t) => s * 60 + Number(t), 0);
}

export function zeigeZeit(sekunden) {
  if (sekunden === null || sekunden === undefined) return '';
  const ganz = Math.round(sekunden);
  const h = Math.floor(ganz / 3600), m = Math.floor(ganz / 60) % 60, s = String(ganz % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function pruefeLoop(start, ende) {
  if (Number.isNaN(start) || Number.isNaN(ende)) return 'Schreib Zeiten so: 1:30';
  if (ende !== null && ende <= (start ?? 0)) return 'Das Ende muss nach dem Start liegen.';
  return null;
}

// Loop einer Übung: { an, von, bis } in ganzen Sekunden, bis = null heißt Videoende.
// Ältere Übungen haben nur Zeiten gespeichert, dort war der Loop immer an.
export function loopAus({ start = null, ende = null, loop } = {}) {
  const gesetzt = start !== null || ende !== null;
  return { an: loop ?? gesetzt, von: Math.round(start ?? 0), bis: ende === null ? null : Math.round(ende), gesetzt };
}

// Neue Videos übernehmen, ob der Loop beim zuletzt benutzten Video an war.
export function loopVorgabe(uebungen) {
  const videos = uebungen.filter(u => u.typ === 'youtube' && !u.geloescht && u.inhalt.loop !== undefined);
  return videos.length > 0 && videos.reduce((a, b) => (b.geaendert > a.geaendert ? b : a)).inhalt.loop;
}

// Verschiebt Von oder Bis. Der Loop bleibt mindestens 1 s lang und im Video.
export function stelleLoop({ von, bis }, was, wert, dauer) {
  const max = Math.max(1, Math.floor(dauer || Infinity));
  if (was === 'bis') return { von, bis: Math.min(max, Math.max(von + 1, wert)) };
  const neu = Math.min(max - 1, Math.max(0, wert));
  // Liegt der neue Anfang hinter dem Ende, wandert der Loop in gleicher Länge mit.
  return { von: neu, bis: bis === null || neu < bis ? bis : Math.min(max, neu + (bis - von)) };
}

// Muss an den Loop-Anfang gesprungen werden?
export const loopSprung = (zeit, { an, von, bis }) => an && ((bis !== null && zeit >= bis) || zeit < von - 1);

export const naechstesTempo = (tempo, um) => Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round((tempo + um) / 5) * 5));
