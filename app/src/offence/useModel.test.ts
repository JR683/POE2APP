import { describe, expect, it } from 'vitest';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import type { ActiveEntry, SupportEntry } from '../gemDataLib';
import { rulesFor } from '../gemRulesLib';
import type { GemRules } from '../gemRulesLib';
import { skillHit } from './skillMaths';
import { sumSupports, valueAt, weakest } from './supportMaths';
import { DEFAULT_PACK, enemiesHit, evaluate, skillBaseHit } from './useModel';

const RULES = rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10');
const lv = (at20: number): number[] => Array.from({ length: 20 }, (_, i) => (i === 19 ? at20 : i + 1));
// Real numbers from the 0.5.5.10 data: Ice Nova level 20 does 131 to 196 cold, cast time 1 s.
const ICE_NOVA: ActiveEntry = { effect: 'IceNovaPlayer', name: 'Ice Nova', types: ['Spell', 'Damage', 'Area', 'Cold', 'AreaSpell', 'Nova', 'Cascadable', 'Multicastable'], castTime: 1, levels: {},
  sets: [{ label: 'Ice Nova', flags: ['is_area_damage', 'spell', 'area'], stats: [{ stat: 'spell_minimum_base_cold_damage', values: lv(131) }, { stat: 'spell_maximum_base_cold_damage', values: lv(196) }, { stat: 'base_skill_effect_duration', values: 8000 }] }] };
const SPARK: ActiveEntry = { effect: 'SparkPlayer', name: 'Spark', types: ['Spell', 'Projectile', 'Damage', 'Lightning'], castTime: 0.7, levels: {},
  sets: [{ label: 'Base', flags: ['base_is_projectile', 'spell', 'projectile'], stats: [{ stat: 'spell_minimum_base_lightning_damage', values: 11 }, { stat: 'spell_maximum_base_lightning_damage', values: 216 }, { stat: 'base_number_of_projectiles', values: 9 }] }] };
const sup = (name: string, requires: string[], stats: [string, number | number[]][], flags: string[] = [], excludes: string[] = []): SupportEntry => ({ effect: name, name, family: name, requires, excludes, adds: [], stats: stats.map(([stat, values]) => ({ stat, values })), flags });
const CASCADE = sup('Spell Cascade', ['Cascadable'], [['support_spell_cascade_number_of_cascades_per_side', 1], ['support_spell_cascade_area_of_effect_+%_for_cascade', -20], ['support_spell_cascade_area_of_effect_+%_final', -20], ['support_spell_cascade_damage_+%_final', -30]]);
const ECHO = sup('Spell Echo', ['Cascadable'], [['support_multicast_cast_speed_+%_final', -30], ['support_spell_echo_number_of_echo_cascades', 1], ['echoed_spell_area_of_effect_+%', 40]], [], ['Triggered']);
const CD = sup('Controlled Destruction', ['Damage', 'Spell', 'AND'], [['support_controlled_destruction_spell_damage_+%_final', 25]], ['global_cannot_crit']);
const CHAIN = sup('Chain I', ['Chains', 'Projectile'], [['number_of_chains', 1], ['support_chain_hit_damage_+%_final', -30]]);
const MULTI = sup('Multishot I', ['Projectile', 'ProjectileNumber'], [['number_of_additional_projectiles', 2], ['support_multiple_damage_+%_final', -35], ['support_scattershot_skill_speed_+%_final', -20]]);
const nova = (...s: SupportEntry[]) => evaluate({ skill: ICE_NOVA, level: 20, supports: s.map((support) => ({ support, level: 1 })) }, undefined, RULES);

describe('use model: the Ice Nova example from the plan (O6c)', () => {
  it('Ice Nova alone: 163.5 a hit, 1 hit on one enemy, 3 on a pack of 3, 163.5 and 490.5 a second', () => {
    const r = nova();
    expect(DEFAULT_PACK).toBe(3);
    expect(r.perHit).toBeCloseTo(163.5);
    expect(r.hitsPerUse).toEqual({ one: 1, pack: 3 });
    expect(r.usesPerSecond).toBe(1);
    expect(r.perSecond.one).toBeCloseTo(163.5);
    expect(r.perSecond.pack).toBeCloseTo(490.5);
    expect(r.confidence).toBeNull();
  });
  it('with Controlled Destruction: 204.4 and 613.1, no crit', () => {
    const r = nova(CD);
    expect(r.perSecond.one).toBeCloseTo(204.375);
    expect(r.perSecond.pack).toBeCloseTo(613.125);
    expect(r.noCrit).toBe(true);
    expect(r.confidence).toBe('unverified');
  });
  it('with Spell Cascade: 114.5 a hit, 1 and 9 hits, 114.5 and 1030.1 a second', () => {
    const r = nova(CASCADE);
    expect(r.perHit).toBeCloseTo(114.45);
    expect(r.hitsPerUse).toEqual({ one: 1, pack: 9 });
    expect(r.perSecond.one).toBeCloseTo(114.45);
    expect(r.perSecond.pack).toBeCloseTo(1030.05);
    expect(r.parts.map((p) => [p.label, p.count, p.reach])).toEqual([['Ice Nova', 1, 'area'], ['Extra areas', 2, 'adjacent']]);
    expect(r.notCounted).toEqual([]);
  });
  it('with Spell Echo: 2 and 6 hits, 0.7 casts a second, 228.9 and 686.7 a second', () => {
    const r = nova(ECHO);
    expect(r.repeats).toBe(2);
    expect(r.hitsPerUse).toEqual({ one: 2, pack: 6 });
    expect(r.usesPerSecond).toBeCloseTo(0.7);
    expect(r.perSecond.one).toBeCloseTo(228.9);
    expect(r.perSecond.pack).toBeCloseTo(686.7);
    expect(r.factors.map((f) => [f.source, f.kind])).toEqual([['Spell Echo', 'rate'], ['Spell Echo', 'hits']]);
  });
  it('a support that does not fit is listed and not used', () => {
    const r = nova(CHAIN);
    expect(r.notFitting).toEqual(['Chain I']);
    expect(r.perSecond.pack).toBeCloseTo(490.5);
  });
});

