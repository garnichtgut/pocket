import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTKATALOG } from '../js/katalog.js';
import { liesVideoId, liesZeit, loopAus, loopSprung, loopVorgabe, naechstesTempo, pruefeLoop, stelleLoop, zeigeZeit } from '../js/youtube.js';

test('Alle üblichen Link-Formen werden erkannt', () => {
  const id = 'hEbgzvFdSpk';
  for (const x of [`https://www.youtube.com/watch?v=${id}`, `youtube.com/watch?t=5&v=${id}`, `https://youtu.be/${id}?si=abc`, `https://m.youtube.com/shorts/${id}`, `https://www.youtube.com/embed/${id}`, ` https://music.youtube.com/watch?v=${id}&list=x `]) assert.equal(liesVideoId(x), id, x);
  assert.equal(liesVideoId(STARTKATALOG[1].inhalt.url), id);
});

test('Falsche Links werden abgelehnt', () => {
  for (const x of ['', null, 'hallo', 'https://vimeo.com/123', 'https://youtube.com/', 'https://www.youtube.com/watch?v=kurz', 'https://evil.com/watch?v=hEbgzvFdSpk', 'javascript:alert(1)']) assert.equal(liesVideoId(x), null, x);
});

test('Zeiten lesen und zeigen', () => {
  assert.deepEqual(['', '90', '1:30', '1:02:03'].map(liesZeit), [null, 90, 90, 3723]);
  for (const x of ['abc', '1:99', '-5', '1:2:3:4']) assert.ok(Number.isNaN(liesZeit(x)), x);
  assert.equal(zeigeZeit(62.400000000000006), '1:02', 'nie Nachkommastellen');
  assert.equal(zeigeZeit(59.97), '1:00');
  for (const s of [0, 59, 90, 3723]) assert.equal(liesZeit(zeigeZeit(s)), s);
  assert.equal(zeigeZeit(null), '');
});

test('Loop: Grenzen und Sprünge', () => {
  assert.equal(pruefeLoop(null, null), null);
  assert.equal(pruefeLoop(10, null), null);
  assert.match(pruefeLoop(20, 20), /nach dem Start/);
  assert.match(pruefeLoop(NaN, 5), /1:30/);
  const loop = { an: true, von: 180, bis: 225 };
  assert.deepEqual([179.5, 5, 224.9, 225].map(t => loopSprung(t, loop)), [false, true, false, true]);
  assert.equal(loopSprung(5, { ...loop, an: false }), false, 'aus heißt: Video läuft normal');
  assert.equal(loopSprung(500, { an: true, von: 0, bis: null }), false);
});

test('Loop ausschalten behält die Zeiten, alte Übungen behalten ihren Loop', () => {
  assert.deepEqual(loopAus({ start: 180, ende: 225, loop: false }), { an: false, von: 180, bis: 225, gesetzt: true });
  assert.deepEqual(loopAus({ start: 62.400000000000006, ende: 70.2 }), { an: true, von: 62, bis: 70, gesetzt: true });
  assert.deepEqual(loopAus({ url: 'x' }), { an: false, von: 0, bis: null, gesetzt: false });
});

test('Von und Bis anpassen: mindestens 1 s, im Video, Anfang schiebt das Ende mit', () => {
  const l = { von: 180, bis: 225 };
  assert.deepEqual(stelleLoop(l, 'von', 181, 700), { von: 181, bis: 225 });
  assert.deepEqual(stelleLoop(l, 'bis', 100, 700), { von: 180, bis: 181 });
  assert.deepEqual(stelleLoop(l, 'bis', 9999, 700), { von: 180, bis: 700 });
  assert.deepEqual(stelleLoop(l, 'von', 300, 700), { von: 300, bis: 345 });
  assert.deepEqual(stelleLoop(l, 'von', -5, 700), { von: 0, bis: 225 });
  assert.deepEqual(stelleLoop(l, 'von', 300, undefined), { von: 300, bis: 345 });
});

test('Tempo in 5-%-Schritten zwischen 25 und 200', () => {
  assert.equal(naechstesTempo(100, -5), 95);
  assert.equal(naechstesTempo(25, -5), 25);
  assert.equal(naechstesTempo(200, 5), 200);
});

test('Neue Videos übernehmen den Loop vom zuletzt benutzten Video', () => {
  const v = (geaendert, loop, rest) => ({ typ: 'youtube', geaendert, inhalt: { url: 'x', loop }, ...rest });
  assert.equal(loopVorgabe([]), false);
  assert.equal(loopVorgabe([v(1, false), v(3, true), v(2, false)]), true);
  assert.equal(loopVorgabe([v(1, true), v(2, false)]), false);
  assert.equal(loopVorgabe([v(1, true), v(9, undefined), v(5, false, { geloescht: true }), { typ: 'frei', geaendert: 9, inhalt: {} }]), true);
  assert.deepEqual(loopAus({ url: 'x', loop: true, start: null, ende: null }), { an: true, von: 0, bis: null, gesetzt: false }, 'ohne Zeiten: ganzes Video');
});
