// HIT4: the supports that live in other.lua, a rule for every stat of the supports on Jerry's build, no elemental damage (Brutality),
// elemental penetration (Elemental Penetration) and the supports listed by name as not worked out yet (Concussive Runes, Crater).
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import { GEM_PARSER, gemsUpToDate, parseSupportLua, trimGems } from './gemDataLib';
import type { SupportEntry } from './gemDataLib';
import { checkGemRules, coverage, rulesFor } from './gemRulesLib';
import type { GemRules } from './gemRulesLib';
import { againstEnemy } from './offence/curses';
import type { Enemy } from './offence/enemy';
import { sumSupports } from './offence/supportMaths';
import { evaluate } from './offence/useModel';
import type { ActiveEntry } from './gemDataLib';

const RAW = JSON.parse(rulesRaw) as GemRules;
const RULES = rulesFor(RAW, '0.5.5.10');
const T = '\t';
// The two blocks as they stand in other.lua (description and level rows left out).
const head = (key: string, name: string, req: string, excl: string) => [
  `skills["${key}"] = {`,
  `${T}name = "${name}",`,
  `${T}support = true,`,
  `${T}requireSkillTypes = { ${req} },`,
  `${T}excludeSkillTypes = { ${excl} },`,
];
const tail = (body: string[]) => [`${T}statSets = {`, `${T}${T}[1] = {`, `${T}${T}${T}label = "Support",`, ...body, `${T}${T}},`, `${T}}`, '}'];
const CONC = [
  ...head('SupportConcussiveRunesPlayer', 'Concussive Runes', 'SkillType.Attack, SkillType.CrossbowAmmoSkill,', ''),
  ...tail([`${T}${T}${T}stats = {`, `${T}${T}${T}${T}"support_trigger_pummel_on_heavy_stun",`, `${T}${T}${T}},`]),
].join('\n');
const FIST = [
  ...head('SupportFistOfKalguurPlayer', 'Fist Of Kalguur', 'SkillType.Slam,', 'SkillType.Persistent, SkillType.Triggered,'),
  ...tail([
    `${T}${T}${T}constantStats = {`,
    `${T}${T}${T}${T}{ "runic_boosted_attack_damage_%_gained_as_physical", 20 },`,
    `${T}${T}${T}},`,
    `${T}${T}${T}stats = {`,
    `${T}${T}${T}},`,
  ]),
].join('\n');
function gemLua(n: string, i: number): string {
  const id = `Support${n.replace(/ /g, '')}Player`;
  return `\n${T}["Metadata/Items/Gems/G${i}"] = {\n${T}${T}name = "${n}",\n${T}${T}grantedEffectId = "${id}",\n${T}${T}tags = {\n${T}${T}${T}support = true,\n${T}${T}},\n${T}${T}gemType = "Support",\n${T}},`;
}
const GEMS = ['Concussive Runes', 'Fist Of Kalguur'].map(gemLua).join('') + '\n';
const sup = (name: string, stats: [string, number][], flags: string[] = []): SupportEntry => ({
  effect: name,
  name,
  family: name,
  requires: [],
  excludes: [],
  adds: [],
  flags,
  stats: stats.map(([stat, values]) => ({ stat, values })),
});
const SKILL = { effect: 'X', name: 'X', types: ['Attack', 'Slam'], castTime: 1, levels: {}, sets: [{ label: 'X', flags: [], stats: [] }] } as ActiveEntry;

describe('HIT4: supports in other.lua', () => {
  it('the parser reads their types, flags and numbers', () => {
    const [c] = parseSupportLua('\n' + CONC);
    expect([c.name, c.requires, c.stats, c.flags]).toEqual(['Concussive Runes', ['Attack', 'CrossbowAmmoSkill'], [], ['support_trigger_pummel_on_heavy_stun']]);
    const [f] = parseSupportLua('\n' + FIST);
    expect([f.requires, f.excludes, f.stats]).toEqual([
      ['Slam'],
      ['Persistent', 'Triggered'],
      [{ stat: 'runic_boosted_attack_damage_%_gained_as_physical', values: 20 }],
    ]);
  });
  it('the gem data keeps them, and the saved file of the older parser is fetched again', () => {
    const g = trimGems({
      gemsText: GEMS,
      supportTexts: [''],
      skillTexts: ['\n' + CONC, '\n' + FIST],
      commit: 'c',
      gemsCommit: 'g',
      dataPatch: '0.5.5.10',
      fetchedAt: 't',
    }).gems;
    expect([g.supports.map((s) => s.name), g.counts.supports, GEM_PARSER]).toEqual([['Concussive Runes', 'Fist Of Kalguur'], 2, 4]);
    expect([gemsUpToDate(g, 'c', 'g'), gemsUpToDate({ ...g, parser: 3 }, 'c', 'g')]).toEqual([true, false]);
  });
});

