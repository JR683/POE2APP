// DX1b: minion types, minion skills and game tables from Path of Building 2's files.
import { describe, expect, it } from 'vitest';
import deploy from '../../.github/workflows/deploy.yml?raw';
import fetchScript from '../scripts/fetch-game-data.mjs?raw';
import sw from '../vite-plugin-release.ts?raw';
import { parseActiveLua } from './gemDataLib';
import { MINION_PARSER, atLevel, constantsGuardReason, minionLevel, minionsGuardReason, minionsUpToDate, parseConstants, parseMinionData, parseMinionsLua, parseMiscLua, sizeGuardReason, trimMinions } from './minionDataLib';

const minion = (id: string, name: string, extra: string[]): string => [`minions["${id}"] = {`, `\tname = "${name}",`, ...extra.map((l) => '\t' + l), '}'].join('\n');
const MINIONS = ['return function(mod, flag)', 'local minions = {}',
  minion('RaisedSkeletonWarriors', 'Skeletal Warrior', ['monsterTags = { "bones", "melee", },', 'life = 0.88,', 'armour = 0.5,', 'coldResist = 10,', 'damage = 0.7,', 'damageSpread = 0.3,', 'attackTime = 1,', 'critChance = 5,',
    'weaponType1 = "One Hand Sword",', 'weaponType2 = "Shield",', 'limit = "ActiveSkeletonLimit",', 'baseMovementSpeed = 42,', 'spectreReservation = 50,',
    'skillList = {', '\t"MinionMeleeStep",', '},', 'modList = {', '\t-- set_item_drop_slots [set_item_drop_slots = 0]', '\tmod("BlockChance", "BASE", 30, 0, 0), -- block', '},']),
  minion('SummonedRagingSpirit', 'Raging Spirit', ['monsterTags = { "construct", },', 'life = 0.25,', 'damage = 0.7,', 'damageSpread = 0.2,', 'attackTime = 1,', 'skillList = {', '},', 'modList = {', '\tmod("Speed", "MORE", 40, 1, 0), -- fast', '},'])].join('\n');
const SKILLS = ['return function(skills, mod, flag, skill)', 'skills["BoneshatterBruteMinion"] = {', '\tname = "Bonebreaker",', '\tskillTypes = { [SkillType.Attack] = true, [SkillType.Melee] = true, },', '\tcastTime = 1,',
  '\tlevels = {', '\t\t[1] = { attackSpeedMultiplier = 20, baseMultiplier = 1.8, cooldown = 4, levelRequirement = 0, storedUses = 1, },', '\t}', '\tstatSets = {', '\t}', '}'].join('\n');
const MISC = ['local data = {}', `data.monsterAllyDamageTable = { ${[...Array(39).fill(1), 204.04].join(', ')} }`, 'data.monsterAllyLifeTable = { 51, 83, 116, }', `data.minionLevelTable = { ${Array.from({ length: 40 }, (_, i) => 2 * (i + 1)).join(', ')} }`,
  'data.monsterDamageTable = { 9.1599998474121, 10.260000228882, }', 'data.gameConstants = {', '\t["IgniteChanceMultiplier"] = 20,', '\t["BaseFlammabilityDuration"] = 8,', '\t["Note"] = "text",', '}',
  'data.monsterConstants = {', '\t["base_heavy_stun_duration_ms"] = 2000,', '}', 'data.playerMinionIntrinsicStats = {', '\t["global_always_hit"] = 1,', '}'].join('\n');
const IN = { minionsText: MINIONS, skillText: SKILLS, miscText: MISC, commit: 'abc1234', dataPatch: '0.5.5.10', fetchedAt: '2026-12-11T00:00:00.000Z' };

