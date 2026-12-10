// Builds the passive tree art from GGG's official export and saves it as data\game\tree\{icons,icons-off,frames,circle}.webp plus art.json.
// Usage (from app\): node scripts\fetch-tree-art.mjs [--dry] [--force]
//   --dry    print the addresses it would ask for, with no network use
//   --force  build again even when the saved art matches the tree export commit
// Needs data\game\tree.json first (node scripts\fetch-game-data.mjs) and the sharp package (a devDependency). Run by Jerry, and by the hourly deploy workflow.
// The art stays out of git (data\game is ignored) and is served from our own site only. Exit code: 0 saved or already up to date, 1 failed (the saved art is kept).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ART_OUTPUTS, ART_QUALITY, ART_SOURCES, CIRCLE_WIDTH, alphaBox, artIsFresh, artSizeProblem, frameSheet, parseArtStamp, treeArtUrl } from '../src/treeArtLib.ts';
import { parseTree } from '../src/treeDataLib.ts';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const gameDir = join(appDir, '..', 'data', 'game');
const artDir = join(gameDir, 'tree');
const UA = 'poe2app-tree-art/1.0 (contact: ' + (process.env.POE2APP_CONTACT || 'no contact set') + ')';

if (process.argv.includes('--dry')) {
  console.log('fetch-tree-art: dry run, no network. It would ask for:');
  for (const file of ART_SOURCES) console.log(treeArtUrl(file));
  console.log('fetch-tree-art: dry run done, nothing was written');
  process.exit(0);
}

function fail(message) {
  console.error('fetch-tree-art: ' + message);
  process.exit(1);
}

const treePath = join(gameDir, 'tree.json');
const tree = parseTree(existsSync(treePath) ? readFileSync(treePath, 'utf8') : '');
if (!tree) fail('data\\game\\tree.json is missing or damaged; run node scripts\\fetch-game-data.mjs first');
const stampPath = join(artDir, 'art.json');
const stamp = parseArtStamp(existsSync(stampPath) ? readFileSync(stampPath, 'utf8') : '');
const present = ART_OUTPUTS.filter((n) => existsSync(join(artDir, n + '.webp')));
if (!process.argv.includes('--force') && artIsFresh(stamp, tree.commit, present)) {
  console.log('fetch-tree-art: the saved art is up to date (tree commit ' + (stamp.commit ?? 'unknown') + ')');
  process.exit(0);
}

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  fail('the sharp package is not installed; in app\\ run npm.cmd install (sharp is a devDependency)');
}

async function download(file) {
  const res = await fetch(treeArtUrl(file), { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(treeArtUrl(file) + ' answered HTTP ' + res.status);
  return Buffer.from(await res.arrayBuffer());
}

const webp = { quality: ART_QUALITY, alphaQuality: ART_QUALITY, effort: 6 };
const out = {};
let circleBox = [0, 0, 0, 0];
try {
  const src = {};
  for (const file of ART_SOURCES) src[file] = await download(file);
  out.icons = await sharp(src['skills.webp']).webp(webp).toBuffer();
  out['icons-off'] = await sharp(src['skills-disabled.webp']).webp(webp).toBuffer();
  const frame = await sharp(src['frame.webp']).metadata();
  const jewel = await sharp(src['jewel.webp']).metadata();
  const sheet = frameSheet(frame, jewel);
  if (frame.height !== tree.frameSheetH) throw new Error('the frame sheet is ' + frame.height + ' px high but tree.json expects ' + tree.frameSheetH + '; run fetch-game-data.mjs again');
  out.frames = await sharp({ create: { width: sheet.width, height: sheet.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: await sharp(src['frame.webp']).png().toBuffer(), left: 0, top: 0 }, { input: await sharp(src['jewel.webp']).png().toBuffer(), left: 0, top: sheet.jewelTop }])
    .webp(webp).toBuffer();
  // The centre ring is the right half of group-background.webp; cut it to its visible box and shrink it.
  const group = await sharp(src['group-background.webp']).metadata();
  const half = Math.floor(group.width / 2);
  const right = await sharp(src['group-background.webp']).ensureAlpha().extract({ left: half, top: 0, width: group.width - half, height: group.height }).raw().toBuffer({ resolveWithObject: true });
  const box = alphaBox(right.data, right.info.width, right.info.height, right.info.channels);
  if (!box) throw new Error('the centre ring is empty');
  circleBox = [box.left, box.top, box.width, box.height];
  out.circle = await sharp(right.data, { raw: { width: right.info.width, height: right.info.height, channels: right.info.channels } }).extract(box).resize({ width: CIRCLE_WIDTH }).webp(webp).toBuffer();
  for (const name of ART_OUTPUTS) {
    const problem = artSizeProblem(name, out[name].length);
    if (problem) throw new Error(problem);
  }
} catch (err) {
  fail((err instanceof Error ? err.message : String(err)) + ' (the saved art was left as it was)');
}

mkdirSync(artDir, { recursive: true });
const bytes = {};
for (const name of ART_OUTPUTS) {
  const path = join(artDir, name + '.webp');
  writeFileSync(path + '.tmp', out[name]);
  renameSync(path + '.tmp', path);
  bytes[name] = out[name].length;
}
const info = { schema: 1, commit: tree.commit, fetchedAt: new Date().toISOString(), bytes, frameSheetH: tree.frameSheetH, circleBox, circleW: CIRCLE_WIDTH };
writeFileSync(stampPath, JSON.stringify(info, null, 2) + '\n');
console.log('fetch-tree-art: saved ' + ART_OUTPUTS.map((n) => n + ' ' + bytes[n] + ' B').join(', ') + ' (' + Object.values(bytes).reduce((a, b) => a + b, 0) + ' B in all)');
process.exit(0);
