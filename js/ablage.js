// Dateien: zuerst auf dem Gerät gesichert, dann hochgeladen. "fern" ist der Kontakt zum Server.
import { dateiplan, erkenneTyp, pruefeDatei } from './datei.js';

export async function erstelleAblage(db, store, fern, { jetzt = Date.now, neueId = () => crypto.randomUUID() } = {}) {
  // Im Arbeitsspeicher nur Kenndaten, nicht die Inhalte.
  const lokal = new Map((await db.alle('dateien')).map(({ bytes, ...rest }) => [rest.id, rest]));
  let laeuft = null;
  const laedt = new Map();

  async function sichere(datei) {
    await db.schreibe([{ store: 'dateien', key: datei.id, wert: datei }]);
    const { bytes, ...rest } = datei;
    lokal.set(rest.id, rest);
  }
  async function hole(id) {
    const da = await db.lies('dateien', id);
    if (da) return da;
    if (!laedt.has(id)) {
      laedt.set(id, (async () => {
        const bytes = await fern.runter(id);
        const datei = { id, typ: erkenneTyp(new Uint8Array(bytes)), bytes, oben: true, seit: jetzt() };
        await sichere(datei).catch(console.warn); // zu wenig Platz: trotzdem anzeigen
        return datei;
      })().finally(() => laedt.delete(id)));
    }
    return laedt.get(id);
  }
  const plan = () => dateiplan(store.uebungen(), [...lokal.values()], jetzt());

  async function runde() {
    const { hoch, runter, weg } = plan();
    let fehler = null;
    const versuche = async aktion => { try { await aktion(); } catch (e) { fehler ??= e; } };
    for (const id of hoch) await versuche(async () => {
      const datei = await db.lies('dateien', id);
      await fern.hoch(id, datei.bytes, datei.typ);
      await sichere({ ...datei, oben: true });
    });
    for (const id of runter) await versuche(() => hole(id));
    for (const id of weg) await versuche(async () => {
      if (lokal.get(id).oben) await fern.weg(id);
      await db.schreibe([{ store: 'dateien', key: id, wert: undefined }]);
      lokal.delete(id);
    });
    if (fehler) throw fehler;
  }

  return {
    async nimmAuf(bytes) {
      const fehler = pruefeDatei(new Uint8Array(bytes));
      if (fehler) throw new Error(fehler);
      const id = neueId();
      try { await sichere({ id, typ: erkenneTyp(new Uint8Array(bytes)), bytes, oben: false, seit: jetzt() }); }
      catch { throw new Error('Auf diesem Gerät ist zu wenig Platz für die Datei.'); }
      return id;
    },
    hole,
    offen: () => plan().hoch.length,
    abgleich() { return laeuft ??= runde().finally(() => { laeuft = null; }); },
  };
}
