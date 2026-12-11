// Saves poe.ninja PoE2 prices as JSON under data\prices. Usage (from app\): node scripts\fetch-data.mjs [--dry] [--force]
// --dry: no network, just print the addresses. --force: fetch even if prices are under 55 minutes old.
// Needs POE2APP_CONTACT (web address or email). Exit: 0 all saved, 1 failed early, 2 some lists failed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { explainLeaguePick, thinFields } from '../src/pricesLib.ts';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ICON_DIR, iconRefs, iconsAllowed, mergeIconIndex, parseIconIndex, repoeRefs, repoeUrl, skillRefs } from '../src/iconsLib.ts';
import { EXCHANGE_TYPES, ITEM_TYPES, exchangeUrl, fileNameFor, isDue, itemUrl, leaguesUrl, normalizeExchange, normalizeItems, parseLeagues, parsePriceIndex, pickLeague } from '../src/pricesLib.ts';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(appDir, '..', 'data', 'prices');
const args = process.argv.slice(2);
const DELAY_MS = 1500;
const ICON_DELAY_MS = 150;
const ICON_MAX = 1500; // new icons per run at most (IC2: room for the RePoE base, family and unique pictures)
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
// IC1: icons only when Jerry asks for them with --icons, and only on his own PC: off on CI even with --icons.
const wantIcons = args.includes('--icons') && iconsAllowed(process.env);
if (args.includes('--icons') && !wantIcons) console.log('fetch-data: --icons is ignored on CI: icons are downloaded only on the PC that commits them');
const iconDir = join(appDir, '..', 'data', ...ICON_DIR.split('/'));
const iconIndexPath = join(iconDir, 'index.json');
// With --icons and no saved icons yet, every list is asked for in full (no ETag) so its icons can be read once.
const iconsKnown = Object.keys(parseIconIndex(readText(iconIndexPath)).files).length > 0;
const refs = new Map();
const previous = parsePriceIndex(readText(indexPath));
if (!wantIcons && !args.includes('--force') && !isDue(previous, Date.now())) {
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
    const res = await get(job.url, sameLeague && existsSync(path) && (!wantIcons || iconsKnown) ? etags[file] : undefined);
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
    if (wantIcons) for (const r of iconRefs(raw)) refs.set(r.name, r.url);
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

// IC1: only with --icons, and never on a CI machine (GITHUB_ACTIONS or CI set), each new icon is downloaded once from GGG's picture server
// (the address poe.ninja gives), saved as WebP and added to the index. Icons already saved are skipped and names are never removed.
// An icon that fails is only a warning: it never stops the price update.
// IC2: the icon jobs: poe.ninja's pictures, then RePoE base, family and missing unique pictures. A RePoE failure is only a warning.
// SK1: then RePoE skill and support gem pictures (same folder and index), with each skill's gem colour. A failure is only a warning.
const gemColors = {};
async function iconJobs() {
  const jobs = [...refs].map(([name, url]) => [name, url, 'files']);
  try {
    const have = new Set([...refs.keys(), ...Object.keys(parseIconIndex(readText(iconIndexPath)).files)]);
    const json = async (file) => {
      const res = await fetch(repoeUrl(file), { headers: { 'User-Agent': userAgent, Accept: 'application/json' } });
      if (!res.ok) throw new Error(`${file} answered HTTP ${res.status}`);
      return res.json();
    };
    const art = repoeRefs(await json('base_items.min.json'), await json('uniques.min.json'), have);
    for (const r of art.uniques) jobs.push([r.name, r.url, 'files']);
    for (const r of art.bases) jobs.push([r.name, r.url, 'bases']);
    for (const r of art.classes) jobs.push([r.name, r.url, 'classes']);
    console.log(`fetch-data: RePoE pictures: ${art.bases.length} bases, ${art.classes.length} classes, ${art.uniques.length} new uniques`);
  } catch (err) {
    console.error(`fetch-data: RePoE pictures skipped (${err instanceof Error ? err.message : String(err)})`);
  }
  try {
    const res = await fetch(repoeUrl('skill_gems.min.json'), { headers: { 'User-Agent': userAgent, Accept: 'application/json' } });
    if (!res.ok) throw new Error(`skill_gems.min.json answered HTTP ${res.status}`);
    const gems = skillRefs(await res.json());
    for (const r of gems.skills) jobs.push([r.name, r.url, 'skills']);
    for (const r of gems.supports) jobs.push([r.name, r.url, 'supports']);
    Object.assign(gemColors, gems.colors);
    console.log(`fetch-data: RePoE gem pictures: ${gems.skills.length} skills, ${gems.supports.length} supports`);
  } catch (err) {
    console.error(`fetch-data: RePoE gem pictures skipped (${err instanceof Error ? err.message : String(err)})`);
  }
  return jobs;
}

async function saveIcons() {
  mkdirSync(iconDir, { recursive: true });
  const add = {};
  const addBases = {};
  const addClasses = {};
  const addSkills = {};
  const addSupports = {};
  const jobs = await iconJobs();
  let saved = 0;
  let failed = 0;
  let sharp = null;
  for (const [name, url, map] of jobs) {
    const file = createHash('sha1').update(url).digest('hex').slice(0, 16) + '.webp';
    if (!existsSync(join(iconDir, file))) {
      if (saved + failed >= ICON_MAX) continue;
      try {
        sharp ??= (await import('sharp')).default;
        await sleep(ICON_DELAY_MS);
        const res = await fetch(url, { headers: { 'User-Agent': userAgent } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const png = Buffer.from(await res.arrayBuffer());
        writeFileSync(join(iconDir, file), await sharp(png).resize({ width: 96, height: 96, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer());
        saved++;
      } catch (err) {
        failed++;
        console.error(`fetch-data: icon for ${name} not saved (${err instanceof Error ? err.message : String(err)})`);
        continue;
      }
    }
    ({ bases: addBases, classes: addClasses, skills: addSkills, supports: addSupports }[map] ?? add)[name] = file;
  }
  const next = mergeIconIndex(parseIconIndex(readText(iconIndexPath)), add, addBases, addClasses, addSkills, addSupports, gemColors);
  console.log('fetch-data: icon index: ' + Object.keys(next.skills ?? {}).length + ' skill pictures, ' + Object.keys(next.supports ?? {}).length + ' support pictures');
  console.log('fetch-data: icon index: ' + Object.keys(next.bases ?? {}).length + ' base pictures, ' + Object.keys(next.classes ?? {}).length + ' family pictures');
  writeFileSync(iconIndexPath, JSON.stringify(next) + '\n');
  console.log(`fetch-data: icons: ${saved} new, ${Object.keys(next.files).length} known, ${failed} failed`);
}
if (wantIcons) {
  try {
    await saveIcons();
  } catch (err) {
    console.error(`fetch-data: icons skipped (${err instanceof Error ? err.message : String(err)})`);
  }
}

const index = { schema: 1, source: 'poe.ninja', game: 'poe2', fetchedAt, appVersion: pkg.version, league, challengeLeague: picked.challenge, leagueNote, ...thinFields(files), leagues, files, errors };
writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
writeFileSync(etagPath, JSON.stringify(etags, null, 2) + '\n');
console.log(`fetch-data: saved ${files.filter((f) => f.ok).length} of ${files.length} lists to ${dataDir}`);
for (const message of errors) console.error('fetch-data: ' + message);
process.exit(errors.length > 0 ? 2 : 0);
