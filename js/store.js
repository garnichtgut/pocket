// Zustand der App. Erst wird auf dem Gerät gespeichert, dann im Speicher geändert:
// Was die Oberfläche zeigt, ist also immer schon gesichert.
import { KATEGORIEN, STARTKATALOG, pruefeUebung } from './katalog.js';

const STANDARD = { dauer: 30, gewichte: Object.fromEntries(KATEGORIEN.map(k => [k.id, k.gewicht])), geaendert: 0 };

export async function erstelleStore(db, { jetzt = Date.now, neueId = () => crypto.randomUUID() } = {}) {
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
    return neu;
  }

  const stempel = vorher => Math.max(jetzt(), (vorher?.geaendert ?? 0) + 1);

  return {
    eintraege: () => [...eintraege.values()],
    einstellungen: () => einstellungen,
    lauf: () => lauf,

    async speichereEinstellungen(aenderung) {
      const neu = { ...einstellungen, ...aenderung, geaendert: stempel(einstellungen), offen: true };
      einstellungen = neu; // Regler sollen sofort reagieren; bei einem Fehler gilt der Wert bis zum Schließen.
      await db.schreibe([{ store: 'kv', key: 'einstellungen', wert: neu }]);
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
      if (neu) eintraege.set(neu.id, neu);
    },

    async speichereNotiz(id, notiz) {
      const vorher = eintraege.get(id);
      if (!vorher || vorher.notiz === notiz.trim()) return;
      const neu = { ...vorher, notiz: notiz.trim(), geaendert: stempel(vorher), offen: true };
      await db.schreibe([{ store: 'eintraege', key: id, wert: neu }]);
      eintraege.set(id, neu);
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
    async loescheUebung(id) {
      const uebung = uebungen.get(id);
      if (uebung) await sichereUebung({ ...uebung, geloescht: true });
    },
  };
}
