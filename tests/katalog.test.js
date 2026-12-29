import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KATEGORIEN, STARTKATALOG, STATUS, gruppiert, pool, pruefeUebung, zaehleStatus } from '../js/katalog.js';
import { speicherDb } from '../js/db.js';
import { erstelleStore } from '../js/store.js';

const u = (id, status = 'aktiv', kategorie = 'technik') => ({ id, name: id, kategorie, typ: 'frei', status, inhalt: {} });

test('Es gibt sechs Kategorien und der Startkatalog ist gültig', () => {
  assert.equal(KATEGORIEN.length, 6);
  for (const x of STARTKATALOG) assert.equal(pruefeUebung(x), null, x.name);
  assert.equal(new Set(STARTKATALOG.map(x => x.id)).size, STARTKATALOG.length);
});

test('Nur aktive, nicht gelöschte Übungen der Kategorie sind im Pool', () => {
  const alle = [...STATUS.map(s => u(s.id, s.id)), { ...u('weg'), geloescht: true }, u('andere', 'aktiv', 'timing')];
  assert.deepEqual(pool(alle, 'technik').map(x => x.id), ['aktiv']);
});

test('Liste: nach Kategorie sortiert, ohne leere Gruppen und ohne Gelöschte', () => {
  const alle = [u('b'), u('Ä'), u('w', 'aktiv', 'warmup'), { ...u('weg'), geloescht: true }];
  assert.deepEqual(gruppiert(alle, 'aktiv').map(g => [g.kategorie.id, g.uebungen.map(x => x.id)]),
    [['warmup', ['w']], ['technik', ['Ä', 'b']]]);
  assert.deepEqual(zaehleStatus(alle), { aktiv: 3, geparkt: 0, sitzt: 0, verworfen: 0 });
});

test('Übungen überleben einen Neustart', async () => {
  const db = speicherDb();
  const a = await erstelleStore(db);
  const neu = await a.speichereUebung({ name: '  Paradiddle ', kategorie: 'technik', typ: 'frei' });
  const b = await erstelleStore(db);
  assert.equal(b.uebung(neu.id).name, 'Paradiddle');
  assert.equal(b.uebungen().length, STARTKATALOG.length + 1);
});

test('Gelöschte Startübung kommt nach Neustart nicht zurück', async () => {
  const db = speicherDb();
  await (await erstelleStore(db)).loescheUebung('start-frei');
  const neu = await erstelleStore(db);
  assert.equal(neu.uebung('start-frei'), null);
  assert.equal(pool(neu.uebungen(), 'musik').length, 0);
});

test('Ungültige Eingaben werden abgelehnt und nicht gespeichert', async () => {
  const store = await erstelleStore(speicherDb());
  await assert.rejects(store.speichereUebung({ name: '  ', kategorie: 'technik', typ: 'frei' }), /Namen/);
  await assert.rejects(store.speichereUebung({ name: 'x', kategorie: 'quatsch', typ: 'frei' }), /Kategorie/);
  assert.equal(store.uebungen().length, STARTKATALOG.length);
});

test('Schlägt das Speichern fehl, zeigt die App nichts Ungesichertes', async () => {
  const db = speicherDb();
  const store = await erstelleStore(db);
  db.schreibe = async () => { throw new Error('voll'); };
  await assert.rejects(store.loescheUebung('start-frei'), /voll/);
  assert.ok(store.uebung('start-frei'));
});

test('Änderungszeit steigt auch bei zurückgestellter Uhr', async () => {
  let zeit = 1000;
  const store = await erstelleStore(speicherDb(), { jetzt: () => zeit });
  const a = await store.speichereUebung({ name: 'x', kategorie: 'technik', typ: 'frei' });
  zeit = 5;
  const b = await store.speichereUebung({ ...a, status: 'sitzt' });
  assert.ok(b.geaendert > a.geaendert);
});
