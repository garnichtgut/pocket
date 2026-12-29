// Trägt alle App-Dateien und ihren gemeinsamen Fingerabdruck in sw.js ein.
// Vor jedem Commit ausführen: Nur bei neuer VERSION laden die Geräte die neue App.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export function appFiles() {
  const inDir = dir => readdirSync(root + dir, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile())
    .map(e => `${e.parentPath ?? e.path}/${e.name}`.slice(root.length).replaceAll('//', '/'));
  return ['index.html', 'manifest.webmanifest', ...['css', 'icons', 'js'].flatMap(inDir)].sort();
}

export function appVersion(files = appFiles()) {
  const hash = createHash('sha256');
  for (const f of files) hash.update(f).update(readFileSync(root + f));
  return hash.digest('hex').slice(0, 12);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = appFiles();
  const list = files.map(f => `  '${f}',`).join('\n');
  const sw = readFileSync(`${root}sw.js`, 'utf8')
    .replace(/const VERSION = '.*';/, `const VERSION = '${appVersion(files)}';`)
    .replace(/const FILES = \[[^\]]*\];/, `const FILES = [\n${list}\n];`);
  writeFileSync(`${root}sw.js`, sw);
  console.log(`${files.length} Dateien, Version ${appVersion(files)}`);
}
