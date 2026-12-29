import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTKATALOG } from '../js/katalog.js';
import { liesVideoId, liesZeit, loopSprung, naechstesTempo, pruefeLoop, zeigeZeit } from '../js/youtube.js';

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
  assert.equal(liesZeit('1:02,4'), 62.4);
  assert.equal(zeigeZeit(62.4), '1:02,4');
  assert.equal(zeigeZeit(59.97), '1:00');
  for (const s of [0, 59, 90, 3723, 61.5, 3600.1]) assert.equal(liesZeit(zeigeZeit(s)), s);
  assert.equal(zeigeZeit(null), '');
});

test('Loop: Grenzen und Sprünge', () => {
  assert.equal(pruefeLoop(null, null), null);
  assert.equal(pruefeLoop(10, null), null);
  assert.match(pruefeLoop(20, 20), /nach dem Start/);
  assert.match(pruefeLoop(NaN, 5), /1:30/);
  assert.equal(loopSprung(500, null, null), false);
  assert.deepEqual([9.5, 5, 19.9, 20].map(t => loopSprung(t, 10, 20)), [false, true, false, true]);
  assert.equal(loopSprung(3, null, 20), false);
  assert.equal(loopSprung(3, 10, null), false, 'ohne Ende darf man frei zurückspulen');
});

test('Tempo in 5-%-Schritten zwischen 25 und 200', () => {
  assert.equal(naechstesTempo(100, -5), 95);
  assert.equal(naechstesTempo(25, -5), 25);
  assert.equal(naechstesTempo(200, 5), 200);
});
