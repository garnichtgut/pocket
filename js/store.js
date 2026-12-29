// Zustand der App. Erst wird auf dem Gerät gespeichert, dann im Speicher geändert:
// Was die Oberfläche zeigt, ist also immer schon gesichert.
import { KATEGORIEN, STARTKATALOG, pruefeUebung } from './katalog.js';

const STANDARD = { dauer: 30, autostart: true, einzaehlen: true, gewichte: Object.fromEntries(KATEGORIEN.map(k => [k.id, k.gewicht])), geaendert: 0 };

export async function erstelleStore(db, { jetzt = Date.now, neueId = () => crypto.randomUUID(), beiAenderung = () => {} } = {}) {
  if (!(await db.lies('kv', 'startkatalog'))) {
    const da = new Set((await db.alle('uebungen')).map(u => u.id));
    await db.schreibe([
      ...STARTKATALOG.filter(u => !da.has(u.id)).map(u => ({ store: 'uebungen', key: u.id, wert: u })),
      { store: 'kv', key: 'startkatalog', wert: true },
    ]);
  }
  const uebungen = new Map((await db.alle('uebungen')).map(u => [u.id, u]));
  const eintraege = new Map((await db.alle('eintraege')).map(e => [e.id, e]));
  const gelesen = await db.lies('kv', 'einstellungen');
  let einstellungen = { ...STANDARD, ...gelesen, gewichte: { ...STANDARD.gewichte, ...gelesen?.gewichte } };
  let lauf = (await db.lies('kv', 'lauf')) ?? null;

  async function sichereUebung(uebung) {
    // Zeitstempel steigt immer, auch wenn die Geräteuhr zurückgestellt wurde.
    const vorher = uebungen.get(uebung.id)?.geaendert ?? 0;
    const neu = { ...uebung, geaendert: Math.max(jetzt(), vorher + 1), offen: true };
    await db.schreibe([{ store: 'uebungen', key: neu.id, wert: neu }]);
    uebungen.set(neu.id, neu);
    beiAenderung();
    return neu;
  }

  const stempel = vorher => Math.max(jetzt(), (vorher?.geaendert ?? 0) + 1);

  let stand = (await db.lies('kv', 'stand')) ?? 0;
  const tabellen = { uebung: ['uebungen', uebungen], eintrag: ['eintraege', eintraege] };
  const lokal = (art, id) => (art === 'einstellungen' ? einstellungen : tabellen[art]?.[1].get(id));
  const ablage = (art, id, wert) => (art === 'einstellungen'
    ? { store: 'kv', key: 'einstellungen', wert } : { store: tabellen[art][0], key: id, wert });
  const merke = (art, id, wert) => { if (art === 'einstellungen') einstellungen = wert; else tabellen[art][1].set(id, wert); };

  let schluessel = (await db.lies('kv', 'schluessel')) ?? null;

  return {
    schluessel: () => schluessel,
    async setzeSchluessel(neu) {
      await db.schreibe([{ store: 'kv', key: 'schluessel', wert: neu }]);
      schluessel = neu;
    },
    leere: () => db.leere(),
    stand: () => stand,
    // Alles, was der Server noch nicht bestätigt hat.
    offene() {
      const paket = (art, id, { offen, ...inhalt }) => ({ art, id, inhalt, geaendert: inhalt.geaendert });
      return [
        ...[...uebungen.values()].filter(x => x.offen).map(x => paket('uebung', x.id, x)),
        ...[...eintraege.values()].filter(x => x.offen).map(x => paket('eintrag', x.id, x)),
        ...(einstellungen.offen ? [paket('einstellungen', 'einstellungen', einstellungen)] : []),
      ];
    },
    // Übernimmt die Serverantwort. Was währenddessen lokal geändert wurde, bleibt offen und gewinnt.
    async uebernimm(gesendet, { zeilen, stand: neuerStand }) {
      const neu = new Map();
      for (const { art, id, geaendert } of gesendet) {
        const da = lokal(art, id);
        if (da?.geaendert === geaendert) neu.set(`${art}/${id}`, { art, id, wert: { ...da, offen: false } });
      }
      let anderes = false;
      for (const { art, id, inhalt, geaendert } of zeilen) {
        if (art !== 'einstellungen' && !tabellen[art]) continue; // von einer neueren App-Version
        if (geaendert <= (lokal(art, id)?.geaendert ?? -1)) continue;
        neu.set(`${art}/${id}`, { art, id, wert: { ...inhalt, geaendert, offen: false } });
        anderes = true;
      }
      const werte = [...neu.values()];
      const vorher = werte.map(w => lokal(w.art, w.id)?.geaendert);
      await db.schreibe([...werte.map(w => ablage(w.art, w.id, w.wert)), { store: 'kv', key: 'stand', wert: neuerStand }]);
      werte.forEach((w, i) => { if (lokal(w.art, w.id)?.geaendert === vorher[i]) merke(w.art, w.id, w.wert); });
      stand = neuerStand;
      return anderes;
    },

    eintraege: () => [...eintraege.values()],
    // Mit Standardwerten, falls ein Gerät mit älterer App-Version neue Einstellungen noch nicht kennt.
    einstellungen: () => ({ ...STANDARD, ...einstellungen }),
    lauf: () => lauf,

    async speichereEinstellungen(aenderung) {
      const neu = { ...einstellungen, ...aenderung, geaendert: stempel(einstellungen), offen: true };
      einstellungen = neu; // Regler sollen sofort reagieren; bei einem Fehler gilt der Wert bis zum Schließen.
      await db.schreibe([{ store: 'kv', key: 'einstellungen', wert: neu }]);
      beiAenderung();
    },

    // Stand der Session und Übeeintrag werden zusammen gesichert, damit nie nur eines davon da ist.
    async sichereLauf(neuerLauf, eintrag = null) {
      const aufgaben = [{ store: 'kv', key: 'lauf', wert: neuerLauf ?? undefined }];
      let neu = null;
      if (eintrag) {
        const vorher = eintraege.get(eintrag.id);
        neu = { notiz: '', ...vorher, ...eintrag, geaendert: stempel(vorher), offen: true };
        aufgaben.push({ store: 'eintraege', key: neu.id, wert: neu });
      }
      await db.schreibe(aufgaben);
      lauf = neuerLauf;
      if (neu) { eintraege.set(neu.id, neu); beiAenderung(); }
    },

    async speichereNotiz(id, notiz) {
      const vorher = eintraege.get(id);
      if (!vorher || vorher.notiz === notiz.trim()) return;
      const neu = { ...vorher, notiz: notiz.trim(), geaendert: stempel(vorher), offen: true };
      await db.schreibe([{ store: 'eintraege', key: id, wert: neu }]);
      eintraege.set(id, neu);
      beiAenderung();
    },

    uebungen: () => [...uebungen.values()],
    uebung: id => { const u = uebungen.get(id); return u && !u.geloescht ? u : null; },
    async speichereUebung(eingabe) {
      const uebung = { inhalt: {}, status: 'aktiv', geloescht: false, ...eingabe, name: (eingabe.name ?? '').trim() };
      uebung.id ??= neueId();
      const fehler = pruefeUebung(uebung);
      if (fehler) throw new Error(fehler);
      return sichereUebung(uebung);
    },
    // Beim Üben Eingestelltes (Tempo, BPM) für das nächste Mal merken.
    async merkeInhalt(id, teil) {
      const uebung = uebungen.get(id);
      if (!uebung || uebung.geloescht || Object.entries(teil).every(([k, v]) => uebung.inhalt[k] === v)) return;
      await sichereUebung({ ...uebung, inhalt: { ...uebung.inhalt, ...teil } });
    },
    async loescheUebung(id) {
      const uebung = uebungen.get(id);
      if (uebung) await sichereUebung({ ...uebung, geloescht: true });
    },
  };
}
