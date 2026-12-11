// Imports PoE2 game data (item bases) from the RePoE export, stamps it with the export's patch, and
// records the live game patch from ExileData. Usage (from app\): node scripts\fetch-game-data.mjs [--dry]
//   --dry  print the addresses it would ask for, with no network use
// Writes data\game\bases.json, data\game\index.json and (P08a) data\game\tree.json. Run by Jerry, and by the hourly deploy workflow.
// Exit code: 0 saved (or refused by the guard, last good copy kept), 1 failed (nothing replaced).
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TREE_COMMITS_URL, parseTree, parseTreeCommit, treeDataUrl, treeEdgesGuardReason, treeGuardReason, treeSpriteJsonUrl, trimTree } from '../src/treeDataLib.ts';
import { CURRENT_PATCH_URL, baseItemsUrl, exportVersionUrl, parseCurrentPatch, parseExportVersion, parseGameIndex, trimBases, guardReason, hiddenSplits, modsUrl, readSplits, weaponImplicits } from '../src/gameDataLib.ts';

import { SKILL_COMMITS_URL, SKILL_FILES, itemSkillsGuardReason, parseSkillCommit, parseSkills, skillFileUrl, skillsGuardReason, skillsUpToDate, trimSkills } from '../src/skillDataLib.ts';
import { GEMS_COMMITS_URL, SUPPORT_FILES, gemFileUrl, gemsFileUrl, gemsGuardReason, gemsUpToDate, parseGemData, trimGems } from '../src/gemDataLib.ts';

import { MINIONS_GZ_LIMIT, MINION_COMMITS_URL, CONSTANTS_GZ_LIMIT, constantsGuardReason, minionSkillsUrl, minionsFileUrl, minionsGuardReason, minionsUpToDate, miscFileUrl, parseConstants, parseMinionData, sizeGuardReason, trimMinions } from '../src/minionDataLib.ts';
import { gzipSync } from 'node:zlib';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(appDir, '..', 'data', 'game');
const UA = 'poe2app-game-data/1.0 (contact: ' + (process.env.POE2APP_CONTACT || 'no contact set') + ')';

