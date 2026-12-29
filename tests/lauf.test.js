import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINUTE, abgelaufen, anzeige, eintragVon, naechster, setzePause, starteEinzeln, starteLauf, tagVon, ticke, wiederaufnahme } from '../js/lauf.js';
import { monatsraster, tagesdetails, tagesstatus, verschiebeMonat } from '../js/kalender.js';

const T0 = new Date(2026, 11, 29, 18, 0).getTime();
const uebungen = [{ id: 'a', name: 'A', typ: 'metronom', inhalt: { bpm: 80 } }, { id: 'b', name: 'B', typ: 'frei', inhalt: {} }];
const plan = { zeilen: [
  { kategorie: 'timing', minuten: 5, uebungId: 'a' }, { kategorie: 'technik', minuten: 0, uebungId: 'b' }, { kategorie: 'musik', minuten: 3, uebungId: 'b' }] };
const neu = (start = T0) => starteLauf(plan, uebungen, start, 'L');
// Sichtbar üben, im Sekundentakt
const uebe = (lauf, ms) => { for (const ende = lauf.zuletzt + ms; lauf.zuletzt < ende;) lauf = ticke(lauf, Math.min(ende, lauf.zuletzt + 1000), true); return lauf; };

test('Ausgeschaltete Kategorien sind nicht in der Session', () => {
  assert.deepEqual(neu().schritte.map(s => s.kategorie), ['timing', 'musik']);
});

test('Countdown läuft ab und zählt danach weiter hoch', () => {
  let l = neu();
  assert.equal(anzeige(l), '5:00');
  l = uebe(l, 5 * MINUTE - 1000);
  assert.equal(anzeige(l), '0:01');
  assert.equal(abgelaufen(l), false);
  l = uebe(l, 1000);
  assert.equal(anzeige(l), '+0:00');
  assert.equal(abgelaufen(l), true);
  l = uebe(l, 12 * MINUTE + 59_000);
  assert.equal(anzeige(l), '+12:59');
  assert.equal(eintragVon(l).minuten, 17);
});

test('Im Hintergrund zählt die Zeit höchstens bis zum Doppelten', () => {
  assert.equal(ticke(neu(), T0 + 4 * MINUTE, false).gezaehlt, 4 * MINUTE);
  assert.equal(ticke(neu(), T0 + 600 * MINUTE, false).gezaehlt, 10 * MINUTE);
  const lang = uebe(neu(), 12 * MINUTE);
  assert.equal(ticke(lang, lang.zuletzt + 60 * MINUTE, false).gezaehlt, 12 * MINUTE);
});

test('Ruhezustand bei sichtbarer App gilt als Hintergrund', () => {
  assert.equal(ticke(neu(), T0 + 600 * MINUTE, true).gezaehlt, 10 * MINUTE);
});

test('Pause zählt nicht, zurückgestellte Uhr zieht nichts ab', () => {
  let l = setzePause(uebe(neu(), MINUTE), true, T0 + MINUTE);
  l = ticke(l, T0 + 30 * MINUTE, true);
  l = setzePause(l, false, T0 + 30 * MINUTE);
  assert.equal(uebe(l, MINUTE).gezaehlt, 2 * MINUTE);
  assert.equal(ticke(l, T0, true).gezaehlt, MINUTE);
});

test('Nach Absturz geht es pausiert weiter, die Lücke zählt nicht', () => {
  const l = wiederaufnahme(JSON.parse(JSON.stringify(uebe(neu(), 2 * MINUTE))), T0 + 999 * MINUTE);
  assert.equal(l.pause, true);
  assert.equal(ticke(l, T0 + 1000 * MINUTE, true).gezaehlt, 2 * MINUTE);
});

test('Eintrag: unter 1 min nichts, früher Weiter zählt Zeit, aber nicht als abgeschlossen', () => {
  assert.equal(eintragVon(uebe(neu(), 59_000)), null);
  const e = eintragVon(uebe(neu(), 2 * MINUTE + 30_000));
  assert.deepEqual([e.minuten, e.abgeschlossen, e.bpm, e.name], [2, false, 80, 'A']);
  assert.equal(eintragVon(uebe(neu(), 5 * MINUTE)).abgeschlossen, true);
});

