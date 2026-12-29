import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BYTES, dateiplan, erkenneTyp, pruefeDatei, zielbreite } from '../js/datei.js';
import { erstelleAblage } from '../js/ablage.js';
import { speicherDb } from '../js/db.js';
import { erstelleStore } from '../js/store.js';

const PDF = new TextEncoder().encode('%PDF-1.7 Test');
const TAG = 86_400_000;
const server = () => { const da = new Map(); return { da,
  hoch: async (id, bytes, typ) => { da.set(id, { bytes, typ }); }, weg: async id => { da.delete(id); },
  runter: async id => { if (!da.has(id)) throw new Error('fehlt'); return da.get(id).bytes; } }; };
async function geraet(fern, db = speicherDb(), jetzt) {
  const store = await erstelleStore(db);
  return { db, store, ablage: await erstelleAblage(db, store, fern, jetzt ? { jetzt } : {}) };
}
const uebung = dateiId => ({ name: 'Noten', kategorie: 'repertoire', typ: 'datei', inhalt: { dateiId, name: 'a.pdf' } });

test('Typ wird am Inhalt erkannt, anderes abgelehnt', () => {
  assert.equal(erkenneTyp(PDF), 'application/pdf');
  assert.equal(erkenneTyp(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(erkenneTyp(new TextEncoder().encode('RIFF1234WEBP')), 'image/webp');
  assert.equal(pruefeDatei(PDF), null);
  assert.match(pruefeDatei(new TextEncoder().encode('<html>')), /Nur Bilder/);
  assert.match(pruefeDatei(new Uint8Array()), /leer/);
  const gross = new Uint8Array(MAX_BYTES + 1); gross.set(PDF);
  assert.match(pruefeDatei(gross), /zu groß/);
  assert.equal(pruefeDatei(gross.subarray(0, MAX_BYTES)), null);
});

test('Datei wandert vom einen Gerät zum anderen und geht dort offline', async () => {
  const fern = server(), a = await geraet(fern), b = await geraet(fern);
  const id = await a.ablage.nimmAuf(PDF.buffer);
  const u = await a.store.speichereUebung(uebung(id));
  assert.equal(a.ablage.offen(), 1);
  await a.ablage.abgleich();
  assert.equal(a.ablage.offen(), 0);
  await b.store.uebernimm([], { stand: 1, zeilen: [{ art: 'uebung', id: u.id, inhalt: u, geaendert: u.geaendert }] });
  await b.ablage.abgleich();
  fern.da.clear();
  assert.deepEqual(new Uint8Array((await b.ablage.hole(id)).bytes), PDF);
});

test('Abgebrochener Upload wird nach Neustart nachgeholt', async () => {
  const fern = server(), db = speicherDb(), a = await geraet({ ...fern, hoch: async () => { throw new Error('Abbruch'); } }, db);
  const id = await a.ablage.nimmAuf(PDF.buffer);
  await a.store.speichereUebung(uebung(id));
  await assert.rejects(a.ablage.abgleich(), /Abbruch/);
  const neu = await geraet(fern, db);
  assert.equal(neu.ablage.offen(), 1);
  await neu.ablage.abgleich();
  assert.ok(fern.da.has(id));
});

test('Eine kaputte Datei hält die anderen nicht auf', async () => {
  const fern = server(), a = await geraet(fern);
  await a.store.speichereUebung(uebung('fehlt-auf-server'));
  const id = await a.ablage.nimmAuf(PDF.buffer);
  await a.store.speichereUebung(uebung(id));
  await assert.rejects(a.ablage.abgleich());
  assert.ok(fern.da.has(id));
});

test('Aufgeräumt wird nur Unbenutztes und erst nach einem Tag', async () => {
  let zeit = 1000;
  const fern = server(), a = await geraet(fern, undefined, () => zeit);
  const id = await a.ablage.nimmAuf(PDF.buffer);
  const u = await a.store.speichereUebung(uebung(id));
  await a.ablage.abgleich();
  await a.store.loescheUebung(u.id);
  await a.ablage.abgleich();
  assert.ok(fern.da.has(id), 'noch da');
  zeit += TAG + 1;
  await a.ablage.abgleich();
  assert.equal(fern.da.size, 0);
  assert.deepEqual(dateiplan([uebung('x')], [{ id: 'x', oben: true, seit: 0 }], TAG * 99).weg, []);
});

test('Kein Platz auf dem Gerät: verständliche Meldung, nichts Halbes', async () => {
  const a = await geraet(server());
  a.db.schreibe = async () => { throw new Error('QuotaExceeded'); };
  await assert.rejects(a.ablage.nimmAuf(PDF.buffer), /zu wenig Platz/);
});

test('PDF wird mindestens in voller Displayauflösung gezeichnet', () => {
  for (const [breite, dichte] of [[328, 3], [360, 2.625], [700, 1], [740, 3]]) assert.ok(zielbreite(breite, dichte) >= breite * dichte, `${breite}@${dichte}`);
  assert.ok(zielbreite(3000, 3) <= 2600);
});
