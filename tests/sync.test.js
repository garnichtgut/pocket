import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speicherDb } from '../js/db.js';
import { alsLink, liesSchluessel, neuerSchluessel, zugang } from '../js/schluessel.js';
import { erstelleStore } from '../js/store.js';
import { erstelleSync } from '../js/sync.js';

// Nachbau der Datenbankfunktion "abgleich" aus supabase/schema.sql
function server() {
  const daten = new Map();
  let zaehler = 0;
  const s = { daten, aufrufe: 0, async sende(aenderungen, seit) {
    s.aufrufe++;
    for (const a of structuredClone(aenderungen)) {
      const key = `${a.art}/${a.id}`;
      if (!(daten.get(key)?.geaendert >= a.geaendert)) daten.set(key, { ...a, stand: ++zaehler });
    }
    const zeilen = [...daten.values()].filter(z => z.stand > seit);
    return structuredClone({ zeilen, stand: Math.max(seit, ...zeilen.map(z => z.stand)) });
  } };
  return s;
}
let zeit = 1000;
async function geraet(srv, db = speicherDb(), sende = srv.sende) {
  const store = await erstelleStore(db, { jetzt: () => ++zeit });
  return { db, store, sync: erstelleSync(store, sende) };
}
const eintrag = (id, minuten = 5) => ({ id, tag: 't', start: 1, minuten, abgeschlossen: true, kategorie: 'technik', uebungId: 'x', name: 'X' });
const uebung = name => ({ name, kategorie: 'technik', typ: 'frei' });

test('Zwei Geräte haben nach dem Abgleich denselben Stand', async () => {
  const srv = server(), a = await geraet(srv), b = await geraet(srv);
  const u = await a.store.speichereUebung(uebung('Paradiddle'));
  await a.store.sichereLauf(null, eintrag('A-0'));
  await b.store.sichereLauf(null, eintrag('B-0'));
  await b.store.speichereEinstellungen({ dauer: 45 });
  await a.sync(); await b.sync(); await a.sync();
  for (const g of [a, b]) {
    assert.equal(g.store.uebung(u.id).name, 'Paradiddle');
    assert.deepEqual(g.store.eintraege().map(e => e.id).sort(), ['A-0', 'B-0']);
    assert.equal(g.store.einstellungen().dauer, 45);
    assert.equal(g.store.offene().length, 0);
  }
});

test('Startkatalog wird nicht hochgeladen und überschreibt keine Änderungen', async () => {
  const srv = server(), a = await geraet(srv);
  await a.sync();
  assert.equal(srv.daten.size, 0);
  await a.store.loescheUebung('start-frei');
  await a.sync();
  const neu = await geraet(srv);
  await neu.sync();
  assert.equal(neu.store.uebung('start-frei'), null);
});

test('Gleiche Übung auf zwei Geräten: Die letzte Änderung gilt überall', async () => {
  const srv = server(), a = await geraet(srv), b = await geraet(srv);
  const u = await a.store.speichereUebung(uebung('alt'));
  await a.sync(); await b.sync();
  await a.store.speichereUebung({ ...u, name: 'zuerst' });
  await b.store.speichereUebung({ ...u, name: 'zuletzt' });
  await b.sync(); await a.sync(); await b.sync();
  assert.equal(a.store.uebung(u.id).name, 'zuletzt');
  assert.equal(b.store.uebung(u.id).name, 'zuletzt');
});

test('Offline geht nichts verloren, auch nicht über einen Neustart', async () => {
  const srv = server(), db = speicherDb();
  const a = await geraet(srv, db, async () => { throw new Error('offline'); });
  await a.store.sichereLauf(null, eintrag('A-0'));
  assert.equal(await a.sync(), false);
  const wieder = await geraet(srv, db);
  assert.equal(await wieder.sync(), true);
  assert.ok(srv.daten.has('eintrag/A-0'));
});

test('Antwort geht verloren: Wiederholen verdoppelt nichts', async () => {
  const srv = server();
  let kaputt = true;
  const a = await geraet(srv, undefined, async (...x) => { const r = await srv.sende(...x); if (kaputt) throw new Error('Abbruch'); return r; });
  await a.store.sichereLauf(null, eintrag('A-0'));
  await a.sync();
  assert.equal(a.store.offene().length, 1);
  kaputt = false;
  await a.sync();
  assert.equal(srv.daten.size, 1);
  assert.equal(a.store.offene().length, 0);
});

test('Änderung während des Abgleichs bleibt erhalten und folgt danach', async () => {
  const srv = server();
  let einmal = true;
  const a = await geraet(srv, undefined, async (...x) => {
    if (einmal) { einmal = false; await a.store.sichereLauf(null, eintrag('A-0', 9)); a.sync(); }
    return srv.sende(...x);
  });
  await a.store.sichereLauf(null, eintrag('A-0', 5));
  await a.sync();
  assert.equal(srv.daten.get('eintrag/A-0').inhalt.minuten, 9);
  assert.equal(a.store.offene().length, 0);
});

test('Scheitert das Speichern auf dem Gerät, wird die Antwort erneut geholt', async () => {
  const srv = server(), a = await geraet(srv), b = await geraet(srv);
  await a.store.sichereLauf(null, eintrag('A-0'));
  await a.sync();
  const echt = b.db.schreibe;
  b.db.schreibe = async () => { throw new Error('voll'); };
  assert.equal(await b.sync(), false);
  assert.equal(b.store.eintraege().length, 0);
  b.db.schreibe = echt;
  await b.sync();
  assert.equal(b.store.eintraege().length, 1);
});

test('Viele Einträge gehen in Paketen, unbekannte Arten stören nicht', async () => {
  const srv = server(), a = await geraet(srv);
  for (let i = 0; i < 450; i++) await a.store.sichereLauf(null, eintrag(`A-${i}`));
  await a.sync();
  assert.equal(srv.daten.size, 450);
  assert.equal(srv.aufrufe, 3);
  srv.daten.set('neu/1', { art: 'neu', id: '1', inhalt: {}, geaendert: 1, stand: 9999 });
  const b = await geraet(srv);
  assert.equal(await b.sync(), true);
  assert.equal(b.store.eintraege().length, 450);
});

test('Schlüssel: einzigartig, aus Link und schlampiger Eingabe lesbar, Unsinn wird erkannt', async () => {
  const s = neuerSchluessel();
  assert.match(s, /^([0-9A-Z]{4}-){6}[0-9A-Z]{4}$/);
  assert.notEqual(s, neuerSchluessel());
  assert.equal(liesSchluessel(alsLink(s, 'https://x.de/pocket/#ueben')), s);
  assert.equal(liesSchluessel(` ${s.toLowerCase().replaceAll('-', ' ')} `), s);
  for (const x of ['', null, 'hallo', `${s}A`, s.slice(1)]) assert.equal(liesSchluessel(x), null);
});

test('Zugangsdaten sind stabil, je Schlüssel anders und verraten ihn nicht', async () => {
  const s = neuerSchluessel(), z = await zugang(s);
  assert.deepEqual(z, await zugang(s));
  assert.notEqual(z.email, (await zugang(neuerSchluessel())).email);
  assert.ok(z.password.length <= 72 && !z.password.includes(z.email.split('@')[0]));
});
