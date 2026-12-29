import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTKATALOG } from '../js/katalog.js';
import { MUSTER, anfang, begrenzeBpm, holeAuf, muster, viertel } from '../js/metronom.js';

function spiele(bpm, stufen, viertelAnzahl, start = 0) {
  let stelle = anfang(start);
  const toene = [];
  for (let i = 0; i < viertelAnzahl; i++) { const v = viertel(stelle, bpm, stufen); toene.push(...v.toene); stelle = v.weiter; }
  return toene;
}
const nah = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} statt ${b}`);

test('Ein Takt Vorzähler mit vier Klicks, dann beginnt das Muster', () => {
  const t = spiele(120, [3], 5);
  assert.deepEqual(t.slice(0, 4).map(x => [x.zeit, x.art, x.vorzaehler]), [[0, 'eins', true], [0.5, 'schlag', true], [1, 'schlag', true], [1.5, 'schlag', true]]);
  assert.deepEqual(t.slice(4).map(x => x.art), ['eins', 'teil', 'teil']);
  assert.equal(t[4].vorzaehler, false);
  t.slice(4).forEach((x, i) => nah(x.zeit, 2 + i / 6));
});

test('Pyramide: ein Takt pro Stufe, 1 bis 8 bis 2, dann von vorn', () => {
  const { stufen } = muster('pyramide');
  assert.deepEqual(stufen, [1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2]);
  const t = spiele(60, stufen, 4 + 4 * 15).filter(x => !x.vorzaehler);
  const einsen = t.filter(x => x.art === 'eins');
  assert.deepEqual(einsen.map(x => x.stufe), [...stufen, 1]);
  assert.deepEqual(einsen.map(x => x.naechste), [...stufen.slice(1), 1, 2]);
  assert.equal(t.filter(x => x.zeit >= 32 && x.zeit < 36 - 1e-9).length, 32, 'Takt mit Stufe 8 hat 32 Töne');
});

test('Der Viertelpuls bleibt über 30 min exakt', () => {
  const pulse = spiele(97, muster('pyramide').stufen, 97 * 30).filter(x => x.art !== 'teil');
  assert.ok(Math.abs(pulse.at(-1).zeit - (97 * 30 - 1) * 60 / 97) < 1e-6);
});

test('Neues Tempo gilt ab dem nächsten Viertel', () => {
  const a = viertel(anfang(0), 60, [1]);
  const b = viertel(a.weiter, 120, [1]);
  assert.deepEqual([a.weiter.zeit, b.weiter.zeit], [1, 1.5]);
});

test('Nach Unterbrechung geht es im Raster weiter, nichts wird nachgeholt', () => {
  const s = holeAuf({ takt: 2, schlag: 3, zeit: 10 }, 60, 15.2);
  assert.deepEqual(s, { takt: 4, schlag: 1, zeit: 16 });
  const da = { takt: 0, schlag: 0, zeit: 5 };
  assert.equal(holeAuf(da, 60, 4), da);
});

test('BPM bleiben im Rahmen, Startübungen nutzen bekannte Muster', () => {
  assert.deepEqual([5, 999, 'x', '88'].map(begrenzeBpm), [30, 240, 60, 88]);
  for (const u of STARTKATALOG.filter(x => x.typ === 'metronom')) assert.ok(MUSTER.some(m => m.id === u.inhalt.muster));
  assert.equal(muster('gibtsnicht').id, 'viertel');
});

test('Ohne Einzählen geht es direkt mit Takt 1 los', () => {
  assert.equal(viertel(anfang(0, false), 60, [3]).toene.length, 3);
  assert.equal(viertel(anfang(0, false), 60, [3]).toene[0].vorzaehler, false);
});
