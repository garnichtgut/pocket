import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTKATALOG } from '../js/katalog.js';
import { liesSticking, liesZeile } from '../js/sticking.js';

const kurz = zeile => liesZeile(zeile).map(g => (g.mal > 1 ? `${g.gruppe} ×${g.mal}` : g.gruppe)).join(' · ');

test('Wiederholungen werden zusammengefasst', () => {
  assert.equal(kurz('RLRL RLRL RLRL RLRL RRLL RRLL'), 'RLRL ×4 · RRLL ×2');
  assert.equal(kurz('RLRLRLRLRRLL'), 'RLRL ×2 · RRLL');
  assert.equal(kurz('R L R L R L R L'), 'RLRL ×2');
  assert.equal(kurz('RLRL RRLL RLRL'), 'RLRL · RRLL · RLRL');
});

test('Eingetippte Wiederholungen werden in allen Schreibweisen verstanden', () => {
  for (const x of ['RLRL ×4 · RRLL', 'RLRL×4 RRLL', 'RLRL x4 | RRLL', 'RLRL * 4, RRLL']) assert.equal(kurz(x), 'RLRL ×4 · RRLL', x);
  assert.equal(kurz('RLRL ×2 RLRL'), 'RLRL ×3');
});

test('Selbst getrennte Gruppen bleiben, z. B. Triolen', () => {
  assert.equal(kurz('RLL RLL RLR'), 'RLL ×2 · RLR');
  assert.equal(kurz('RLRRL'), 'RLRR · L');
});

test('Startkatalog: vier Zeilen mit je zwei Takten zu 16 Sechzehnteln', () => {
  const zeilen = liesSticking(STARTKATALOG[0].inhalt.text);
  assert.equal(zeilen.length, 4);
  for (const z of zeilen) assert.equal(z.reduce((s, g) => s + g.gruppe.length * g.mal, 0), 32);
});

test('Leeres, Unsinn und riesige Zahlen stören nicht', () => {
  assert.deepEqual(liesSticking(''), []);
  assert.deepEqual(liesSticking(undefined), []);
  assert.deepEqual(liesSticking('\n  \n×4\n'), []);
  assert.equal(liesZeile('RL ×999999')[0].mal, 64);
});
