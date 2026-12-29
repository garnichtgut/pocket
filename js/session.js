// Session-Baukasten: Wie viele Übungen, welche Kategorien, wie viel Zeit, welche Übung.
import { KATEGORIEN, pool } from './katalog.js';

export const MAX_MINUTEN = 180;
// Rasten des Reglers: vorne fein, hinten grob. Dazwischen und darunter geht es mit + und −.
export const RASTEN = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 105, 120, 150, 180];
const ZIEL_MINUTEN = 5;

export const begrenze = m => Math.min(MAX_MINUTEN, Math.max(1, Math.round(Number(m)) || 1));

export const naechsteRaste = minuten => RASTEN.reduce((beste, r, i) =>
  (Math.abs(r - minuten) < Math.abs(RASTEN[beste] - minuten) ? i : beste), 0);

export function anzahlUebungen(gesamt) {
  if (gesamt <= 5) return 1;
  if (gesamt <= 8) return 2;
  if (gesamt <= 17) return 3;
  if (gesamt <= 22) return 4;
  if (gesamt <= 27) return 5;
  return 6;
}

// Teilt ganze Minuten nach Gewichten auf. Die Summe stimmt immer genau,
// und jeder bekommt mindestens "min" (soweit die Zeit reicht).
export function verteile(gesamt, gewichte, min = 0) {
  if (!gewichte.length) return [];
  const boden = Math.min(min, Math.floor(gesamt / gewichte.length));
  const teile = new Array(gewichte.length).fill(null);
  let rest = gesamt;
  for (;;) {
    const offen = teile.flatMap((t, i) => (t === null ? [i] : []));
    const summe = offen.reduce((s, i) => s + gewichte[i], 0);
    const ideal = i => (summe ? rest * gewichte[i] / summe : rest / offen.length);
    const zuKlein = offen.filter(i => ideal(i) < boden);
    if (zuKlein.length && zuKlein.length < offen.length) {
      for (const i of zuKlein) { teile[i] = boden; rest -= boden; }
      continue;
    }
    const ideale = offen.map(i => ({ i, wert: ideal(i) }));
    for (const { i, wert } of ideale) teile[i] = Math.floor(wert + 1e-9);
    let uebrig = rest - offen.reduce((s, i) => s + teile[i], 0);
    ideale.sort((a, b) => (b.wert - teile[b.i]) - (a.wert - teile[a.i]) || a.i - b.i);
    for (let n = 0; uebrig > 0; n = (n + 1) % ideale.length, uebrig--) teile[ideale[n].i]++;
    return teile;
  }
}

export function zuletztGeuebt(eintraege) {
  const zuletzt = {};
  for (const e of eintraege) zuletzt[e.kategorie] = Math.max(zuletzt[e.kategorie] ?? 0, e.start);
  return zuletzt;
}

// Zieht zufällig. Die gerade gezogene Übung ist ausgeschlossen, außer es gibt nur sie.
export function ziehe(kandidaten, aktuelleId, zufall = Math.random) {
  const andere = kandidaten.filter(u => u.id !== aktuelleId);
  const aus = andere.length ? andere : kandidaten;
  return aus[Math.floor(zufall() * aus.length)]?.id ?? null;
}

const gewichtVon = (gewichte, id) => gewichte[id] || 1;

