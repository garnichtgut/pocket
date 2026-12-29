// Dauerhafter Speicher auf dem Gerät (IndexedDB).
const STORES = ['uebungen', 'eintraege', 'kv', 'dateien'];

const fertig = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function oeffneDb(name = 'pocket') {
  const request = indexedDB.open(name, 1);
  request.onupgradeneeded = () => { for (const s of STORES) request.result.createObjectStore(s); };
  const db = await fertig(request);
  db.onversionchange = () => db.close();

  return {
    alle: store => fertig(db.transaction(store).objectStore(store).getAll()),
    lies: (store, key) => fertig(db.transaction(store).objectStore(store).get(key)),
    leere: () => new Promise((resolve, reject) => {
      const tx = db.transaction(STORES, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error);
      for (const s of STORES) tx.objectStore(s).clear();
    }),
    // Schreibt alles oder nichts. Fertig erst, wenn der Browser die Daten übernommen hat.
    schreibe: aufgaben => new Promise((resolve, reject) => {
      const tx = db.transaction([...new Set(aufgaben.map(a => a.store))], 'readwrite', { durability: 'strict' });
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error);
      for (const { store, key, wert } of aufgaben) {
        if (wert === undefined) tx.objectStore(store).delete(key);
        else tx.objectStore(store).put(wert, key);
      }
    }),
  };
}

// Gleiche Schnittstelle im Arbeitsspeicher, für Tests.
export function speicherDb() {
  const daten = Object.fromEntries(STORES.map(s => [s, new Map()]));
  return {
    alle: async store => structuredClone([...daten[store].values()]),
    lies: async (store, key) => structuredClone(daten[store].get(key)),
    leere: async () => { for (const s of STORES) daten[s].clear(); },
    schreibe: async aufgaben => {
      for (const { store, key, wert } of aufgaben) {
        if (wert === undefined) daten[store].delete(key);
        else daten[store].set(key, structuredClone(wert));
      }
    },
  };
}
