import { describe, expect, it } from 'vitest';
import fetchScript from '../scripts/fetch-game-data.mjs?raw';
import { itemSkillsGuardReason, parseItemSkills, parseSkills, skillsUpToDate, trimSkills } from './skillDataLib';

const T = (n: number, s: string): string => '\t'.repeat(n) + s;
interface Fix { id: string; name: string; types: string[]; from?: number; fromItem?: boolean; cast?: number; top: string[]; weapons?: string[]; consts?: string[]; stats?: string[]; rows?: string[] }
// A skill the way Path of Building's files write it (tab indents, one row per level), with the optional parts these skills have.
function skill(f: Fix): string {
  return [
    `skills["${f.id}"] = {`, T(1, `name = "${f.name}",`), T(1, `baseTypeName = "${f.name}",`), ...(f.fromItem === false ? [] : [T(1, 'fromItem = true,')]),
    T(1, `skillTypes = { ${f.types.map((t) => `[SkillType.${t}] = true`).join(', ')}, },`), ...(f.cast === undefined ? [] : [T(1, `castTime = ${f.cast},`)]),
    ...(f.weapons ? [T(1, 'weaponTypes = {'), ...f.weapons.map((w) => T(2, `["${w}"] = true,`)), T(1, '},')] : []),
    T(1, 'levels = {'), ...f.top.map((r, i) => T(2, `[${(f.from ?? 1) + i}] = { ${r}, cost = { Mana = 0, }, },`)), T(1, '},'),
    T(1, 'statSets = {'), T(2, '[1] = {'), T(3, `label = "${f.name}",`), T(3, 'constantStats = {'), ...(f.consts ?? []).map((c) => T(4, `{ ${c} },`)), T(3, '},'),
    T(3, 'stats = {'), ...(f.stats ?? []).map((s) => T(4, `"${s}",`)), T(3, '},'),
    T(3, 'levels = {'), ...(f.rows ?? f.top.map(() => 'actorLevel = 1')).map((r, i) => T(4, `[${i + 1}] = { ${r}, },`)), T(3, '},'), T(2, '},'), T(1, '},'), '}',
  ].join('\n');
}
const FILE = ['-- Path of Building',
  skill({ id: 'HarbPlayer', name: 'Harbinger Test', types: ['Buff', 'Persistent', 'Damage'], cast: 0, top: ['levelRequirement = 0', 'levelRequirement = 3', 'levelRequirement = 6'],
    consts: ['"active_skill_base_area_of_effect_radius", 20', '"harbinger_damage_+%_final_per_power", 5'], stats: ['secondary_minimum_base_physical_damage', 'secondary_maximum_base_physical_damage', 'is_area_damage'],
    rows: ['9, 14, statInterpolation = { 1, 1, }, actorLevel = 1', '13, 19, statInterpolation = { 1, 1, }, actorLevel = 3.45', '17, 26, statInterpolation = { 1, 1, }, actorLevel = 6.76'] }),
  skill({ id: 'SoarPlayer', name: 'Soaring Test', types: ['Cooldown', 'Attack', 'Projectile', 'RequiresShield', 'Cold'], cast: 1,
    top: ['attackTime = 1000, baseMultiplier = 0.5, cooldown = 4, critChance = 10, storedUses = 1', 'attackTime = 1000, baseMultiplier = 0.55, cooldown = 4, critChance = 10, storedUses = 1', 'attackTime = 1000, baseMultiplier = 0.6, cooldown = 4, critChance = 10, storedUses = 1'],
    consts: ['"projectile_base_number_of_targets_to_pierce", 3', '"movement_speed_+%_final_while_performing_action", -70', '"active_skill_base_physical_damage_%_to_convert_to_cold", 50'],
    stats: ['off_hand_weapon_minimum_physical_damage', 'off_hand_weapon_maximum_physical_damage', 'off_hand_minimum_added_physical_damage_per_15_shield_armour', 'off_hand_maximum_added_physical_damage_per_15_shield_armour', 'base_is_projectile'],
    rows: ['2, 5, 6, 10, statInterpolation = { 1, 1, 1, 1, }, actorLevel = 1', '4, 9, 6, 10, statInterpolation = { 1, 1, 1, 1, }, actorLevel = 3.4', '6, 14, 6, 10, statInterpolation = { 1, 1, 1, 1, }, actorLevel = 6.7'] }),
  skill({ id: 'RaisePlayer', name: 'Raise Test', types: ['Channel', 'RequiresShield', 'Attack', 'ActiveBlock'], cast: 1, top: ['attackTime = 550, baseMultiplier = 0.8, critChance = 5, levelRequirement = 0'],
    consts: ['"active_skill_hit_damage_stun_multiplier_+%_final", 600', '"base_minimum_channel_time_ms", 250'], stats: ['global_always_hit', 'is_area_damage'] }),
  skill({ id: 'MacePlayer', name: 'Mace Test', types: ['Attack', 'Melee'], weapons: ['One Hand Mace'], top: ['baseMultiplier = 1.5', 'baseMultiplier = 2'] }),
  skill({ id: 'GemPlayer', name: 'A Gem Skill', fromItem: false, types: ['Spell', 'Fire'], top: ['levelRequirement = 0'] })].join('\n');

