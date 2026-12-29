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

// "1:30", "1:02:03", "1:30,5" oder "90" → Sekunden. Leer → null, Unsinn → NaN.
export function liesZeit(text) {
  const roh = String(text ?? '').trim();
  if (!roh) return null;
  if (!/^\d+(:[0-5]?\d){0,2}([.,]\d)?$/.test(roh)) return NaN;
  return roh.replace(',', '.').split(':').reduce((s, t) => s * 60 + Number(t), 0);
}

export function zeigeZeit(sekunden) {
  if (sekunden === null || sekunden === undefined) return '';
  const zehntel = Math.round(sekunden * 10) % 10;
  sekunden = Math.round(sekunden * 10) / 10;
  const h = Math.floor(sekunden / 3600), m = Math.floor(sekunden / 60) % 60, s = String(Math.floor(sekunden) % 60).padStart(2, '0') + (zehntel ? `,${zehntel}` : '');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function pruefeLoop(start, ende) {
  if (Number.isNaN(start) || Number.isNaN(ende)) return 'Schreib Zeiten so: 1:30';
  if (ende !== null && ende <= (start ?? 0)) return 'Das Ende muss nach dem Start liegen.';
  return null;
}

// Muss an den Loop-Anfang gesprungen werden?
export function loopSprung(zeit, start, ende) {
  if (ende === null) return false;
  return zeit >= ende || zeit < (start ?? 0) - 1;
}

export const naechstesTempo = (tempo, um) => Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round((tempo + um) / 5) * 5));