describe('use model: projectiles, chains and what is not counted (O6c)', () => {
  it('extra projectiles hit one enemy once unless all projectiles hit is ticked', () => {
    const base = evaluate({ skill: SPARK, level: 1, supports: [] }, undefined, RULES);
    expect(base.perHit).toBeCloseTo(113.5);
    expect(base.hitsPerUse).toEqual({ one: 1, pack: 3 });
    const all = evaluate({ skill: SPARK, level: 1, supports: [] }, { pack: 3, allProjectilesHit: true }, RULES);
    expect(all.hitsPerUse).toEqual({ one: 9, pack: 27 });
  });
  it('Multishot adds projectiles and less damage; its speed stat has no rule and is listed', () => {
    const r = evaluate({ skill: SPARK, level: 1, supports: [{ support: MULTI, level: 1 }] }, { pack: 5, allProjectilesHit: false }, RULES);
    expect(r.parts[0].count).toBe(11);
    expect(r.perHit).toBeCloseTo(113.5 * 0.65);
    expect(r.hitsPerUse).toEqual({ one: 1, pack: 5 });
    expect(r.notCounted).toEqual([{ source: 'Multishot I', stat: 'support_scattershot_skill_speed_+%_final', reason: 'no gem rule for this stat yet' }]);
  });
  it('chains reach other enemies in a pack only', () => {
    const r = evaluate({ skill: SPARK, level: 1, supports: [{ support: CHAIN, level: 1 }] }, undefined, RULES);
    expect(r.parts[1]).toEqual({ label: 'Chains', source: 'chains', count: 1, damageMult: 1, reach: 'others' });
    expect(r.hitsPerUse).toEqual({ one: 1, pack: 4 });
    expect(r.perHit).toBeCloseTo(113.5 * 0.7);
  });
  it('counts enemies per reach', () => {
    const a = { pack: 4, allProjectilesHit: false };
    expect([enemiesHit('target', 1, a, false), enemiesHit('area', 1, a, false), enemiesHit('adjacent', 2, a, true), enemiesHit('adjacent', 2, a, false), enemiesHit('others', 9, a, false)]).toEqual([1, 4, 0, 8, 3]);
  });
  it('reads support values at the support level', () => {
    expect(valueAt([5, 10, 15], 2)).toBe(10);
    expect(valueAt([5, 10, 15], 9)).toBe(15);
    expect(valueAt(7, 3)).toBe(7);
    const s = sumSupports([{ support: sup('Lv', [], [['support_brutality_physical_damage_+%_final', [20, 25, 30]]]), level: 3 }], ['Attack'], 'attack', RULES);
    expect(s.more.physical).toBeCloseTo(1.3);
    expect(s.more.cold).toBe(1);
    expect(weakest(['confirmed', 'unverified', 'community-tested'])).toBe('unverified');
  });
  it('spell-only rules do nothing for attacks', () => {
    const s = sumSupports([{ support: CD, level: 1 }], ['Damage', 'Spell'], 'attack', RULES);
    expect(s.more.cold).toBe(1);
    expect(skillBaseHit(ICE_NOVA, 20)).toEqual({ cold: 163.5 });
  });
});

describe('use model: weapon attacks keep their O5b numbers (O6c)', () => {
  it('a weapon attack with no supports gives the same hit and DPS as skillHit', () => {
    const entry = { name: 'Strike', part: '', mult: 150, speed: 10, cooldown: 0, weapons: ['Mace'] } as unknown as Parameters<typeof skillHit>[0];
    const w = { damage: { physical: { min: 10, max: 30 }, fire: { min: 4, max: 6 } }, attackRate: 1.5 } as unknown as Parameters<typeof skillHit>[2];
    const h = skillHit(entry, 1, w);
    const byType = Object.fromEntries(Object.entries(h.ranges).map(([t, r]) => [t, (r.min + r.max) / 2]));
    const STRIKE: ActiveEntry = { effect: 'S', name: 'Strike', types: ['Attack', 'Melee'], castTime: null, levels: {}, sets: [{ label: 'S', flags: ['attack'], stats: [] }] };
    const r = evaluate({ skill: STRIKE, level: 1, supports: [], weapon: { byType, rate: h.rate } }, undefined, RULES);
    expect(r.kind).toBe('attack');
    expect(r.perHit).toBeCloseTo(h.avgHit);
    expect(r.perSecond.one).toBeCloseTo(h.dps);
  });
});
