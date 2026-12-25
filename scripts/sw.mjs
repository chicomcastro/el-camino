/* Atualiza a lista e a versão do sw.js.   node scripts/sw.mjs [--check] */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = ['index.html', 'manifest.webmanifest', 'icon.svg',
  ...readdirSync(join(ROOT, 'assets'), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.endsWith('.txt'))
    .map((f) => join(f.parentPath, f.name).slice(ROOT.length + 1).replaceAll('\\', '/')).sort()];
const hash = createHash('sha256');
files.forEach((f) => { hash.update(f); hash.update(readFileSync(join(ROOT, f))); });

const path = join(ROOT, 'sw.js');
const before = readFileSync(path, 'utf8');
const block = `/* gerado:início */
const VERSION = '${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(files.map((f) => './' + f), null, 2).replaceAll('"', "'")};
/* gerado:fim */`;
const after = before.replace(/\/\* gerado:início \*\/[\s\S]*\/\* gerado:fim \*\//, block);
if (process.argv.includes('--check')) {
  if (after !== before) { console.error('✖ sw.js desatualizado: rode "npm run sw" e inclua no commit.'); process.exit(1); }
  console.log('✓ sw.js em dia.');
} else { writeFileSync(path, after); console.log(`sw.js: ${files.length} arquivos.`); }
