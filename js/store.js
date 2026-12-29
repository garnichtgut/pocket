// Zustand der App. Erst wird auf dem Gerät gespeichert, dann im Speicher geändert:
// Was die Oberfläche zeigt, ist also immer schon gesichert.
import { STARTKATALOG, pruefeUebung } from './katalog.js';

export async function erstelleStore(db, { jetzt = Date.now, neueId = () => crypto.randomUUID() } = {}) {
  if (!(await db.lies('kv', 'startkatalog'))) {
    const da = new Set((await db.alle('uebungen')).map(u => u.id));
    await db.schreibe([
      ...STARTKATALOG.filter(u => !da.has(u.id)).map(u => ({ store: 'uebungen', key: u.id, wert: u })),
      { store: 'kv', key: 'startkatalog', wert: true },
    ]);
  }
  const uebungen = new Map((await db.alle('uebungen')).map(u => [u.id, u]));

  async function sichereUebung(uebung) {
    // Zeitstempel steigt immer, auch wenn die Geräteuhr zurückgestellt wurde.
    const vorher = uebungen.get(uebung.id)?.geaendert ?? 0;
    const neu = { ...uebung, geaendert: Math.max(jetzt(), vorher + 1), offen: true };
    await db.schreibe([{ store: 'uebungen', key: neu.id, wert: neu }]);
    uebungen.set(neu.id, neu);
    return neu;
  }

  return {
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
