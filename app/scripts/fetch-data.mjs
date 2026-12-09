// Saves poe.ninja PoE2 prices as JSON under data\prices. Usage (from app\): node scripts\fetch-data.mjs [--dry] [--force]
// --dry: no network, just print the addresses. --force: fetch even if prices are under 55 minutes old.
// Needs POE2APP_CONTACT (web address or email). Exit: 0 all saved, 1 failed early, 2 some lists failed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { explainLeaguePick, thinFields } from '../src/pricesLib.ts';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXCHANGE_TYPES, ITEM_TYPES, exchangeUrl, fileNameFor, isDue, itemUrl, leaguesUrl, normalizeExchange, normalizeItems, parseLeagues, parsePriceIndex, pickLeague } from '../src/pricesLib.ts';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(appDir, '..', 'data', 'prices');
const args = process.argv.slice(2);
const DELAY_MS = 1500;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const readText = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');

function fail(message) {
  console.error('fetch-data: ' + message);
  process.exit(1);
}

const makeJobs = (league) => [
  ...EXCHANGE_TYPES.map((type) => ({ kind: 'exchange', type, url: exchangeUrl(league, type) })),
  ...ITEM_TYPES.map((type) => ({ kind: 'item', type, url: itemUrl(league, type) })),
];

if (args.includes('--dry')) {
  const jobs = makeJobs('Standard');
  console.log('fetch-data: dry run, no network. It would ask for:');
  console.log(leaguesUrl());
  for (const job of jobs) console.log(job.url);
  console.log(`fetch-data: ${jobs.length + 1} requests, one every ${DELAY_MS / 1000} seconds`);
  console.log('fetch-data: dry run done, nothing was written');
  process.exit(0);
}

const contact = process.env.POE2APP_CONTACT;
if (!contact) fail('set POE2APP_CONTACT to a web address or email first');
const pkg = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8'));
const userAgent = `poe2app/${pkg.version} (contact: ${contact})`;
mkdirSync(dataDir, { recursive: true });
const indexPath = join(dataDir, 'index.json');
const etagPath = join(dataDir, 'etags.json');
const previous = parsePriceIndex(readText(indexPath));
if (!args.includes('--force') && !isDue(previous, Date.now())) {
  console.log('fetch-data: prices are less than 55 minutes old, nothing to do (use --force to override)');
  process.exit(0);
}
let etags = {};
try {
  etags = JSON.parse(readText(etagPath) || '{}');
} catch {
  etags = {};
}

const get = (url, etag) => fetch(url, { headers: { 'User-Agent': userAgent, Accept: 'application/json', ...(etag ? { 'If-None-Match': etag } : {}) } });

const leagueRes = await get(leaguesUrl());
if (!leagueRes.ok) fail(`the league list request failed with HTTP ${leagueRes.status}`);
const leagues = parseLeagues(await leagueRes.json());
const picked = pickLeague(leagues);
if (!picked.league) fail('poe.ninja returned no leagues');
const league = picked.league;
const leagueNote = explainLeaguePick(leagues, picked);
console.log('fetch-data: ' + leagueNote);
console.log(`fetch-data: league ${league}${picked.challenge ? '' : ' (no challenge league running, using Standard)'}`);

const sameLeague = previous !== null && previous.league === league;
const fetchedAt = new Date().toISOString();
const files = [];
const errors = [];
let stopped = false;

for (const job of makeJobs(league)) {
  const file = fileNameFor(job.kind, job.type);
  const path = join(dataDir, file);
  const before = previous ? previous.files.find((f) => f.file === file) : undefined;
  const entry = { kind: job.kind, type: job.type, file, count: before ? before.count : 0, ok: false, fetchedAt: before ? before.fetchedAt || (previous ? previous.fetchedAt : null) : null };
  files.push(entry);
  if (stopped) {
    if (sameLeague && before && before.ok && before.count > 0 && existsSync(path)) entry.ok = true;
    errors.push(`${file}: not fetched (stopped after a rate limit)`);
    continue;
  }
  await sleep(DELAY_MS);
  try {
    const res = await get(job.url, sameLeague && existsSync(path) ? etags[file] : undefined);
    if (res.status === 304 && !(before && before.count > 0 && existsSync(path))) {
      delete etags[file];
      throw new Error('unchanged, but there is no saved copy with prices');
    }
    if (res.status === 304) {
      entry.fetchedAt = fetchedAt;
      entry.ok = true;
      console.log(`fetch-data: ${file} unchanged`);
      continue;
    }
    if (res.status === 429) stopped = true;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const meta = { league, type: job.type, fetchedAt };
    const raw = await res.json();
    const data = job.kind === 'exchange' ? normalizeExchange(raw, meta) : normalizeItems(raw, meta);
    if (data.lines.length === 0) throw new Error('poe.ninja returned an empty list');
    writeFileSync(path, JSON.stringify(data));
    if (res.headers.get('etag')) etags[file] = res.headers.get('etag');
    entry.count = data.lines.length;
    entry.fetchedAt = fetchedAt;
    entry.ok = true;
    console.log(`fetch-data: ${file} ${data.lines.length} lines`);
  } catch (err) {
    if (sameLeague && before && before.ok && before.count > 0 && existsSync(path)) {
      entry.ok = true;
      errors.push(`${file}: kept the previous copy after an error`);
    }
    errors.push(`${file}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

const index = { schema: 1, source: 'poe.ninja', game: 'poe2', fetchedAt, appVersion: pkg.version, league, challengeLeague: picked.challenge, leagueNote, ...thinFields(files), leagues, files, errors };
writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
writeFileSync(etagPath, JSON.stringify(etags, null, 2) + '\n');
console.log(`fetch-data: saved ${files.filter((f) => f.ok).length} of ${files.length} lists to ${dataDir}`);
for (const message of errors) console.error('fetch-data: ' + message);
process.exit(errors.length > 0 ? 2 : 0);
