import { describe, expect, it } from 'vitest';
import deploy from '../../.github/workflows/deploy.yml?raw';
import fetchScript from '../scripts/fetch-game-data.mjs?raw';
import { GEMS_COMMITS_URL, fingerprint, gemFileUrl, gemsFileUrl, gemsGuardReason, gemsUpToDate, parseActiveLua, parseGemData, parseGemsLua, parseSupportLua, supportFits, trimGems, typesMatch } from './gemDataLib';

const T = (n: number, s: string): string => '\t'.repeat(n) + s;
const gem = (id: string, lines: string[]): string[] => [T(1, `["Metadata/Items/Gems/${id}"] = {`), ...lines.map((l) => T(2, l)), T(1, '},')];
const GEMS = ['return {',
  ...gem('SkillGemIceNova', ['name = "Ice Nova",', 'grantedEffectId = "IceNovaPlayer",', 'tags = {', '\tspell = true,', '\tcold = true,', '},', 'gemType = "Spell",', 'reqInt = 100,', 'Tier = 1,', 'naturalMaxLevel = 20,']),
  ...gem('SupportGemSpellCascade', ['name = "Spell Cascade",', 'grantedEffectId = "SupportSpellCascadePlayer",', 'tags = {', '\tsupport = true,', '},', 'gemType = "Support",', 'Tier = 2,']),
  ...gem('SupportGemChain', ['name = "Chain I",', 'grantedEffectId = "SupportChainPlayer",', 'tags = {', '\tsupport = true,', '},', 'gemType = "Support",', 'weaponRequirements = "Bow, Spear",']),
  ...gem('SupportGemChain', ['name = "Chain I copy",', 'grantedEffectId = "SupportChainPlayer",']),
  '}'].join('\n');
interface Set { label: string; consts: [string, number][]; stats: string[]; rows: string[]; flags?: string[] }
const set = (s: Set): string[] => [T(3, `label = "${s.label}",`), T(3, 'baseFlags = {'), ...(s.flags ?? []).map((f) => T(4, `${f} = true,`)), T(3, '},'), T(3, 'constantStats = {'), ...s.consts.map(([k, v]) => T(4, `{ "${k}", ${v} },`)), T(3, '},'),
  T(3, 'stats = {'), ...s.stats.map((k) => T(4, `"${k}",`)), T(3, '},'), T(3, 'levels = {'), ...s.rows.map((r, i) => T(4, `[${i + 1}] = { ${r} },`)), T(3, '},')];
function skill(id: string, head: string[], levels: string[], sets: Set[]): string {
  return [`skills["${id}"] = {`, ...head.map((h) => T(1, h)), T(1, 'levels = {'), ...levels.map((r, i) => T(2, `[${i + 1}] = { ${r} },`)), T(1, '},'), T(1, 'statSets = {'),
    ...sets.flatMap((s, i) => [T(2, `[${i + 1}] = {`), ...set(s), T(2, '},')]), T(1, '}'), '}'].join('\n');
}
const SUP = ['-- Path of Building', skill('SupportSpellCascadePlayer', ['name = "Spell Cascade",', 'support = true,', 'requireSkillTypes = { SkillType.Cascadable, },', 'excludeSkillTypes = { },', 'gemFamily = { "SpellCascade",},'], ['levelRequirement = 0, '],
  [{ label: 'Spell Cascade', consts: [['support_spell_cascade_number_of_cascades_per_side', 1], ['support_spell_cascade_damage_+%_final', -30]], stats: [], rows: ['actorLevel = 1, '] }]),
  skill('SupportChainPlayer', ['name = "Chain I",', 'support = true,', 'requireSkillTypes = { SkillType.Chains, SkillType.Projectile, },', 'excludeSkillTypes = { SkillType.CannotChain, },', 'addSkillTypes = { SkillType.Duration, },'], ['manaMultiplier = 10, '],
    [{ label: 'Chain I', consts: [['number_of_chains', 1]], stats: ['support_chain_hit_damage_+%_final', 'never_ignite'], rows: ['-30, statInterpolation = { 1, }, actorLevel = 1, ', '-25, statInterpolation = { 1, }, actorLevel = 3, '] }]),
  skill('NotASupportPlayer', ['name = "Plain",'], ['critChance = 5, '], [])].join('\n');
const ACT = ['-- Path of Building', skill('IceNovaPlayer', ['name = "Ice Nova",', 'skillTypes = { [SkillType.Spell] = true, [SkillType.Cascadable] = true, [SkillType.Cold] = true, },', 'castTime = 1,'], ['critChance = 12, levelRequirement = 0, ', 'critChance = 12, levelRequirement = 3, '],
  [{ label: 'Ice Nova', flags: ['spell', 'area'], consts: [['active_skill_base_area_of_effect_radius', 20]], stats: ['spell_minimum_base_cold_damage', 'spell_maximum_base_cold_damage', 'is_area_damage'], rows: ['6, 8, statInterpolation = { 1, 1, }, actorLevel = 1, ', '131, 196, statInterpolation = { 1, 1, }, actorLevel = 97, '] },
    { label: 'Second', consts: [], stats: ['base_number_of_projectiles'], rows: ['3, statInterpolation = { 1, }, actorLevel = 1, ', '3, statInterpolation = { 1, }, actorLevel = 97, '] }])].join('\n');
const IN = { gemsText: GEMS, supportTexts: [SUP], skillTexts: [ACT], commit: 'abc1234', gemsCommit: 'def5678', dataPatch: '0.5.5.10', fetchedAt: '2026-12-10T00:00:00.000Z' };