if (process.argv.includes('--dry')) {
  console.log('fetch-game-data: dry run, no network. It would ask for:');
  console.log(exportVersionUrl());
  console.log(baseItemsUrl());
  console.log(modsUrl() + ' (only when a weapon implicit is new)');
  console.log(CURRENT_PATCH_URL);
  for (const u of [treeDataUrl(), treeSpriteJsonUrl('skills'), treeSpriteJsonUrl('frame'), treeSpriteJsonUrl('jewel'), TREE_COMMITS_URL]) console.log(u);
  for (const u of [gemsFileUrl(), GEMS_COMMITS_URL, ...SUPPORT_FILES.map(gemFileUrl)]) console.log(u);
  for (const u of [minionsFileUrl(), minionSkillsUrl(), miscFileUrl(), MINION_COMMITS_URL]) console.log(u);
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

// O5a: skill data for the DPS engine from Path of Building 2's skill files, saved as data\game\skills.json. Skipped when the newest commit on those
// files is the one already saved. A failure here never touches the item bases or the tree.
async function updateSkills() {
  const skillPath = join(dataDir, 'skills.json');
  const saved = parseSkills(existsSync(skillPath) ? readFileSync(skillPath, 'utf8') : '');
  try {
    let commit = null;
    try {
      commit = parseSkillCommit(JSON.parse(await getText(SKILL_COMMITS_URL)));
    } catch {
      commit = null;
    }
    if (skillsUpToDate(saved, commit)) {
      console.log('fetch-game-data: skills unchanged, ' + saved.skills.length + ' weapon attack skills and ' + (saved.itemSkills ? saved.itemSkills.length : 0) + ' item skills');
      return;
    }
    const texts = [];
    for (const file of SKILL_FILES) texts.push(await getText(skillFileUrl(file)));
    const data = trimSkills(texts, commit);
    const refused = skillsGuardReason(saved ? saved.skills.length : null, data.skills.length) ?? itemSkillsGuardReason(saved && saved.itemSkills ? saved.itemSkills.length : null, data.itemSkills ? data.itemSkills.length : 0);
    if (refused) {
      console.error('fetch-game-data: the new skills were not used (' + refused + '); the saved skills were kept');
      return;
    }
    writeFileSync(skillPath, JSON.stringify(data));
    console.log('fetch-game-data: saved ' + data.skills.length + ' weapon attack skills and ' + (data.itemSkills ? data.itemSkills.length : 0) + ' item skills');
  } catch (err) {
    console.error('fetch-game-data: skills: ' + (err instanceof Error ? err.message : String(err)) + ' (the saved skills were left as they were)');
  }
}

// O6a: data\game\gems.json and gem-skills.json from Path of Building 2 (gemDataLib.ts). Skipped when nothing changed; the last copy stays as gems.prev.json.
async function updateGems(dataPatch) {
  const gemsPath = join(dataDir, 'gems.json');
  const saved = parseGemData(existsSync(gemsPath) ? readFileSync(gemsPath, 'utf8') : '');
  const commitOf = async (url) => {
    try {
      return parseSkillCommit(JSON.parse(await getText(url)));
    } catch {
      return null;
    }
  };
  try {
    const commit = await commitOf(SKILL_COMMITS_URL);
    const gemsCommit = await commitOf(GEMS_COMMITS_URL);
    if (gemsUpToDate(saved, commit, gemsCommit) && saved.dataPatch === dataPatch) {
      console.log('fetch-game-data: gems unchanged, ' + saved.counts.gems + ' gems, ' + saved.counts.supports + ' supports, ' + saved.counts.skills + ' skills');
      return;
    }
    const gemsText = await getText(gemsFileUrl());
    const supportTexts = [];
    for (const file of SUPPORT_FILES) supportTexts.push(await getText(gemFileUrl(file)));
    const skillTexts = [];
    for (const file of SKILL_FILES) skillTexts.push(await getText(gemFileUrl(file)));
    const { gems, skills } = trimGems({ gemsText, supportTexts, skillTexts, commit, gemsCommit, dataPatch, fetchedAt: new Date().toISOString() });
    const refused = gemsGuardReason(saved ? saved.counts.gems : null, gems.counts.gems);
    if (refused) {
      console.error('fetch-game-data: the new gems were not used (' + refused + '); the saved gems were kept');
      return;
    }
    if (saved && saved.fingerprint !== gems.fingerprint) copyFileSync(gemsPath, join(dataDir, 'gems.prev.json'));
    writeFileSync(join(dataDir, 'gem-skills.json'), JSON.stringify(skills));
    writeFileSync(gemsPath, JSON.stringify(gems));
    console.log('fetch-game-data: saved ' + gems.counts.gems + ' gems, ' + gems.counts.supports + ' supports and ' + gems.counts.skills + ' gem skills, data patch ' + (dataPatch ?? 'unknown'));
  } catch (err) {
    console.error('fetch-game-data: gems: ' + (err instanceof Error ? err.message : String(err)) + ' (the saved gem data was left as it was)');
  }
}

// DX1b: minion types and minion skills (data/game/minions.json) and the game tables (data/game/constants.json) from Path of Building 2 (minionDataLib.ts). Skipped when nothing changed.
async function updateMinions(dataPatch) {
  const minionsPath = join(dataDir, 'minions.json');
  const constantsPath = join(dataDir, 'constants.json');
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  const saved = parseMinionData(read(minionsPath));
  const savedConstants = parseConstants(read(constantsPath));
  try {
    let commit = null;
    try {
      commit = parseSkillCommit(JSON.parse(await getText(MINION_COMMITS_URL)));
    } catch {
      commit = null;
    }
    if (minionsUpToDate(saved, savedConstants, commit, dataPatch)) {
      console.log('fetch-game-data: minions unchanged');
      return;
    }
    const { minions, constants } = trimMinions({ minionsText: await getText(minionsFileUrl()), skillText: await getText(minionSkillsUrl()), miscText: await getText(miscFileUrl()), commit, dataPatch, fetchedAt: new Date().toISOString() });
    const gz = (v) => gzipSync(JSON.stringify(v)).length;
    const refused = minionsGuardReason(saved ? saved.counts.minions : null, minions.counts.minions) ?? constantsGuardReason(savedConstants, constants) ?? sizeGuardReason('minions.json', gz(minions), MINIONS_GZ_LIMIT) ?? sizeGuardReason('constants.json', gz(constants), CONSTANTS_GZ_LIMIT);
    if (refused) {
      console.error('fetch-game-data: the new minion data was not used (' + refused + '); the saved minion data was kept');
      return;
    }
    writeFileSync(minionsPath, JSON.stringify(minions));
    writeFileSync(constantsPath, JSON.stringify(constants));
    console.log('fetch-game-data: saved ' + minions.counts.minions + ' minion types and ' + minions.counts.skills + ' minion skills');
  } catch (err) {
    console.error('fetch-game-data: minions: ' + (err instanceof Error ? err.message : String(err)) + ' (the saved minion data was left as it was)');
  }
}

// P11b: the hidden share of base damage that is fire, cold, lightning or chaos (Frostbreath's cold), read from RePoE's mods file. That file is
// downloaded only when a weapon implicit is missing from the list saved in data\game\bases.json, so most runs reuse it. A failure keeps the saved list.
async function updateSplits(rawBases) {
  const basesPath = join(dataDir, 'bases.json');
  let saved = {};
  try {
    saved = readSplits(existsSync(basesPath) ? JSON.parse(readFileSync(basesPath, 'utf8')).splits : null);
  } catch {
    saved = {};
  }
  const ids = weaponImplicits(rawBases);
  if (ids.every((id) => id in saved)) return saved;
  try {
    const splits = hiddenSplits(JSON.parse(await getText(modsUrl())), ids);
    console.log('fetch-game-data: read the mods file, ' + Object.values(splits).filter((s) => Object.keys(s).length).length + ' weapon implicits move base damage to an element or chaos');
    return splits;
  } catch (err) {
    console.error('fetch-game-data: mods file: ' + (err instanceof Error ? err.message : String(err)) + ' (the saved damage splits were kept)');
    return saved;
  }
}
// P08a: the passive tree from GGG's official export, trimmed to data\game\tree.json. A failure here never touches the item bases.
async function updateTree() {
  const treePath = join(dataDir, 'tree.json');
  const savedTree = parseTree(existsSync(treePath) ? readFileSync(treePath, 'utf8') : '');
  try {
    const raw = JSON.parse(await getText(treeDataUrl()));
    const sprites = {};
    for (const sheet of ['skills', 'frame', 'jewel']) sprites[sheet] = JSON.parse(await getText(treeSpriteJsonUrl(sheet)));
    let stamp = { patch: null, commit: null };
    try {
      stamp = parseTreeCommit(JSON.parse(await getText(TREE_COMMITS_URL)));
    } catch {
      stamp = { patch: null, commit: null };
    }
    if (!stamp.patch && savedTree) stamp = { patch: savedTree.patch === 'unknown' ? null : savedTree.patch, commit: stamp.commit ?? savedTree.commit };
    const tree = trimTree(raw, sprites, stamp);
    if (tree.nodes.length === 0) throw new Error('no tree nodes were found in the export');
    const refused = treeGuardReason(savedTree ? savedTree.nodes.length : null, tree.nodes.length) ?? treeEdgesGuardReason(savedTree ? savedTree.edges.length : null, tree.edges.length);
    if (refused) {
      console.error('fetch-game-data: the new tree was not used (' + refused + '); the saved tree was kept');
      return savedTree ? savedTree.nodes.length : 0;
    }
    writeFileSync(treePath, JSON.stringify(tree));
    console.log('fetch-game-data: saved ' + tree.nodes.length + ' tree nodes, tree patch ' + tree.patch);
    return tree.nodes.length;
  } catch (err) {
    console.error('fetch-game-data: tree: ' + (err instanceof Error ? err.message : String(err)) + ' (the saved tree was left as it was)');
    return savedTree ? savedTree.nodes.length : 0;
  }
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
let splits = {};
try {
  const rawBases = JSON.parse(await getText(baseItemsUrl()));
  splits = await updateSplits(rawBases);
  bases = trimBases(rawBases, splits);
  if (bases.length === 0) errors.push('no item bases were found in the export');
} catch (err) {
  errors.push(err instanceof Error ? err.message : String(err));
}
if (errors.length > 0 || !dataPatch) {
  await updateTree();
  fail(errors.join('; ') + ' (the saved game data was left as it was)');
}

// Guard: an export that is more than 20% smaller than the saved one, or has an older patch, is not used.
const saved = previous && previous.dataPatch ? { patch: previous.dataPatch, bases: previous.counts.bases ?? 0 } : null;
const refused = guardReason(saved, { patch: dataPatch, bases: bases.length });
if (refused && previous) {
  previous.guard = { patch: dataPatch, bases: bases.length };
  writeFileSync(indexPath, JSON.stringify(previous, null, 2) + '\n');
  await updateTree();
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
writeFileSync(join(dataDir, 'bases.json'), JSON.stringify({ ...stamp, splits, items: bases }));
const treeNodes = await updateTree();
await updateSkills();
await updateGems(dataPatch);
await updateMinions(dataPatch);
const index = { schema: 1, source: stamp.source, fetchedAt, dataPatch, currentPatch, currentPatchCheckedAt: checkedAt, counts: { treeNodes, bases: bases.length, uniqueOnly: bases.filter((b) => b.uniqueOnly).length, weapons: bases.filter((b) => b.weapon).length, splitWeapons: bases.filter((b) => b.weapon && b.weapon.split).length }, guard: null, errors };
writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
console.log(`fetch-game-data: saved ${bases.length} item bases, data patch ${dataPatch}, current game patch ${currentPatch ?? 'unknown'}`);
for (const message of errors) console.error('fetch-game-data: ' + message);
process.exit(0);