describe('HIT4: a rule for every stat on the build', () => {
  const STATS = [
    'support_hypothermia_hit_damage_freeze_multiplier_+%_final',
    'support_executioner_damage_vs_enemies_on_low_life_+%_final',
    'support_heft_maximum_physical_damage_+%_final',
    'base_penetrate_elemental_resistances_%',
    'support_ancestral_slam_big_hit_max_count',
    'ancestral_slam_interval_duration',
    'slam_aftershock_chance_%',
    'support_more_duration_skill_effect_duration_+%_final',
    'non_skill_base_all_damage_%_to_gain_as_physical',
    'non_skill_base_all_damage_%_to_gain_as_chaos',
    'support_steel_infusion_elemental_damage_+%_final',
    'global_chance_to_blind_on_hit_%',
    'blind_effect_+%',
    'non_skill_base_all_damage_%_to_gain_as_cold',
    'support_demolisher_physical_damage_taken_+%_on_fully_armour_breaking_up_to_20%',
    'support_increased_armour_break_armour_break_amount_+%_final',
    'base_number_of_runic_aftershocks_allowed',
    'runic_boosted_attack_damage_%_gained_as_physical',
    'support_slam_spend_%_supported_skill_cost_as_ward_for_runic_boost',
    'chance_to_trigger_fiery_death_on_ignited_enemy_death_%',
    'support_crater_trigger_fissure_on_landing',
    'support_trigger_pummel_on_heavy_stun',
    'support_inspiration_cost_+%_final',
    'gain_x_rage_on_melee_hit',
    'support_rage_attack_damage_+%_final',
    'support_rage_attack_speed_+%_while_not_at_maximum_rage',
    'support_warcries_explode_ice_crystals',
    'support_warcries_detonate_your_ice_fragments',
    'support_warcries_empower_x_additional_per_5_total_ice_crystals_or_fragments_destroyed',
  ];
  it('the rules file is sound and leaves none of them without a rule', () => {
    expect(checkGemRules(RAW)).toEqual([]);
    const all = sup(
      'All',
      STATS.map((s) => [s, 1] as [string, number]),
      ['deal_no_elemental_damage', 'base_deal_no_chaos_damage'],
    );
    const c = coverage({ dataPatch: '0.5.5.10', gems: [], prints: {}, supports: [all] }, RULES);
    expect(c.unknown).toEqual([]);
  });
  it('a support that is not worked out yet is listed by name, with the reason; nothing else changes', () => {
    const [conc] = parseSupportLua('\n' + CONC);
    const s = sumSupports(
      [
        { support: conc, level: 1 },
        { support: sup('Heft', [['support_heft_maximum_physical_damage_+%_final', 30]]), level: 1 },
      ],
      SKILL.types,
      'attack',
      RULES,
    );
    expect(s.notCounted.map((n) => [n.source, n.stat, n.reason])).toEqual([
      ['Concussive Runes', 'support_trigger_pummel_on_heavy_stun', 'a separate hit: not worked out yet'],
      ['Heft', 'support_heft_maximum_physical_damage_+%_final', 'more maximum physical damage: not worked out yet'],
    ]);
    expect([s.more.physical, s.factors]).toEqual([1, []]);
  });
});

describe('HIT4: no elemental damage and elemental penetration', () => {
  const w = { byType: { physical: 100, cold: 50 }, rate: 1 };
  function run(list: SupportEntry[]) {
    const supports = list.map((support) => ({ support, level: 1 }));
    return evaluate({ skill: SKILL, level: 1, supports, weapon: w }, undefined, RULES);
  }
  const E = {
    preset: 'x',
    label: 'x',
    level: 80,
    res: { fire: 30, cold: 30, lightning: 30, chaos: 0 },
    unique: true,
    power: 1,
    curseEffect: 1,
    takenMore: 0,
    armour: null,
    evasion: null,
  } as Enemy;
  it('Brutality: more physical damage, and no elemental damage', () => {
    const r = run([sup('Brutality', [['support_brutality_physical_damage_+%_final', 30]], ['deal_no_elemental_damage', 'base_deal_no_chaos_damage'])]);
    expect([r.perHit, r.hitByType.cold, r.notCounted]).toEqual([130, 0, []]);
    expect(run([]).perHit).toBe(150);
  });
  it('Elemental Penetration lowers the enemy elemental resistances in the hit against the enemy, not physical', () => {
    const r = run([sup('Elemental Penetration', [['base_penetrate_elemental_resistances_%', 30]])]);
    expect([r.pen, r.perHit]).toEqual([{ fire: 30, cold: 30, lightning: 30 }, 150]);
    const vs = againstEnemy(r, E, []);
    const was = againstEnemy(run([]), E, []);
    expect([vs.byType.cold, was.byType.cold, vs.byType.physical]).toEqual([50, 35, 100]);
  });
});
