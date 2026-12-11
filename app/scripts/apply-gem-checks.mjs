// O8b: adds the gem checks exported from the app (poe2app-gem-checks.json) to data/gems/verified.json for everyone.
// No network. Run from app: node scripts/apply-gem-checks.mjs C:\path\to\poe2app-gem-checks.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeChecks, parseChecks } from '../src/offence/gemLedger.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const target = join(root, 'data', 'gems', 'verified.json');
const file = process.argv[2];
if (!file || !existsSync(resolve(file))) {
  console.error(
    'apply-gem-checks: give the exported file, e.g. node scripts/apply-gem-checks.mjs poe2app-gem-checks.json',
  );
  process.exit(1);
}
const incoming = parseChecks(readFileSync(resolve(file), 'utf8'));
const base = existsSync(target) ? parseChecks(readFileSync(target, 'utf8')) : [];
if (!incoming || !base) {
  console.error(
    'apply-gem-checks: ' +
      (incoming ? 'data/gems/verified.json' : file) +
      ' is not a schema 1 gem checks file',
  );
  process.exit(1);
}
const m = mergeChecks(base, incoming);
writeFileSync(target, JSON.stringify({ schema: 1, entries: m.entries }, null, 2) + '\n');
console.log(
  'apply-gem-checks: ' +
    m.added +
    ' added, ' +
    m.replaced +
    ' replaced; ' +
    m.entries.length +
    ' in verified.json',
);