describe('P10c skills that items grant', () => {
  it('reads every fromItem skill with what the file says and no gem skills', () => {
    const s = parseItemSkills(FILE);
    expect(s.map((x) => [x.name, x.kind])).toEqual([['Harbinger Test', 'buff'], ['Soaring Test', 'attack'], ['Raise Test', 'block'], ['Mace Test', 'attack']]);
    expect(s[0]).toEqual({
      name: 'Harbinger Test', kind: 'buff', types: ['Buff', 'Persistent', 'Damage'], label: 'Harbinger Test', castTime: 0, attackTime: null, mult: null, cooldown: null, crit: null, uses: null,
      constants: [{ stat: 'harbinger_damage_+%_final_per_power', value: 5 }],
      stats: [{ stat: 'secondary_minimum_base_physical_damage', values: [9, 13, 17] }, { stat: 'secondary_maximum_base_physical_damage', values: [14, 19, 26] }],
    });
  });
  it('keeps a skill that has its own attack time, multiplier, cooldown and crit chance, collapsing numbers that never change', () => {
    const s = parseItemSkills(FILE)[1];
    expect([s.attackTime, s.mult, s.cooldown, s.crit, s.uses, s.castTime]).toEqual([1000, [0.5, 0.55, 0.6], 4, 10, 1, 1]);
    expect(s.constants).toEqual([{ stat: 'projectile_base_number_of_targets_to_pierce', value: 3 }, { stat: 'active_skill_base_physical_damage_%_to_convert_to_cold', value: 50 }]);
    expect(s.stats).toEqual([
      { stat: 'off_hand_weapon_minimum_physical_damage', values: [2, 4, 6] }, { stat: 'off_hand_weapon_maximum_physical_damage', values: [5, 9, 14] },
      { stat: 'off_hand_minimum_added_physical_damage_per_15_shield_armour', values: 6 }, { stat: 'off_hand_maximum_added_physical_damage_per_15_shield_armour', values: 10 },
    ]);
  });
  it('calls a block skill a block skill even though it is also an Attack, and keeps a one-level skill as plain numbers', () => {
    const r = parseItemSkills(FILE)[2];
    expect([r.kind, r.attackTime, r.mult, r.crit, r.cooldown, r.uses, r.stats]).toEqual(['block', 550, 0.8, 5, null, null, []]);
    expect(r.constants).toEqual([{ stat: 'active_skill_hit_damage_stun_multiplier_+%_final', value: 600 }]);
  });
  it('keeps a skill whose file lists only one high level as a single set of numbers', () => {
    const s = parseItemSkills('-- x\n' + skill({ id: 'OnePlayer', name: 'One Level', types: ['Spell', 'Buff'], from: 20, top: ['cooldown = 4, storedUses = 1'] }))[0];
    expect([s.cooldown, s.uses, s.mult]).toEqual([4, 1, null]);
  });
  it('puts only what the weapon engine cannot already do in itemSkills, sorted, the first name winning', () => {
    const d = trimSkills([FILE, FILE.replace('baseMultiplier = 0.5,', 'baseMultiplier = 9,')], 'abc1234');
    expect(d.skills.map((x) => x.name)).toEqual(['Mace Test']);
    expect(d.itemSkills?.map((x) => x.name)).toEqual(['Harbinger Test', 'Raise Test', 'Soaring Test']);
    expect(d.itemSkills?.[2].mult).toEqual([0.5, 0.55, 0.6]);
  });
  it('is read back from the saved file, an older file still loads without the list, and a bad entry is dropped, not the file', () => {
    const d = trimSkills([FILE], 'abc1234');
    expect(parseSkills(JSON.stringify(d))).toEqual(d);
    const { itemSkills: _gone, ...old } = d;
    expect(parseSkills(JSON.stringify(old))).not.toHaveProperty('itemSkills');
    expect(parseSkills(JSON.stringify({ ...d, itemSkills: 'x' }))).not.toHaveProperty('itemSkills');
    const odd = parseSkills(JSON.stringify({ ...d, itemSkills: [...(d.itemSkills ?? []), { name: 'No kind' }, { name: 'Bad kind', kind: 'wat' }, null, { ...d.itemSkills?.[0], mult: 'x', stats: [{ stat: 'a', values: 'x' }, { stat: 'b', values: [1] }] }] }));
    expect(odd?.itemSkills).toHaveLength(4);
    expect(odd?.itemSkills?.[3]).toMatchObject({ name: 'Harbinger Test', mult: null, stats: [{ stat: 'b', values: [1] }] });
    expect(odd?.skills).toHaveLength(1);
  });
  it('reads the file again when the saved copy has no item skills yet, and refuses a list that shrank a lot', () => {
    const d = trimSkills([FILE], 'abc1234');
    expect([skillsUpToDate(d, 'abc1234'), skillsUpToDate(d, 'other00'), skillsUpToDate(d, null), skillsUpToDate(null, 'abc1234')]).toEqual([true, false, false, false]);
    expect(skillsUpToDate({ ...d, itemSkills: undefined }, 'abc1234')).toBe(false);
    expect([itemSkillsGuardReason(null, 0), itemSkillsGuardReason(0, 0), itemSkillsGuardReason(10, 8)]).toEqual([null, null, null]);
    expect(itemSkillsGuardReason(10, 7)).toContain('20%');
  });
  it('is wired into the update script, which still makes no new network call', () => {
    for (const s of ['skillsUpToDate(saved, commit)', 'itemSkillsGuardReason(', 'data.itemSkills']) expect(fetchScript).toContain(s);
    expect(fetchScript.match(/skillFileUrl\(/g)).toHaveLength(1);
  });
});
