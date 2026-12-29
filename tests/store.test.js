import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speicherDb } from '../js/db.js';
import { erstelleStore } from '../js/store.js';

const eintrag = (id, minuten) => ({ id, tag: '2026-12-29', start: 1, minuten, abgeschlossen: false, kategorie: 'technik', uebungId: 'x', name: 'X' });

test('Session und Eintrag überleben einen Neustart', async () => {
  const db = speicherDb();
  await (await erstelleStore(db)).sichereLauf({ id: 'L', index: 0 }, eintrag('L-0', 2));
  const neu = await erstelleStore(db);
  assert.equal(neu.lauf().id, 'L');
  assert.equal(neu.eintraege()[0].minuten, 2);
});

test('Gleicher Schritt wird aktualisiert, nicht doppelt gezählt, Notiz bleibt', async () => {
  const store = await erstelleStore(speicherDb());
  await store.sichereLauf({}, eintrag('L-0', 1));
  await store.speichereNotiz('L-0', ' gut ');
  await store.sichereLauf(null, eintrag('L-0', 5));
  assert.equal(store.eintraege().length, 1);
  assert.deepEqual([store.eintraege()[0].minuten, store.eintraege()[0].notiz], [5, 'gut']);
  assert.equal(store.lauf(), null);
});

test('Löschen einer Übung lässt die geübte Zeit stehen', async () => {
  const store = await erstelleStore(speicherDb());
  await store.sichereLauf(null, { ...eintrag('L-0', 5), uebungId: 'start-frei' });
  await store.loescheUebung('start-frei');
  assert.equal(store.eintraege().length, 1);
});

test('Dauer und Gewichtung bleiben erhalten', async () => {
  const db = speicherDb();
  const a = await erstelleStore(db);
  await a.speichereEinstellungen({ dauer: 45 });
  await a.speichereEinstellungen({ gewichte: { ...a.einstellungen().gewichte, technik: 4 } });
  const b = (await erstelleStore(db)).einstellungen();
  assert.deepEqual([b.dauer, b.gewichte.technik, b.gewichte.warmup], [45, 4, 1]);
});