describe('DX1b minion data', () => {
  it('reads minion types: numbers, weapons, limit, skills and the plain number mods', () => {
    const [warrior, spirit] = parseMinionsLua(MINIONS);
    expect([warrior.id, warrior.name, warrior.life, warrior.damage, warrior.spread, warrior.time, warrior.crit, warrior.move]).toEqual(['RaisedSkeletonWarriors', 'Skeletal Warrior', 0.88, 0.7, 0.3, 1, 5, 42]);
    expect([warrior.weapons, warrior.limit, warrior.skills, warrior.res, warrior.armour, warrior.spectre, warrior.tags]).toEqual([['One Hand Sword', 'Shield'], 'ActiveSkeletonLimit', ['MinionMeleeStep'], [0, 10, 0, 0], 0.5, 50, ['bones', 'melee']]);
    expect(warrior.mods).toEqual([['BlockChance', 'BASE', 30]]);
    expect([spirit.mods, spirit.skills, spirit.limit, 'armour' in spirit]).toEqual([[['Speed', 'MORE', 40]], [], undefined, false]);
  });
  it('reads the game tables and constants, and finds the minion level and the ally damage for a gem level', () => {
    const c = { ...parseMiscLua(MISC), ...trimMinions(IN).constants };
    expect(c.tables.monsterDamage).toEqual([9.16, 10.26]);
    expect([c.game, c.monster, c.playerMinion]).toEqual([{ IgniteChanceMultiplier: 20, BaseFlammabilityDuration: 8 }, { base_heavy_stun_duration_ms: 2000 }, { global_always_hit: 1 }]);
    expect([minionLevel(c, 20), atLevel(c.tables.allyDamage, minionLevel(c, 20)), atLevel(c.tables.allyLife, 99), atLevel(c.tables.allyLife, 0)]).toEqual([40, 204.04, 116, 51]);
    expect(atLevel(c.tables.allyDamage, 40) * parseMinionsLua(MINIONS)[0].damage).toBeCloseTo(142.83, 2);
  });
  it('trims to minions.json and constants.json with a stamp and a fingerprint, and reads them back', () => {
    const { minions, constants } = trimMinions(IN);
    expect([minions.counts, minions.commit, minions.parser, constants.parser, minions.skills.map((s) => s.effect)]).toEqual([{ minions: 2, skills: 1 }, 'abc1234', MINION_PARSER, MINION_PARSER, ['BoneshatterBruteMinion']]);
    expect(minions.skills[0].levels).toEqual({ attackSpeedMultiplier: 20, baseMultiplier: 1.8, cooldown: 4, storedUses: 1 });
    expect(trimMinions({ ...IN, skillText: SKILLS.replace('1.8', '1.9') }).minions.fingerprint).not.toBe(minions.fingerprint);
    expect([parseMinionData(JSON.stringify(minions)), parseConstants(JSON.stringify(constants))]).toEqual([minions, constants]);
    expect([minionsUpToDate(minions, constants, 'abc1234', '0.5.5.10'), minionsUpToDate(minions, constants, 'new', '0.5.5.10')]).toEqual([true, false]);
  });
  it('refuses an empty or much smaller result, or a file over the size limit', () => {
    const { constants } = trimMinions(IN);
    expect([minionsGuardReason(null, 0), minionsGuardReason(100, 79), minionsGuardReason(100, 80), minionsGuardReason(null, 3)]).toEqual(['no minion types were found in Minions.lua', expect.stringContaining('20%'), null, null]);
    expect([constantsGuardReason(null, constants), constantsGuardReason(null, { tables: {}, game: {} }), constantsGuardReason({ ...constants, game: { a: 1, b: 1, c: 1 } }, constants)]).toEqual([null, expect.stringContaining('Misc.lua'), expect.stringContaining('20%')]);
    expect([sizeGuardReason('minions.json', 100, 150), sizeGuardReason('minions.json', 200, 150)]).toEqual([null, expect.stringContaining('over the 150 limit')]);
  });
  it('keeps the minion types a gem summons, and is wired into the update script, the hourly deploy and the service worker skip', () => {
    const lua = ['-- Path of Building', 'skills["RaisedSkeletonsPlayer"] = {', '\tname = "Raise Skeletons",', '\tminionList = {', '\t\t"RaisedSkeletonWarriors",', '\t\t"RaisedSkeletonSniper",', '\t},', '}', 'skills["IceNovaPlayer"] = {', '\tname = "Ice Nova",', '\tminionList = {', '\t},', '}'].join('\n');
    expect(parseActiveLua(lua).map((s) => s.minions)).toEqual([['RaisedSkeletonWarriors', 'RaisedSkeletonSniper'], undefined]);
    for (const s of ['minionDataLib.ts', 'async function updateMinions(', 'await updateMinions(', "'minions.json'", "'constants.json'", 'gzipSync']) expect(fetchScript).toContain(s);
    for (const s of ['game/minions.json', 'game/constants.json']) expect(deploy).toContain(s);
    expect(sw).toContain("url.pathname.includes('/game/')");
  });
});
