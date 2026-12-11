// DX3a: warcry and herald maths: cycle, empowers, uptime, gain as, own hits and events. The numbers are the plan's.
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import type { ActiveEntry, SupportEntry } from '../gemDataLib';
import { checkGemRules, classifyStat, rulesFor, vanishedStats } from '../gemRulesLib';
import type { GemRules } from '../gemRulesLib';
import { pickPlain, pickPool } from './modPool';
import type { PoolLine, PoolMods } from './modPool';
import { cycleSeconds, empowerCount, gainOn, providerUse, uptime } from './providers';
import type { Ctx } from './providers';
import { sumSupports } from './supportMaths';
import type { HitType } from './supportMaths';
import { evaluate } from './useModel';

const RAW = JSON.parse(rulesRaw) as GemRules;
const RULES = rulesFor(RAW, '0.5.5.10');
const P = (inc: Partial<Record<HitType, number>> = {}): PoolMods => ({ inc: { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0, ...inc }, more: { physical: 1, fire: 1, cold: 1, lightning: 1, chaos: 1 }, speedInc: 0 });
const ctx = (pool: PoolMods = P(), more: Partial<Ctx> = {}): Ctx => ({ rules: RULES, power: 20, pool: () => pool, ...more });
const st = (stat: string, values: number | number[]) => ({ stat, values });
function sk(name: string, types: string[], stats: ReturnType<typeof st>[], more: Partial<ActiveEntry> = {}): ActiveEntry {
  const sets = [{ label: name, flags: ['attack'], stats }];
  return { effect: name.replace(/\W/g, '') + 'Player', name, types, castTime: 0.8, levels: { cooldown: 8 }, sets, ...more };
}
const FH = sk('Forge Hammer', ['Attack', 'Melee', 'Slam'], [], { castTime: null, levels: {} });
const EMP = [st('warcry_empowers_per_X_monster_power', 10), st('warcry_empowers_per_X_monster_power_mp_cap', 50)];
const INF = sk('Infernal Cry', ['Warcry'], [...EMP, st('infernal_cry_exerted_attack_all_damage_%_to_gain_as_fire_%', [30, 31, 32, 33])]); // level 3: 32%
const SEIS = sk('Seismic Cry', ['Warcry'], [...EMP, st('seismic_cry_slam_skill_additional_aftershocks', 1), st('secondary_minimum_base_physical_damage', [7, 9, 12, 16, 20, 25, 30, 36, 43, 51, 60]), st('secondary_maximum_base_physical_damage', [10, 13, 18, 24, 30, 37, 45, 54, 65, 77, 90])]);
const COMB = sk('Combust', ['Fire', 'Triggered'], [st('infernal_cry_explosion_fire_damage_+%_final_per_corpse_power', 10), st('secondary_minimum_base_fire_damage', [3, 4, 6]), st('secondary_maximum_base_fire_damage', [5, 7, 9])]); // level 3: 6 to 9
const HOI = sk('Herald of Ice', ['Herald', 'Attack'], [], { sets: [{ label: 'Buff', flags: [], stats: [] }, { label: 'Explosion', flags: ['attack'], stats: [st('active_skill_base_physical_damage_%_to_convert_to_cold', 100)], levels: { baseMultiplier: [0.7, 0.77, 0.85, 0.93, 1.02, 1.1, 1.19, 1.27, 1.35, 1.44] } }] });
const CDR: SupportEntry = { effect: 'CDRPlayer', name: 'Cooldown Recovery II', family: 'cdr', requires: [], excludes: [], adds: [], flags: [], stats: [st('support_cooldown_reduction_cooldown_recovery_+%', 30)] };
const W = { physical: { min: 215, max: 320 } };
const hit = (rate: number, avg: number, gain = {}) => evaluate({ skill: FH, level: 1, supports: [], weapon: { byType: { physical: avg }, rate }, gainAs: gain }, undefined, RULES);

