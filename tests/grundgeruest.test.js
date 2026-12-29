import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseRoute } from '../js/router.js';
import { THEMES, validTheme } from '../js/theme.js';
import { appFiles, appVersion } from '../tools/version.mjs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('Adresse führt zur richtigen Ansicht', () => {
  assert.deepEqual(parseRoute('#uebungen/abc'), { name: 'uebungen', param: 'abc' });
  assert.deepEqual(parseRoute('#kalender'), { name: 'kalender', param: null });
});

test('Leere und unbekannte Adressen führen zu Üben', () => {
  for (const hash of ['', '#', '#quatsch', '#__proto__', undefined]) assert.equal(parseRoute(hash).name, 'ueben');
});

test('Unbekanntes Theme fällt auf Messing zurück', () => {
  assert.equal(validTheme('mint'), 'mint');
  assert.equal(validTheme('lila'), 'messing');
  assert.equal(validTheme(null), 'messing');
});

test('Jedes Theme ist im CSS und im Frühstart bekannt', () => {
  for (const { id } of THEMES) {
    assert.ok(read('css/style.css').includes(`[data-theme="${id}"]`), id);
    assert.ok(read('js/theme-early.js').includes(`'${id}'`), id);
  }
});

test('Service Worker kennt alle Dateien in der aktuellen Version', () => {
  const sw = read('sw.js');
  for (const f of appFiles()) assert.ok(sw.includes(`'${f}'`), `${f} fehlt, bitte node tools/version.mjs ausführen`);
  assert.ok(sw.includes(`'${appVersion()}'`), 'VERSION veraltet, bitte node tools/version.mjs ausführen');
});

test('Alle Icons aus dem Manifest existieren', () => {
  for (const { src } of JSON.parse(read('manifest.webmanifest')).icons) {
    assert.ok(existsSync(new URL(`../${src}`, import.meta.url)), src);
  }
});

test('PDF-Anzeige: Version im Service Worker passt zur Datei', () => {
  const version = read('vendor/pdfjs/VERSION').trim();
  assert.ok(read('sw.js').includes(`'pocket-pdfjs-${version}'`));
  for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) assert.ok(read(`vendor/pdfjs/${f}`).includes(version), f);
});
