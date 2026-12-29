// Der persönliche Schlüssel ersetzt E-Mail und Passwort. Ohne leicht verwechselbare Zeichen (I, L, O, U).
const ZEICHEN = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const LAENGE = 28; // 140 Bit Zufall, nicht zu erraten

export function neuerSchluessel() {
  const bytes = crypto.getRandomValues(new Uint8Array(LAENGE));
  return gruppiere(Array.from(bytes, b => ZEICHEN[b & 31]).join(''));
}
const gruppiere = s => s.match(/.{4}/g).join('-');

// Liest einen Schlüssel aus Eingabe oder ganzem Link. Liefert null, wenn er nicht stimmen kann.
export function liesSchluessel(text) {
  const roh = String(text ?? '').trim().split('schluessel=').at(-1)
    .toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  return roh.length === LAENGE && [...roh].every(z => ZEICHEN.includes(z)) ? gruppiere(roh) : null;
}

export const alsLink = (schluessel, basis) => `${basis.split('#')[0]}#schluessel=${schluessel}`;

const hash = async text => Array.from(
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
  b => b.toString(16).padStart(2, '0')).join('');

// Technische Zugangsdaten für Supabase. Aus ihnen lässt sich der Schlüssel nicht zurückrechnen.
export async function zugang(schluessel) {
  return {
    email: `${(await hash(`pocket-konto:${schluessel}`)).slice(0, 32)}@garnichtgut.github.io`,
    password: await hash(`pocket-passwort:${schluessel}`),
  };
}
