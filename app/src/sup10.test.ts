// SUP10: 1.0 support gems from the Path of Building (PoE2) dev data, and the rule file checks (schema and vectors).
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import type { ActiveEntry, SupportEntry } from './gemDataLib';
import { checkGemRules, coverage, rulesFor } from './gemRulesLib';
import type { GemRule, GemRules } from './gemRulesLib';
import { sumSupports } from './offence/supportMaths';
import { fxOf } from './offence/supportsView';
import { evaluate } from './offence/useModel';

const RAW = JSON.parse(rulesRaw) as GemRules;
const RULES = rulesFor(RAW, '1.0.0.2.8');
const sup = (name: string, stats: [string, number][], flags: string[] = []): SupportEntry => ({ effect: name, name, family: name, requires: [], excludes: [], adds: [], flags, stats: stats.map(([stat, values]) => ({ stat, values })) });
const mk = (types: string[], flags: string[] = []): ActiveEntry => ({ effect: 'X', name: 'X', types, castTime: 0.5, levels: {}, sets: [{ label: 'X', flags, stats: [] }] });
const GAIN = 'non_skill_base_all_damage_%_to_gain_as_';
function run(list: SupportEntry[], byType: Record<string, number> = { physical: 100 }, skill: ActiveEntry = mk(['Attack'])) {
  return evaluate({ skill, level: 1, supports: list.map((support) => ({ support, level: 1 })), weapon: { byType, rate: 1 } }, undefined, RULES);
}
const rule = (id: string): GemRule => {
  const r = RULES.find((x) => x.id === id);
  if (!r) throw new Error('no rule ' + id);
  return r;
};

describe('SUP10: the rule file', () => {
  it('passes its schema and vector checks, and every new rule has a vector that adds up', () => {
    expect(checkGemRules(RAW)).toEqual([]);
    for (const id of ['gain.fire', 'gain.cold', 'gain.lightning', 'gain.chaos', 'chain.after']) {
      const r = rule(id);
      expect([r.confidence, (r.vectors ?? []).length]).toEqual(['unverified', 1]);
    }
  });
  it('catches a wrong vector and a stat that is in two rules', () => {
    const bad = structuredClone(RAW);
    const g = bad.rules.find((x) => x.id === 'gain.fire');
    const v = g?.vectors?.[0];
    if (!g || !v) throw new Error('gain.fire needs a vector');
    v.out = 99;
    expect(checkGemRules(bad).some((e) => e.includes('gain.fire') && e.includes('vector V1'))).toBe(true);
    v.out = 25;
    bad.rules.push({ ...g, id: 'gain.again' });
    expect(checkGemRules(bad).some((e) => e.includes('gain.again') && e.includes('already in a rule'))).toBe(true);
  });
});

describe('SUP10: plain more damage and speed', () => {
  const MORE: [string, string, number, number][] = [
    ['Calculated Traps', 'support_trap_damage_+%_final', 15, 115],
    ['Concentrated Area', 'support_area_concentrate_area_damage_+%_final', 30, 130],
    ['Deadly Herald', 'support_deadly_heralds_damage_+%_final', 30, 130],
    ['Decay', 'support_decay_damage_+%_final', -25, 75],
    ['Delayed Reaction', 'support_sunblast_hazard_hazard_damage_+%_final', 15, 115],
    ['Streamlined Rounds', 'support_auto_shotgun_damage_+%_final', -50, 50],
    ['Upheaval', 'support_additional_fissures_damage_+%_final', -20, 80],
  ];
  it.each(MORE)('%s: %s %i percent gives a hit of %i from 100', (name, stat, value, out) => {
    const r = run([sup(name, [[stat, value]])]);
    expect(r.perHit).toBeCloseTo(out, 9);
    expect([r.notCounted, r.factors.map((f) => f.kind)]).toEqual([[], ['perHit']]);
  });
  it('Multishot and Upheaval slow the skill down, and the totem speed counts only for its own kind', () => {
    expect(run([sup('Multishot II', [['support_scattershot_skill_speed_+%_final', -20]])]).usesPerSecond).toBeCloseTo(0.8, 9);
    expect(run([sup('Upheaval', [['support_additional_fissures_skill_speed_+%_final', -20]])]).usesPerSecond).toBeCloseTo(0.8, 9);
    const totem = sup('Urgent Totems III', [['totem_skill_cast_speed_+%', 20], ['totem_skill_attack_speed_+%', 20], ['summon_totem_cast_speed_+%', 80]]);
    const asAttack = run([totem]);
    const asSpell = evaluate({ skill: mk(['Spell']), level: 1, supports: [{ support: totem, level: 1 }] }, undefined, RULES);
    expect([asAttack.usesPerSecond, asAttack.notCounted, asAttack.factors.length]).toEqual([1.2, [], 1]);
    expect([asSpell.usesPerSecond, asSpell.notCounted, asSpell.factors.length]).toEqual([2.4, [], 1]);
  });
  it('what has a cost or a condition stays uncounted, by name', () => {
    const s = sumSupports(
      [
        { support: sup('Hourglass', [['support_hourglass_damage_+%_final', 30]]), level: 1 },
        { support: sup('Hit and Run', [['support_mobile_assault_skill_speed_+%_final', 40]]), level: 1 },
        { support: sup('Execute I', [['support_executioner_damage_vs_enemies_on_low_life_+%_final', 40]]), level: 1 },
      ],
      ['Attack'],
      'attack',
      RULES,
    );
    expect([s.more.physical, s.speedMore, s.notCounted.map((n) => n.source)]).toEqual([1, 1, ['Hourglass', 'Hit and Run', 'Execute I']]);
  });
});