test('Weiter startet die nächste Übung frisch mit eigenem Eintrag', () => {
  const a = uebe(neu(), 5 * MINUTE);
  const b = uebe(naechster(a, a.zuletzt), 3 * MINUTE);
  assert.notEqual(eintragVon(a).id, eintragVon(b).id);
  assert.equal(eintragVon(b).minuten, 3);
  assert.equal(eintragVon(b).bpm, null);
  assert.equal(eintragVon(naechster(b, b.zuletzt)), null);
});

test('Über Mitternacht zählt der Tag, an dem die Übung begann', () => {
  const l = uebe(neu(new Date(2026, 11, 31, 23, 58).getTime()), 5 * MINUTE);
  assert.equal(eintragVon(l).tag, '2026-12-31');
  assert.equal(eintragVon(uebe(naechster(l, l.zuletzt), MINUTE)).tag, '2027-01-01');
  assert.equal(tagVon(new Date(2027, 2, 5).getTime()), '2027-03-05');
});

test('Monatsraster: Montag zuerst, Schaltjahr, Jahreswechsel', () => {
  const dez = monatsraster(2026, 12);
  assert.equal(dez.indexOf('2026-12-01'), 1);
  assert.equal(dez.at(-1), '2026-12-31');
  assert.equal(monatsraster(2028, 2).at(-1), '2028-02-29');
  assert.equal(monatsraster(2027, 2)[0], '2027-02-01');
  assert.deepEqual(verschiebeMonat({ jahr: 2026, monat: 12 }, 1), { jahr: 2027, monat: 1 });
  assert.deepEqual(verschiebeMonat({ jahr: 2026, monat: 1 }, -1), { jahr: 2025, monat: 12 });
});

test('Tag wird grün, sobald eine Übung abgeschlossen ist', () => {
  const e = (tag, abgeschlossen) => ({ tag, abgeschlossen });
  const s = tagesstatus([e('1', true), e('1', false), e('2', false), e('3', false), e('3', true)]);
  assert.deepEqual([...s], [['1', 'gruen'], ['2', 'angefangen'], ['3', 'gruen']]);
});

test('Tagesdetails: Zeit pro Kategorie, darunter die Übungen', () => {
  const e = (kategorie, minuten, start, tag = 'x') => ({ kategorie, minuten, start, tag, id: `${start}`, uebungId: `${start}` });
  const d = tagesdetails([e('musik', 5, 3), e('technik', 4, 2), e('technik', 6, 1), e('technik', 9, 1, 'y')], 'x');
  assert.deepEqual(d.map(g => [g.kategorie.id, g.minuten, g.uebungen.flatMap(x => x.ids)]),
    [['technik', 10, ['1', '2']], ['musik', 5, ['3']]]);
});

test('Einzelne Übung aus dem Katalog zählt genauso', () => {
  const l = uebe(starteEinzeln({ ...uebungen[0], kategorie: 'timing' }, 5, T0, 'E'), 5 * MINUTE);
  const e = eintragVon(l);
  assert.deepEqual([e.kategorie, e.minuten, e.abgeschlossen, e.bpm], ['timing', 5, true, 80]);
  assert.equal(eintragVon(naechster(l, l.zuletzt)), null);
});

test('Kalender: gleiche Übung an einem Tag ist eine Zeile mit der Summe', () => {
  const e = (nr, uebungId, minuten, rest) => ({ id: `e${nr}`, tag: '2026-12-29', start: nr, kategorie: 'timing', uebungId, name: uebungId, minuten, ...rest });
  const liste = [...Array.from({ length: 10 }, (_, i) => e(i, 'a', 1, { bpm: i ? 80 : 95, notiz: i < 2 ? 'gut' : i === 5 ? 'besser' : '' })), e(11, 'b', 3), { ...e(12, 'a', 7), tag: '2026-12-28' }];
  const [g] = tagesdetails(liste, '2026-12-29');
  assert.equal(g.minuten, 13);
  assert.deepEqual(g.uebungen.map(u => [u.name, u.minuten, u.ids.length]), [['a', 10, 10], ['b', 3, 1]]);
  assert.deepEqual([g.uebungen[0].bpm, g.uebungen[0].notiz], [[80, 95], 'gut · besser']);
});
