import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KATEGORIEN } from '../js/katalog.js';
import { RASTEN, aendereMinuten, anzahlUebungen, naechsteRaste, plane, reroll, schalte, verteile, ziehe, zuletztGeuebt } from '../js/session.js';

const gewichte = Object.fromEntries(KATEGORIEN.map(k => [k.id, k.gewicht]));
const uebungen = KATEGORIEN.flatMap(k => [1, 2, 3].map(n => ({ id: `${k.id}${n}`, name: 'x', kategorie: k.id, typ: 'frei', status: 'aktiv' })));
const plan = (gesamt, rest = {}) => plane({ gesamt, uebungen, gewichte, zufall: () => 0, ...rest });
const summe = p => p.zeilen.reduce((s, z) => s + z.minuten, 0);
const an = p => p.zeilen.filter(z => z.minuten).map(z => z.kategorie);
const minuten = (p, k) => p.zeilen.find(z => z.kategorie === k).minuten;

test('Von 1 bis 180 min: Summe stimmt, Anzahl stimmt, keine Übung unter 3 min', () => {
  for (let m = 1; m <= 180; m++) {
    const p = plan(m);
    assert.equal(summe(p), m, `${m} min`);
    assert.equal(an(p).length, anzahlUebungen(m), `${m} min`);
    if (m >= 3) assert.ok(p.zeilen.every(z => !z.minuten || z.minuten >= 3), `${m} min`);
  }
});

test('Anzahl folgt der Tabelle in der Spezifikation', () => {
  const tabelle = [[1, 1], [5, 1], [6, 2], [8, 2], [9, 3], [17, 3], [18, 4], [22, 4], [23, 5], [27, 5], [28, 6], [120, 6]];
  for (const [m, n] of tabelle) assert.equal(anzahlUebungen(m), n, `${m} min`);
});

test('Warmup fehlt bei 1 oder 2 Übungen und ist ab 3 dabei', () => {
  for (const m of [1, 5, 6, 8]) assert.ok(!an(plan(m)).includes('warmup'), `${m} min`);
  for (const m of [9, 15, 30]) assert.ok(an(plan(m)).includes('warmup'), `${m} min`);
  const nurWarmup = uebungen.filter(u => u.kategorie === 'warmup');
  assert.deepEqual(an(plan(5, { uebungen: nurWarmup })), ['warmup']);
});

test('Am längsten nicht geübte Kategorien kommen zuerst', () => {
  const zuletzt = zuletztGeuebt([
    { kategorie: 'technik', start: 50 }, { kategorie: 'technik', start: 10 }, { kategorie: 'musik', start: 40 },
    { kategorie: 'timing', start: 30 }, { kategorie: 'repertoire', start: 20 }, { kategorie: 'unabhaengigkeit', start: 5 },
  ]);
  assert.deepEqual(an(plan(15, { zuletzt })), ['warmup', 'unabhaengigkeit', 'repertoire']);
});

test('Kategorien ohne aktive Übung oder mit Gewicht 0 bekommen keine Zeit', () => {
  const p = plan(30, { uebungen: uebungen.filter(u => u.kategorie !== 'repertoire') });
  assert.equal(minuten(p, 'repertoire'), 0);
  assert.equal(summe(p), 30);
  assert.equal(minuten(plan(30, { gewichte: { ...gewichte, timing: 0 } }), 'timing'), 0);
  assert.equal(summe(plan(30, { uebungen: [] })), 0);
});

test('Mehr Gewicht heißt nie weniger Zeit', () => {
  const p = plan(60);
  assert.ok(minuten(p, 'technik') > minuten(p, 'timing'));
});

test('verteile: Summe stimmt für viele Gewichte, Minimum wird eingehalten', () => {
  for (let g = 0; g <= 60; g++) {
    for (const w of [[1], [1, 1, 1], [5, 1, 1, 1], [0, 0], [2, 1, 1, 1, 1, 2]]) {
      const t = verteile(g, w, 3);
      assert.equal(t.reduce((a, b) => a + b, 0), g);
      assert.ok(t.every(x => x >= Math.min(3, Math.floor(g / w.length))));
    }
  }
});

test('Ausschalten und Einschalten lässt die Gesamtzeit gleich', () => {
  let p = plan(30);
  for (const k of ['technik', 'warmup', 'technik', 'musik', 'warmup']) {
    p = schalte(p, k, gewichte);
    assert.equal(summe(p), 30);
    assert.equal(p.gesamt, 30);
  }
  assert.deepEqual(an(p), ['warmup', 'technik', 'timing', 'unabhaengigkeit', 'repertoire']);
});