describe('SUP10: damage gained as another type', () => {
  it('Fire Attunement: a quarter of the whole base hit as fire, and less cold and lightning', () => {
    const r = run([sup('Fire Attunement', [[GAIN + 'fire', 25], ['support_cold_and_lightning_damage_+%_final', -50]])], { physical: 100, cold: 50 });
    expect([r.baseHit, r.hitByType.fire, r.hitByType.cold, r.perHit, r.notCounted]).toEqual([150, 37.5, 25, 162.5, []]);
    expect(r.factors.map((f) => f.kind)).toEqual(['gain', 'perHit']);
  });
  it('Cold and Lightning Attunement add their own type, and the more damage applies after', () => {
    const c = run([sup('Cold Attunement', [[GAIN + 'cold', 25], ['support_fire_and_lightning_damage_+%_final', -50]])], { physical: 100, fire: 40 });
    expect([c.hitByType.cold, c.hitByType.fire, c.perHit]).toEqual([35, 20, 155]);
    const l = run([sup('Lightning Attunement', [[GAIN + 'lightning', 25]]), sup('Deadly Herald', [['support_deadly_heralds_damage_+%_final', 30]])]);
    expect(l.hitByType.lightning).toBe(32.5);
  });
  it('Chaos Attunement and Extraction add up, and the gain is not in the base hit shown', () => {
    const r = run([sup('Chaos Attunement', [[GAIN + 'chaos', 20]]), sup('Extraction', [[GAIN + 'chaos', 35], ['sacrifice_%_life_on_skill_use', 10]])]);
    expect([r.perHit, r.hitByType.chaos, r.baseHit]).toEqual([155, 55, 100]);
    expect(r.notCounted.map((n) => n.stat)).toEqual(['sacrifice_%_life_on_skill_use']);
  });
  it('Brutality still lists the physical gain as not worked out, and the chip says what was gained', () => {
    const r = run([sup('Brutality I', [[GAIN + 'physical', 25]])]);
    expect([r.perHit, r.notCounted.map((n) => n.reason)]).toEqual([100, ['damage gained as another type: not worked out yet']]);
    expect(fxOf(rule('gain.chaos'), 20, 'attack')).toEqual({ text: '20% of the base hit gained as chaos damage', tone: 'more' });
  });
});

describe('SUP10: chain, and the stats that leave the hit alone', () => {
  const chain = (v: number) => sup('Chain', [['number_of_chains', 1], ['support_chain_hit_damage_+%_final_after_chaining', v]]);
  it('Chain: the hits after chaining deal less, the first hit is not changed', () => {
    const skill = mk(['Attack', 'Projectile'], ['projectile']);
    const r = run([chain(-30)], { physical: 100 }, skill);
    expect([r.perHit, r.notCounted, r.parts[1]?.damageMult, r.hitsPerUse.one]).toEqual([100, [], 0.7, 1]);
    expect(r.hitsPerUse.pack - run([], { physical: 100 }, skill).hitsPerUse.pack).toBeCloseTo(0.7, 9);
    expect(fxOf(rule('chain.after'), -30, 'attack').text).toContain('30% more damage after chaining');
  });
  it('totems, energy, flasks, knockback and curse delay count as no damage effect', () => {
    const names: [string, string][] = [
      ['Hardy Totems', 'support_totem_life_+%_final'], ['Compressed Duration', 'support_reduced_duration_skill_effect_duration_+%_final'], ['Boundless Energy', 'energy_generated_+%'],
      ['Concoct', 'consume_%_of_maximum_life_flask_charges_on_skill_use'], ['Knockback', 'global_knockback'], ['Focused Curse', 'support_focus_curse_curse_delay_+%_final'],
    ];
    const list = names.map(([n, s]) => sup(n, [[s, 10]]));
    const c = coverage({ dataPatch: '1.0.0.2.8', gems: [], prints: {}, supports: list }, RULES);
    expect([c.noDamage.length, c.unknown, c.none]).toEqual([names.length, [], []]);
    const r = run(list);
    expect([r.perHit, r.factors, r.notCounted]).toEqual([100, [], []]);
  });
  it('coverage: a support with every stat ruled is counted, one with a stat left over is partial', () => {
    const fire = sup('Fire Attunement', [[GAIN + 'fire', 25], ['support_cold_and_lightning_damage_+%_final', -50]]);
    const bru = sup('Brutality I', [[GAIN + 'physical', 25], ['support_brutality_physical_damage_+%_final', 30]]);
    const c = coverage({ dataPatch: '1.0.0.2.8', gems: [], prints: {}, supports: [fire, bru] }, RULES);
    expect([c.counted, c.partial]).toEqual([['Fire Attunement'], ['Brutality I']]);
  });
});