describe('O6a gem data', () => {
  it('reads the gem list: names, effects, tags, needs and weapons', () => {
    const g = parseGemsLua(GEMS);
    expect(g[0]).toEqual({ id: 'Metadata/Items/Gems/SkillGemIceNova', name: 'Ice Nova', effect: 'IceNovaPlayer', support: false, gemType: 'Spell', tags: ['spell', 'cold'], tier: 1, req: [0, 0, 100], maxLevel: 20, weapons: [] });
    expect([g[1].support, g[2].weapons]).toEqual([true, ['Bow', 'Spear']]);
  });
  it('reads supports: what they fit, constant and per-level numbers, flags; skips other entries', () => {
    const s = parseSupportLua(SUP);
    expect(s.map((x) => x.name)).toEqual(['Spell Cascade', 'Chain I']);
    expect(s[0]).toMatchObject({ family: 'SpellCascade', requires: ['Cascadable'], excludes: [], stats: [{ stat: 'support_spell_cascade_number_of_cascades_per_side', values: 1 }, { stat: 'support_spell_cascade_damage_+%_final', values: -30 }] });
    expect(s[1]).toMatchObject({ family: 'Chain I', requires: ['Chains', 'Projectile'], excludes: ['CannotChain'], adds: ['Duration'], flags: ['never_ignite'] });
    expect(s[1].stats).toEqual([{ stat: 'number_of_chains', values: 1 }, { stat: 'support_chain_hit_damage_+%_final', values: [-30, -25] }]);
  });
  it('reads active skills: types, cast time, level numbers and every stat set', () => {
    const a = parseActiveLua(ACT);
    expect(a[0]).toMatchObject({ effect: 'IceNovaPlayer', types: ['Spell', 'Cascadable', 'Cold'], castTime: 1, levels: { critChance: 12 } });
    expect(a[0].sets[0].stats).toContainEqual({ stat: 'spell_maximum_base_cold_damage', values: [8, 196] });
    expect(a[0].sets[0].flags).toEqual(['is_area_damage', 'spell', 'area']);
    expect(a[0].sets[1]).toEqual({ label: 'Second', flags: [], stats: [{ stat: 'base_number_of_projectiles', values: 3 }] });
  });
  it('matches skill type lists with AND, OR and NOT, and checks what a support fits', () => {
    expect([typesMatch([], ['Spell']), typesMatch(['Attack', 'Bow', 'AND'], ['Attack']), typesMatch(['Attack', 'Bow', 'AND'], ['Attack', 'Bow']), typesMatch(['Spell', 'NOT'], ['Attack'])]).toEqual([true, false, true, true]);
    const [cascade, chain] = parseSupportLua(SUP);
    expect([supportFits(cascade, ['Spell', 'Cascadable']), supportFits(chain, ['Spell', 'Cascadable']), supportFits(chain, ['Projectile']), supportFits(chain, ['Projectile', 'CannotChain'])]).toEqual([true, false, true, false]);
  });
  it('trims to gems.json and gem-skills.json with a stamp and one fingerprint per gem, and reads them back', () => {
    const { gems, skills } = trimGems(IN);
    expect(gems.counts).toEqual({ gems: 3, supports: 2, skills: 1 });
    expect([gems.dataPatch, gems.commit, gems.gemsCommit, skills.fingerprint]).toEqual(['0.5.5.10', 'abc1234', 'def5678', gems.fingerprint]);
    expect(Object.keys(gems.prints).sort()).toEqual(gems.gems.map((g) => g.id).sort());
    const moved = trimGems({ ...IN, supportTexts: [SUP.replace('-30 }', '-35 }')] }).gems;
    expect(moved.prints['Metadata/Items/Gems/SupportGemSpellCascade']).not.toBe(gems.prints['Metadata/Items/Gems/SupportGemSpellCascade']);
    expect(fingerprint({ a: 1, b: 2 })).toBe(fingerprint({ b: 2, a: 1 }));
    expect(parseGemData(JSON.stringify(gems))).toEqual(gems);
    expect([parseGemData('nope'), parseGemData('{"schema":2}')]).toEqual([null, null]);
  });
  it('guards against an empty or much shorter list and knows when it is up to date', () => {
    expect(gemsGuardReason(null, 0)).toContain('no gems');
    expect(gemsGuardReason(100, 79)).toContain('20%');
    expect([gemsGuardReason(100, 80), gemsGuardReason(null, 3)]).toEqual([null, null]);
    const { gems } = trimGems(IN);
    expect([gemsUpToDate(gems, 'abc1234', 'def5678'), gemsUpToDate(gems, 'abc1234', 'new'), gemsUpToDate(null, 'a', 'b')]).toEqual([true, false, false]);
  });
  it('is wired into the update script and the hourly deploy', () => {
    expect(gemsFileUrl()).toMatch(/^https:\/\/raw\.githubusercontent\.com\/PathOfBuildingCommunity\/PathOfBuilding-PoE2\/.+\/Data\/Gems\.lua$/);
    expect([GEMS_COMMITS_URL.includes('api.github.com'), gemFileUrl('sup_int').endsWith('/Data/Skills/sup_int.lua')]).toEqual([true, true]);
    for (const s of ['gemDataLib.ts', 'async function updateGems(', 'await updateGems(', "'gems.json'", "'gem-skills.json'", "'gems.prev.json'"]) expect(fetchScript).toContain(s);
    for (const s of ['game/gems.json', 'game/gem-skills.json']) expect(deploy).toContain(s);
  });
});
