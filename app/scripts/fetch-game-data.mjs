// Imports PoE2 game data (item bases) from the RePoE export, stamps it with the export's patch, and
// records the live game patch from ExileData. Usage (from app\): node scripts\fetch-game-data.mjs [--dry]
//   --dry  print the addresses it would ask for, with no network use
// Writes data\game\bases.json and data\game\index.json. Run by Jerry, and by the hourly deploy workflow.
// Exit code: 0 saved (or refused by the guard, last good copy kept), 1 failed (nothing replaced).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURRENT_PATCH_URL, baseItemsUrl, exportVersionUrl, parseCurrentPatch, parseExportVersion, parseGameIndex, trimBases, guardReason } from '../src/gameDataLib.ts';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(appDir, '..', 'data', 'game');
const UA = 'poe2app-game-data/1.0 (contact: ' + (process.env.POE2APP_CONTACT || 'no contact set') + ')';

if (process.argv.includes('--dry')) {
  console.log('fetch-game-data: dry run, no network. It would ask for:');
  console.log(exportVersionUrl());
  console.log(baseItemsUrl());
  console.log(CURRENT_PATCH_URL);
  console.log('fetch-game-data: dry run done, nothing was written');
  process.exit(0);
}

function fail(message) {
  console.error('fetch-game-data: ' + message);
  process.exit(1);
}

async function getText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  return res.text();
}

mkdirSync(dataDir, { recursive: true });
const indexPath = join(dataDir, 'index.json');
const previous = parseGameIndex(existsSync(indexPath) ? readFileSync(indexPath, 'utf8') : '');
const errors = [];

let dataPatch = null;
try {
  dataPatch = parseExportVersion(await getText(exportVersionUrl()));
  if (!dataPatch) errors.push('the export version file did not contain a patch number');
} catch (err) {
  errors.push(err instanceof Error ? err.message : String(err));
}

let bases = [];
try {
  bases = trimBases(JSON.parse(await getText(baseItemsUrl())));
  if (bases.length === 0) errors.push('no item bases were found in the export');
} catch (err) {
  errors.push(err instanceof Error ? err.message : String(err));
}
if (errors.length > 0 || !dataPatch) fail(errors.join('; ') + ' (the saved game data was left as it was)');

// Guard: an export that is more than 20% smaller than the saved one, or has an older patch, is not used.
const saved = previous && previous.dataPatch ? { patch: previous.dataPatch, bases: previous.counts.bases ?? 0 } : null;
const refused = guardReason(saved, { patch: dataPatch, bases: bases.length });
if (refused && previous) {
  previous.guard = { patch: dataPatch, bases: bases.length };
  writeFileSync(indexPath, JSON.stringify(previous, null, 2) + '\n');
  console.error(`fetch-game-data: the new export was not used (${refused}); the saved game data was kept`);
  process.exit(0);
}

let currentPatch = previous ? previous.currentPatch : null;
let checkedAt = previous ? previous.currentPatchCheckedAt : null;
try {
  const live = parseCurrentPatch(JSON.parse(await getText(CURRENT_PATCH_URL)));
  if (live) {
    currentPatch = live;
    checkedAt = new Date().toISOString();
  } else {
    errors.push('the current patch service did not return a PoE2 patch number');
  }
} catch (err) {
  errors.push('current patch: ' + (err instanceof Error ? err.message : String(err)));
}

const fetchedAt = new Date().toISOString();
const stamp = { patch: dataPatch, source: 'RePoE PoE2 export', fetchedAt };
writeFileSync(join(dataDir, 'bases.json'), JSON.stringify({ ...stamp, items: bases }));
const index = { schema: 1, source: stamp.source, fetchedAt, dataPatch, currentPatch, currentPatchCheckedAt: checkedAt, counts: { bases: bases.length, uniqueOnly: bases.filter((b) => b.uniqueOnly).length, weapons: bases.filter((b) => b.weapon).length }, guard: null, errors };
writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
console.log(`fetch-game-data: saved ${bases.length} item bases, data patch ${dataPatch}, current game patch ${currentPatch ?? 'unknown'}`);
for (const message of errors) console.error('fetch-game-data: ' + message);
process.exit(0);