test('Alles ausschalten und eine wieder an gibt ihr die ganze Zeit', () => {
  let p = plan(20);
  for (const k of an(p)) p = schalte(p, k, gewichte);
  assert.equal(summe(p), 0);
  assert.equal(minuten(schalte(p, 'timing', gewichte), 'timing'), 20);
});

test('Abgeschaltetes bleibt aus und die gezogene Übung bleibt, wenn sich die Zeit ändert', () => {
  let p = reroll(schalte(plan(30), 'technik', gewichte), 'timing', uebungen, () => 0.99);
  const gezogen = p.zeilen.find(z => z.kategorie === 'timing').uebungId;
  p = plan(45, { vorher: p });
  assert.equal(minuten(p, 'technik'), 0);
  assert.equal(an(p).length, 5);
  assert.equal(p.zeilen.find(z => z.kategorie === 'timing').uebungId, gezogen);
});

test('Nur Technik an: Mehr Zeit geht komplett an Technik', () => {
  let p = plan(10);
  for (const k of an(p).filter(k => k !== 'technik')) p = schalte(p, k, gewichte);
  if (!an(p).includes('technik')) p = schalte(p, 'technik', gewichte);
  for (const m of [15, 60, 3, 120]) {
    p = plan(m, { vorher: p });
    assert.deepEqual(an(p), ['technik'], `${m} min`);
    assert.equal(minuten(p, 'technik'), m);
  }
});

test('Nach Eingabe von Hand bleiben Auswahl und Verhältnis bei jeder Zeit gleich', () => {
  const start = aendereMinuten(schalte(plan(30), 'warmup', gewichte), 'timing', 3);
  const auswahl = an(start);
  let p = start;
  for (let m = 120; m >= 1; m--) {
    p = plan(m, { vorher: p });
    assert.deepEqual(an(p), auswahl, `${m} min`);
    assert.equal(summe(p), Math.max(m, auswahl.length));
  }
  p = plan(start.gesamt, { vorher: p });
  assert.deepEqual(p.zeilen.map(z => z.minuten), start.zeilen.map(z => z.minuten), 'hin und zurück ergibt dasselbe');
});

test('Alles aus bleibt aus, ohne Eingabe wählt die App weiter selbst', () => {
  let p = plan(20);
  for (const k of an(p)) p = schalte(p, k, gewichte);
  p = plan(40, { vorher: p });
  assert.equal(summe(p), 0);
  assert.equal(minuten(schalte(p, 'timing', gewichte), 'timing'), 40);
  assert.equal(an(plan(30, { vorher: plan(9) })).length, 6);
});

test('+/− ändert nur diese Kategorie und die Gesamtzeit, nie unter 1 oder über 180', () => {
  const p = plan(30);
  const q = aendereMinuten(p, 'technik', 1);
  assert.equal(q.gesamt, 31);
  assert.equal(summe(q), 31);
  assert.equal(minuten(q, 'timing'), minuten(p, 'timing'));
  assert.equal(plan(1).zeilen.filter(z => z.minuten).length, 1);
  const eine = plan(1);
  assert.equal(aendereMinuten(eine, an(eine)[0], -1), eine);
  assert.equal(aendereMinuten(plan(180), "technik", 1).gesamt, 180);
});

test('Reroll zieht nie die gleiche Übung, außer es gibt nur eine', () => {
  const drei = uebungen.slice(0, 3);
  for (let i = 0; i < 50; i++) assert.notEqual(ziehe(drei, drei[1].id), drei[1].id);
  assert.equal(ziehe(drei.slice(0, 1), drei[0].id), drei[0].id);
  assert.equal(ziehe([], null), null);
  assert.equal(new Set([0, 0.4, 0.99].map(z => ziehe(drei, null, () => z))).size, 3);
});

test('Regler: 5 min bis 3 h, hinten gröber, Zwischenwerte zeigen die nächste Raste', () => {
  assert.deepEqual([RASTEN[0], RASTEN.at(-1)], [5, 180]);
  assert.ok(RASTEN.every((r, i) => !i || r > RASTEN[i - 1]));
  RASTEN.forEach((r, i) => assert.equal(naechsteRaste(r), i));
  assert.equal(RASTEN[naechsteRaste(1)], 5);
  assert.equal(RASTEN[naechsteRaste(33)], 35);
  assert.equal(RASTEN[naechsteRaste(170)], 180);
});