describe('DX3a: warcries', () => {
  it('cycle 6.95 s with 30% cooldown recovery, 2 empowers at power 20, 5 at the cap, uptime', () => {
    expect(cycleSeconds(8, 30, 0.8)).toBeCloseTo(6.953846, 6);
    expect(cycleSeconds(0, 30, 0.8)).toBe(0);
    expect([empowerCount(20, 10, 50), empowerCount(80, 10, 50), empowerCount(1, 10, 50), empowerCount(20, 0, 50)]).toEqual([2, 5, 0, 0]);
    expect([uptime(2, 0.125, 6.953846), uptime(2, 1.49, 0)]).toEqual([1, 0]);
    expect(uptime(2, 1.49, 6.953846)).toBeCloseTo(0.193027, 6);
  });
  it('Infernal Cry level 3: 32% as fire on melee, Forge Hammer 118.4 to 156.3, Earthshatter 326.4 to 346.6', () => {
    const u = providerUse(INF, 3, 30, ctx());
    expect([u.empowers, u.gains.length, u.gains[0].pct, u.gains[0].type, u.gains[0].needs]).toEqual([2, 1, 32, 'fire', ['Melee']]);
    expect(hit(0.125, 947.2).perSecond.one).toBeCloseTo(118.4, 3);
    expect(hit(0.125, 947.2, gainOn(u.gains, FH.types, 0.125)).perSecond.one).toBeCloseTo(156.288, 3);
    expect(hit(1.49, 326.4 / 1.49, gainOn(u.gains, FH.types, 1.49)).perSecond.one).toBeCloseTo(346.561, 3);
    expect(gainOn(u.gains, ['Spell'], 0.125)).toEqual({});
  });
  it('the gain is of the base hit; the fire it adds then takes fire mods', () => {
    const r = evaluate({ skill: FH, level: 1, supports: [], weapon: { byType: { physical: 100 }, rate: 1 }, pool: P({ fire: 50, physical: 100 }), gainAs: { fire: 32 } }, undefined, RULES);
    expect(r.hitByType).toEqual({ physical: 200, fire: 48 });
  });
  it('Seismic Cry level 11: 78 to 117 with +30% physical, 14.0 a second over the cycle; aftershock off and not in PoB', () => {
    const u = providerUse(SEIS, 11, 30, ctx(P({ physical: 30 })));
    expect([u.own?.min, u.own?.max, u.own?.per, u.gains]).toEqual([78, 117, 'cycle', []]);
    expect(97.5 / u.cycle).toBeCloseTo(14.021, 3);
    expect(u.after).toEqual({ extra: 1, condition: 'enemy is heavy-stunned', on: false, pobCounts: false });
  });
  it('Combust level 3: 6 to 9 fire a corpse, not in PoB; +10% more a corpse power only when the power is set', () => {
    const e = providerUse(INF, 3, 30, ctx(), [COMB]).events[0];
    expect([e.min, e.max, e.per, e.pobCounts, e.note.includes('corpse power')]).toEqual([6, 9, 'corpse', false, true]);
    const w = providerUse(INF, 3, 30, ctx(P(), { corpsePower: 1 }), [COMB]).events[0];
    expect([w.min, w.max, w.note]).toEqual([expect.closeTo(6.6, 6), expect.closeTo(9.9, 6), '']);
  });
});

describe('DX3a: heralds, pool and rules', () => {
  it('Herald of Ice level 10: weapon 215 to 320 times 144%, all cold, +25% cold: 387 to 576 a shatter', () => {
    const e = providerUse(HOI, 10, 0, ctx(P({ cold: 25 }), { weapon: W })).events[0];
    expect([e.label, e.per, e.min, e.max]).toEqual(['Herald of Ice explosion', 'kill or shatter', expect.closeTo(387, 6), expect.closeTo(576, 6)]);
    expect(providerUse(HOI, 10, 0, ctx()).later).toEqual(['Herald of Ice is not worked out yet']);
  });
  it('plain lines leave out attack lines', () => {
    const line = (use: 'attack' | undefined, value: number): PoolLine => ({ line: 'x', status: 'counted', source: 'tree', from: 'n', mod: { id: 'i', kind: 'inc', value, types: ['physical'], ...(use ? { use } : {}) } });
    const lines = [line(undefined, 30), line('attack', 50)];
    expect([pickPlain(lines, ['Fire']).inc.physical, pickPool(lines, ['Fire'], 'attack').inc.physical]).toEqual([30, 80]);
  });
  it('the new rules pass their check; a spell ignores cooldown recovery; check-gems sees active skill stats', () => {
    expect(checkGemRules(RAW)).toEqual([]);
    expect(classifyStat(RULES, 'warcry_empowers_per_X_monster_power')?.effect).toBe('empowerPer');
    const sum = sumSupports([{ support: CDR, level: 1 }], ['Spell'], 'spell', RULES);
    expect([sum.notCounted, sum.factors]).toEqual([[], []]);
    const rules = [{ id: 'gain.x', effect: 'gainAs' as const, stats: ['skill_stat'], patchFrom: '0.1.0', confidence: 'unverified' as const }];
    const gems = { dataPatch: null, gems: [], supports: [], prints: {} };
    expect([vanishedStats(gems, rules), vanishedStats(gems, rules, ['skill_stat'])]).toEqual([['skill_stat'], []]);
  });
});
