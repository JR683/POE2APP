// DX1a: gem data keeps what the parser used to drop: stat set numbers (Herald of Ice's explosion), extra skills a gem grants
// (Infernal Cry's Combust, Blasphemy's curse aura part), effectiveness-scaled stats, and level numbers a later patch adds.
import { describe, expect, it } from 'vitest';
import { GEM_PARSER, gemsUpToDate, parseActiveLua, parseGemData, parseGemsLua, setLevel, splitRow, trimGems } from './gemDataLib';

const T = (n: number, s: string): string => '\t'.repeat(n) + s;
const gem = (id: string, lines: string[]): string[] => [T(1, `["Metadata/Items/Gems/${id}"] = {`), ...lines.map((l) => T(2, l)), T(1, '},')];
const GEMS = ['return {',
  ...gem('SkillGemInfernalCry', ['name = "Infernal Cry",', 'grantedEffectId = "InfernalCryPlayer",', 'additionalGrantedEffectId1 = "InfernalCryCorpseExplosionPlayer",', 'tags = {', '\twarcry = true,', '},', 'gemType = "Warcry",']),
  ...gem('SkillGemBlasphemy', ['name = "Blasphemy",', 'grantedEffectId = "BlasphemyPlayer",', 'additionalGrantedEffectId1 = "SupportBlasphemyPlayer",', 'tags = {', '\taura = true,', '},', 'gemType = "Buff",']),
  ...gem('SkillGemHeraldOfIce', ['name = "Herald of Ice",', 'grantedEffectId = "HeraldOfIcePlayer",', 'tags = {', '\therald = true,', '},', 'gemType = "Buff",']),
  '}'].join('\n');
interface Set { label: string; stats: string[]; rows: string[]; consts?: string[] }
const set = (s: Set): string[] => [T(3, `label = "${s.label}",`), T(3, 'constantStats = {'), ...(s.consts ?? []).map((c) => T(4, c)), T(3, '},'),
  T(3, 'stats = {'), ...s.stats.map((k) => T(4, `"${k}",`)), T(3, '},'), T(3, 'levels = {'), ...s.rows.map((r, i) => T(4, `[${i + 1}] = { ${r} },`)), T(3, '},')];
function skill(id: string, head: string[], levels: string[], sets: Set[]): string {
  return [`skills["${id}"] = {`, ...head.map((h) => T(1, h)), T(1, 'levels = {'), ...levels.map((r, i) => T(2, `[${i + 1}] = { ${r} },`)), T(1, '},'), T(1, 'statSets = {'),
    ...sets.flatMap((s, i) => [T(2, `[${i + 1}] = {`), ...set(s), T(2, '},')]), T(1, '}'), '}'].join('\n');
}
const HOI = skill('HeraldOfIcePlayer', ['name = "Herald of Ice",', 'skillTypes = { [SkillType.Buff] = true, [SkillType.Herald] = true, },'], ['levelRequirement = 0, spiritReservationFlat = 30, ', 'levelRequirement = 3, spiritReservationFlat = 30, '], [
  { label: 'Buff', stats: ['base_deal_no_damage'], rows: ['actorLevel = 1, ', 'actorLevel = 3.45, '] },
  { label: 'Explosion', stats: ['is_area_damage', 'never_freeze'], rows: ['baseMultiplier = 0.7, actorLevel = 1, ', 'baseMultiplier = 1.44, actorLevel = 3.45, '] }]);
const CRY = skill('InfernalCryPlayer', ['name = "Infernal Cry",', 'skillTypes = { [SkillType.Warcry] = true, },'], ['cooldown = 8, levelRequirement = 0, cost = { Mana = 12, }, ', 'cooldown = 8, levelRequirement = 3, cost = { Mana = 13, }, '], [
  { label: 'Infernal Cry', stats: ['warcry_gain_x_as_fire'], rows: ['30, statInterpolation = { 1, }, actorLevel = 1, ', '32, statInterpolation = { 1, }, actorLevel = 3, '] }]);
const COMBUST = skill('InfernalCryCorpseExplosionPlayer', ['name = "Combust",', 'skillTypes = { [SkillType.Attack] = true, [SkillType.Area] = true, },'], ['critChance = 5, attackTime = 1000, someNewTime = 0.3, levelRequirement = 0, '], [
  { label: 'Combust', stats: ['secondary_min_fire', 'secondary_max_fire', 'is_area_damage'], rows: ['0.8, 1.2, critChance = 7, statInterpolation = { 3, 1, }, actorLevel = 1, '] }]);
const SUPPART = skill('SupportBlasphemyPlayer', ['name = "SupportBlasphemyPlayer",', 'hidden = true,', 'support = true,', 'requireSkillTypes = { SkillType.AppliesCurse, },'], ['levelRequirement = 0, '], [
  { label: 'Blasphemy', stats: [], rows: ['actorLevel = 1, '], consts: ['{ "curse_effect_+%", 0 },'] }]);
