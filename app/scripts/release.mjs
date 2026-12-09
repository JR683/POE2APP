// Release helper. Usage (from app\): node scripts\release.mjs <version> [--dry]
// Moves the Unreleased changelog entries under the new version, bumps package.json (and
// package-lock.json if present) and adds a row to BUILD-LOG.md. --dry prints the plan only.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const rootDir = join(appDir, '..');
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const version = args.find((a) => !a.startsWith('--'));

function fail(message) {
  console.error('release: ' + message);
  process.exit(1);
}

function compare(a, b) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) return x[i] - y[i];
  }
  return 0;
}

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) fail('give a version like 0.2.0');

const pkgPath = join(appDir, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
if (compare(version, pkg.version) <= 0) fail(`version ${version} must be higher than ${pkg.version}`);

const changelogPath = join(rootDir, 'CHANGELOG.md');
const changelog = readFileSync(changelogPath, 'utf8');
const eol = changelog.includes('\r\n') ? '\r\n' : '\n';
const lines = changelog.split(/\r?\n/);
const unreleased = lines.findIndex((l) => l.trim() === '## [Unreleased]');
if (unreleased < 0) fail('CHANGELOG.md has no "## [Unreleased]" heading');
let next = lines.findIndex((l, i) => i > unreleased && l.startsWith('## ['));
if (next < 0) next = lines.length;
const items = lines.slice(unreleased + 1, next).filter((l) => l.startsWith('- '));
if (items.length === 0) fail('Unreleased has no entries, so there is nothing to release');
if (lines.some((l) => l.startsWith(`## [${version}]`))) fail(`CHANGELOG.md already has ${version}`);

const date = new Date().toLocaleDateString('en-CA');
let summary = items[0].slice(2).replace(/\|/g, '/');
if (summary.length > 80) summary = summary.slice(0, 77) + '...';
lines.splice(unreleased + 1, 0, '', `## [${version}] - ${date}`);

const logPath = join(rootDir, 'BUILD-LOG.md');
const log = readFileSync(logPath, 'utf8');
const logEol = log.includes('\r\n') ? '\r\n' : '\n';
const row = `| ${version} | ${date} | ${summary} | npm run build | PENDING | Harness |`;

console.log(`release: ${pkg.version} -> ${version} (${date}), ${items.length} changelog entries`);
console.log('release: build log row: ' + row);
if (dry) {
  console.log('release: dry run, nothing was written');
  process.exit(0);
}

writeFileSync(changelogPath, lines.join(eol));
writeFileSync(logPath, log.trimEnd() + logEol + row + logEol);
pkg.version = version;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
const lockPath = join(appDir, 'package-lock.json');
if (existsSync(lockPath)) {
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  lock.version = version;
  if (lock.packages && lock.packages['']) lock.packages[''].version = version;
  writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
}
console.log('release: done. Now run npm run build, then replace PENDING in BUILD-LOG.md with the real result.');