// plan = { gesamt, basis, zeilen: [{ kategorie, minuten, uebungId, anzahl }] }
// basis = Minuten je Kategorie nach der letzten Eingabe von Hand, sonst null (dann wählt die App aus).
// minuten 0 = Kategorie ist aus. anzahl = aktive Übungen in der Kategorie.
export function plane({ gesamt, uebungen, gewichte, zuletzt = {}, vorher = null, zufall = Math.random }) {
  gesamt = begrenze(gesamt);
  const zeilen = KATEGORIEN.map(k => {
    const kandidaten = pool(uebungen, k.id);
    const alte = vorher?.zeilen.find(z => z.kategorie === k.id)?.uebungId;
    const uebungId = kandidaten.some(u => u.id === alte) ? alte : ziehe(kandidaten, null, zufall);
    return { kategorie: k.id, minuten: 0, uebungId, anzahl: kandidaten.length };
  });
  // Von Hand eingestellt: gleiche Kategorien im gleichen Verhältnis, nur mehr oder weniger Zeit.
  const basis = vorher?.basis ?? null;
  if (basis) {
    const an = zeilen.filter(z => z.anzahl && basis[z.kategorie]);
    gesamt = Math.max(gesamt, an.length);
    verteile(gesamt, an.map(z => basis[z.kategorie]), 1).forEach((m, i) => { an[i].minuten = m; });
    return { gesamt, basis, zeilen };
  }

  let frei = zeilen.filter(z => z.anzahl && gewichte[z.kategorie] > 0);
  const plaetze = Math.min(anzahlUebungen(gesamt), frei.length);

  const warmup = frei.find(z => z.kategorie === 'warmup');
  if (warmup && plaetze <= 2 && frei.length > plaetze) frei = frei.filter(z => z !== warmup);
  frei.sort((a, b) =>
    (b === warmup) - (a === warmup)
    || (zuletzt[a.kategorie] ?? 0) - (zuletzt[b.kategorie] ?? 0)
    || gewichte[b.kategorie] - gewichte[a.kategorie]);
  const gewaehlt = new Set(frei.slice(0, plaetze));

  const an = zeilen.filter(z => gewaehlt.has(z));
  gesamt = Math.max(gesamt, an.length);
  verteile(gesamt, an.map(z => gewichtVon(gewichte, z.kategorie)), ZIEL_MINUTEN)
    .forEach((m, i) => { an[i].minuten = m; });
  return { gesamt, basis, zeilen };
}

const vonHand = plan => ({ ...plan, basis: Object.fromEntries(plan.zeilen.map(z => [z.kategorie, z.minuten])) });

// Kategorie an- oder ausschalten. Die Gesamtzeit bleibt gleich.
export function schalte(plan, kategorie, gewichte) {
  const zeilen = plan.zeilen.map(z => ({ ...z }));
  const zeile = zeilen.find(z => z.kategorie === kategorie);
  if (!zeile.anzahl) return plan;
  const andere = zeilen.filter(z => z.minuten && z !== zeile);
  let { gesamt } = plan;
  if (zeile.minuten) {
    verteile(zeile.minuten, andere.map(z => gewichtVon(gewichte, z.kategorie))).forEach((m, i) => { andere[i].minuten += m; });
    zeile.minuten = 0;
  } else {
    gesamt = Math.max(gesamt, andere.length + 1);
    const alle = [...andere, zeile];
    zeile.minuten = verteile(gesamt, alle.map(z => gewichtVon(gewichte, z.kategorie)), ZIEL_MINUTEN).at(-1);
    verteile(gesamt - zeile.minuten, andere.map(z => z.minuten), 1).forEach((m, i) => { andere[i].minuten = m; });
  }
  return vonHand({ gesamt, zeilen });
}

// +/− ändert nur diese Kategorie, die Gesamtzeit geht mit.
export function aendereMinuten(plan, kategorie, delta) {
  const zeile = plan.zeilen.find(z => z.kategorie === kategorie);
  if (!zeile.minuten || zeile.minuten + delta < 1 || plan.gesamt + delta > MAX_MINUTEN) return plan;
  return vonHand({
    gesamt: plan.gesamt + delta,
    zeilen: plan.zeilen.map(z => (z === zeile ? { ...z, minuten: z.minuten + delta } : z)),
  });
}

export function reroll(plan, kategorie, uebungen, zufall = Math.random) {
  return {
    ...plan,
    zeilen: plan.zeilen.map(z => (z.kategorie === kategorie
      ? { ...z, uebungId: ziehe(pool(uebungen, kategorie), z.uebungId, zufall) } : z)),
  };
}