const BLAS = skill('BlasphemyPlayer', ['name = "Blasphemy",', 'skillTypes = { [SkillType.Aura] = true, },'], ['levelRequirement = 0, '], [{ label: 'Blasphemy', stats: [], rows: ['actorLevel = 1, '] }]);
const ACT = ['-- Path of Building', HOI, CRY, COMBUST, SUPPART, BLAS].join('\n');
const IN = { gemsText: GEMS, supportTexts: [] as string[], skillTexts: [ACT], commit: 'abc1234', gemsCommit: 'def5678', dataPatch: '0.5.5.10', fetchedAt: '2026-12-11T00:00:00.000Z' };
const G = 'Metadata/Items/Gems/';

describe('DX1a gem parts and stat set numbers', () => {
  it('splits a level row into plain numbers, named numbers and the interpolation list', () => {
    expect(splitRow('1, 11, 50, baseMultiplier = 0.5, critChance = 12, statInterpolation = { 1, 1, 3, }, actorLevel = 1, ')).toEqual({ nums: [1, 11, 50], named: { baseMultiplier: 0.5, critChance: 12 }, interp: [1, 1, 3] });
    expect(splitRow('cooldown = 8, levelRequirement = 3, cost = { Mana = 13, }, ')).toEqual({ nums: [], named: { cooldown: 8 }, interp: [] });
  });
  it('keeps a stat set multiplier (Herald of Ice explosion) and the flags the old parser lost', () => {
    const hoi = parseActiveLua(ACT)[0];
    const boom = hoi.sets[1];
    expect(boom.levels).toEqual({ baseMultiplier: [0.7, 1.44] });
    expect(boom.flags).toEqual(['is_area_damage', 'never_freeze']);
    expect(hoi.sets[0]).not.toHaveProperty('levels');
    expect(setLevel(hoi, boom, 'baseMultiplier')).toEqual([0.7, 1.44]);
    expect(setLevel(hoi, hoi.sets[0], 'baseMultiplier')).toBeUndefined();
  });
  it('marks effectiveness-scaled stats, keeps plain ones plain, and keeps new level numbers', () => {
    const c = parseActiveLua(ACT).find((s) => s.effect === 'InfernalCryCorpseExplosionPlayer')!;
    expect(c.sets[0].stats).toEqual([{ stat: 'secondary_min_fire', values: 0.8, scaled: true }, { stat: 'secondary_max_fire', values: 1.2 }]);
    expect(c.sets[0].levels).toEqual({ critChance: 7 });
    expect(c.levels).toEqual({ critChance: 5, attackTime: 1000, someNewTime: 0.3 });
    const cry = parseActiveLua(ACT).find((s) => s.effect === 'InfernalCryPlayer')!;
    expect(cry.levels).toEqual({ cooldown: 8 });
  });
  it('reads the extra skills a gem grants as parts', () => {
    const g = parseGemsLua(GEMS);
    expect(g.find((x) => x.name === 'Infernal Cry')?.parts).toEqual(['InfernalCryCorpseExplosionPlayer']);
    expect(g.find((x) => x.name === 'Herald of Ice')).not.toHaveProperty('parts');
  });
  it('keeps the part skills and hidden part supports, and the fingerprint covers them', () => {
    const { gems, skills } = trimGems(IN);
    expect(skills.skills.map((s) => s.effect)).toContain('InfernalCryCorpseExplosionPlayer');
    expect(gems.partSupports?.map((s) => s.effect)).toEqual(['SupportBlasphemyPlayer']);
    expect(gems.supports).toEqual([]);
    expect(gems.counts.skills).toBe(4);
    const moved = trimGems({ ...IN, skillTexts: [ACT.replace('0.8, 1.2,', '0.9, 1.2,')] }).gems;
    expect(moved.prints[`${G}SkillGemInfernalCry`]).not.toBe(gems.prints[`${G}SkillGemInfernalCry`]);
    expect(moved.prints[`${G}SkillGemHeraldOfIce`]).toBe(gems.prints[`${G}SkillGemHeraldOfIce`]);
  });
  it('stamps the parser, so a file from the old parser is fetched again once; old files still read', () => {
    const { gems } = trimGems(IN);
    expect([gems.parser, GEM_PARSER >= 2]).toEqual([GEM_PARSER, true]);
    expect(gemsUpToDate(gems, 'abc1234', 'def5678')).toBe(true);
    const old = { ...gems, parser: undefined, partSupports: undefined };
    expect(gemsUpToDate(JSON.parse(JSON.stringify(old)), 'abc1234', 'def5678')).toBe(false);
    expect(parseGemData(JSON.stringify(old))?.gems).toHaveLength(3);
  });
});
