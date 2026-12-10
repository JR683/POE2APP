import { describe, expect, it } from 'vitest';
import deploy from '../../.github/workflows/deploy.yml?raw';
import fetchScript from '../scripts/fetch-game-data.mjs?raw';
import { SKILL_COMMITS_URL, levelValue, parseSkillCommit, parseSkillLua, parseSkills, skillFileUrl, skillsGuardReason, trimSkills } from './skillDataLib';

const T = (n: number, s: string): string => '\t'.repeat(n) + s;
interface Fix { id: string; name: string; types: string[]; weapons?: string[]; rows: string[]; partRows?: string[] }
// A skill the way Path of Building's files write it: tab indents, one row per level, first hit part under statSets.
function skill(f: Fix): string {
  const part = f.partRows ?? f.rows.map(() => 'actorLevel = 1');
  return [
    `skills["${f.id}"] = {`, T(1, `name = "${f.name}",`), T(1, `skillTypes = { ${f.types.map((t) => `[SkillType.${t}] = true`).join(', ')}, },`),
    ...(f.weapons ? [T(1, 'weaponTypes = {'), ...f.weapons.map((w) => T(2, `["${w}"] = true,`)), T(1, '},')] : []),
    T(1, 'levels = {'), ...f.rows.map((r, i) => T(2, `[${i + 1}] = { ${r}, cost = { Mana = 9, }, },`)), T(1, '},'),
    T(1, 'statSets = {'), T(2, '[1] = {'), T(3, `label = "${f.name} hit",`), T(3, 'constantStats = {'), T(4, '{ "x", 1 },'), T(3, '},'),
    T(3, 'levels = {'), ...part.map((r, i) => T(4, `[${i + 1}] = { ${r}, },`)), T(3, '},'), T(2, '},'), T(1, '},'), '}',
  ].join('\n');
}
const MACE = ['One Hand Mace', 'Two Hand Mace'];
const FILE = ['-- Path of Building', skill({ id: 'SlamPlayer', name: 'Slam Test', types: ['Attack', 'Melee'], weapons: MACE, rows: ['attackSpeedMultiplier = -30, baseMultiplier = 1.5, cooldown = 8, storedUses = 2', 'attackSpeedMultiplier = -30, baseMultiplier = 2, cooldown = 8, storedUses = 2', 'attackSpeedMultiplier = -30, baseMultiplier = 2.5, cooldown = 8, storedUses = 2'] }),
  skill({ id: 'PartPlayer', name: 'Part Override', types: ['Attack'], weapons: ['Bow'], rows: ['baseMultiplier = 1', 'baseMultiplier = 1'], partRows: ['baseMultiplier = 3', 'baseMultiplier = 3.5'] }),
  skill({ id: 'FlatPlayer', name: 'Flat Mult', types: ['Attack'], weapons: ['Spear', 'None'], rows: ['levelRequirement = 0', 'levelRequirement = 3'] }),
  skill({ id: 'SpellPlayer', name: 'A Spell', types: ['Spell'], weapons: MACE, rows: ['baseMultiplier = 1'] }),
  skill({ id: 'TrigPlayer', name: 'Triggered One', types: ['Attack', 'Triggered'], weapons: MACE, rows: ['baseMultiplier = 1'] }),
  skill({ id: 'OwnPlayer', name: 'Own Attack Time', types: ['Attack'], weapons: MACE, rows: ['attackTime = 750, baseMultiplier = 1'] }),
  skill({ id: 'NoWpnPlayer', name: 'No Weapon', types: ['Attack'], rows: ['baseMultiplier = 1'] })].join('\n');

describe('O5a skill data', () => {
  it('reads weapon attacks, the first hit part, and drops what it cannot work out', () => {
    const s = parseSkillLua(FILE);
    expect(s.map((x) => x.name)).toEqual(['Slam Test', 'Part Override', 'Flat Mult']);
    expect(s[0]).toEqual({ name: 'Slam Test', part: 'Slam Test hit', weapons: MACE, mult: [1.5, 2, 2.5], speed: -30, cooldown: 8, uses: 2 });
    expect(s[1].mult).toEqual([3, 3.5]);
    expect(s[2]).toMatchObject({ weapons: ['Spear'], mult: 1, speed: 0, cooldown: 0, uses: 1 });
  });
  it('picks a level number, clamped to the table', () => {
    expect([levelValue([1.5, 2, 2.5], 0), levelValue([1.5, 2, 2.5], 2), levelValue([1.5, 2, 2.5], 99), levelValue(5, 3)]).toEqual([1.5, 2, 2.5, 5]);
  });
  it('trims several files into one sorted list, first name wins, and reads it back', () => {
    const d = trimSkills([FILE, FILE.replace('baseMultiplier = 2.5', 'baseMultiplier = 9')], 'abc1234');
    expect(d.skills.map((x) => x.name)).toEqual(['Flat Mult', 'Part Override', 'Slam Test']);
    expect(d.commit).toBe('abc1234');
    expect(parseSkills(JSON.stringify(d))).toEqual(d);
    expect(parseSkills('not json')).toBeNull();
    expect(parseSkills(JSON.stringify({ schema: 2, skills: [] }))).toBeNull();
    expect(parseSkills(JSON.stringify({ ...d, skills: [...d.skills, { name: 'Bad' }] }))?.skills).toHaveLength(3);
  });
  it('reads the newest commit and refuses an empty or much smaller list', () => {
    expect(parseSkillCommit([{ sha: 'abc1234' }])).toBe('abc1234');
    expect([parseSkillCommit([]), parseSkillCommit([{ sha: 'zz' }]), parseSkillCommit({})]).toEqual([null, null, null]);
    expect(skillsGuardReason(null, 0)).toContain('no skills');
    expect(skillsGuardReason(100, 79)).toContain('20%');
    expect([skillsGuardReason(100, 80), skillsGuardReason(null, 5)]).toEqual([null, null]);
  });
  it('is wired into the update script and the hourly deploy, and the page only asks for our own copy', () => {
    expect(skillFileUrl('other')).toMatch(/^https:\/\/raw\.githubusercontent\.com\/PathOfBuildingCommunity\/PathOfBuilding-PoE2\/.+\/other\.lua$/);
    expect(SKILL_COMMITS_URL).toContain('api.github.com');
    for (const s of ['skillDataLib.ts', 'async function updateSkills()', 'await updateSkills()', "'skills.json'"]) expect(fetchScript).toContain(s);
    expect(deploy).toContain('game/skills.json');
  });
});
