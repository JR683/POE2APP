// DX3b: curses read from the socket groups of a build, their effect on the enemy, and the cries and heralds of the build.
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import dmgRaw from '../../../data/gems/dmg-rules.json?raw';
import type { ActiveEntry, SupportEntry } from '../gemDataLib';
import { checkGemRules, classifyStat, effectMath, rulesFor } from '../gemRulesLib';
import type { GemRules } from '../gemRulesLib';
import { againstEnemy, curseOf, cursesFor } from './curses';
import { buildEnemy, parseDmgRules } from './enemy';
import type { Enemy } from './enemy';
import { providersFor } from './providers';
import type { Offence } from './skills';
import { SET } from './sources.fixture';
import { evaluate } from './useModel';

const RAW = JSON.parse(rulesRaw) as GemRules;
const RULES = rulesFor(RAW, '0.5.5.10');
const st = (stat: string, values: number | number[]) => ({ stat, values });
const lv = (from: number, step: number, n: number): number[] => Array.from({ length: n }, (_, i) => from + step * i);
const CAP = [20, 23, 25, 29, 32, 36, 39, 43, 47, 52, 56, 61, 66, 72, 74, 76, 78, 0];
const BASE = [st('curse_delay_duration_ms', 1500), st('base_skill_effect_duration', 6600), st('active_skill_base_area_of_effect_radius', 20), st('skill_curses_cannot_apply_to_targets_above_level', CAP)];
function skill(name: string, types: string[], stats: ReturnType<typeof st>[], more: Partial<ActiveEntry> = {}): ActiveEntry {
  const sets = [{ label: name, flags: [], stats }];
  return { effect: name.replace(/\W/g, '') + 'Player', name, types, castTime: 0.7, levels: { cooldown: 8 }, sets, ...more };
}
const curse = (name: string, stats: ReturnType<typeof st>[]) => skill(name, ['Spell', 'AppliesCurse'], [...BASE, ...stats]);
const EW = curse('Elemental Weakness', [st('base_skill_buff_all_elements_resistance_%_to_apply', lv(-40, -1, 18))]); // level 14: -53
const DESPAIR = curse('Despair', [st('base_skill_buff_chaos_damage_resistance_%_to_apply', [-35, -35, -36, -37, -38, -38, -39, -40, -41, -41, -42, -43, -44])]); // level 13: -44
const VULN = curse('Vulnerability', [st('base_skill_buff_total_armour_-_to_grant', [16, 30, 58, 108, 176, 266, 382, 536, 788, 1136, 1602, 2236, 3280, 4752])]); // level 14: 4752
const REPULSION = curse('Repulsion', [st('curse_repulsion_applies_X_fragility', 20)]);
const MARK = skill("Sniper's Mark", ['Mark'], [st('enemy_additional_critical_strike_multiplier_against_self', 20)]);
const HAMMER = skill('Forge Hammer', ['Attack', 'Melee', 'Slam'], [], { castTime: null, levels: {} });
const BLAS: SupportEntry = { effect: 'SupportBlasphemyPlayer', name: 'Blasphemy', family: 'b', requires: [], excludes: [], adds: [], flags: [], stats: [st('support_blasphemy_curse_effect_+%_final', [-50, -50, -49, -49, -48])] };
const gem = (id: string, s: ActiveEntry | SupportEntry, support: boolean, more: object = {}) => ({ id, name: s.name, effect: s.effect, support, gemType: '', tags: [], tier: 1, req: [0, 0, 0] as [number, number, number], maxLevel: 20, weapons: [], ...more });
const ALL = [EW, DESPAIR, VULN, REPULSION, MARK, HAMMER, skill('Blasphemy', ['Buff'], [])];
const GEMS = [...ALL.map((a, i) => gem('G/' + i, a, false, a.name === 'Blasphemy' ? { parts: [BLAS.effect] } : {})), gem('G/S', BLAS, true)];
const set = { ...SET, gems: { ...SET.gems!, gems: GEMS, supports: [], partSupports: [BLAS] }, skills: { ...SET.skills!, skills: ALL } };
const group = (name: string, level: number, more: object = {}) => ({ name, level, supports: [], enabled: true, set1: true, set2: false, slot: null, source: null, ...more });
const extra = (name: string, level: number) => ({ name, level, gemId: null });

describe('DX3b: curses from their own data', () => {
  it('Elemental Weakness 14: -53% elements, stops above enemy level 72, 6.6 s; Despair 13: -44% chaos; Vulnerability 14: 4,752 armour', () => {
    const ew = curseOf(EW, 14, RULES);
    expect([ew.res, ew.cap, ew.seconds, ew.notCounted]).toEqual([{ fire: -53, cold: -53, lightning: -53 }, 72, 6.6, []]);
    expect(curseOf(DESPAIR, 13, RULES).res).toEqual({ chaos: -44 });
    expect(curseOf(VULN, 14, RULES).armour).toBe(4752);
    expect(curseOf(EW, 18, RULES).cap).toBe(0);
  });
  it('Repulsion is a curse in the data, but its fragility stat has no rule yet, so it is listed and not counted', () => {
    const r = curseOf(REPULSION, 1, RULES);
    expect([r.res, r.armour, r.notCounted]).toEqual([{}, 0, ['curse_repulsion_applies_X_fragility']]);
  });
  it('the new rules pass their check, with vectors', () => {
    expect(checkGemRules(RAW)).toEqual([]);
    expect(classifyStat(RULES, 'support_blasphemy_curse_effect_+%_final')?.effect).toBe('curseMore');
    expect([effectMath('curseCap', 72, 82), effectMath('curseCap', 0, 82), effectMath('curseArmour', 4752, 3000)]).toEqual([0, 1, 0]);
  });
});

describe('DX3b: the curses of a build', () => {
  const o = (groups: object[], weaponSet: 1 | 2 = 1): Offence => ({ main: 1, weaponSet, weapon: null, offhand: null, stats: {}, groups: groups as Offence['groups'] });
  it("Jerry's group: Blasphemy 5 holding Vulnerability and Repulsion, a non-curse gem and a mark; Blasphemy makes the curses 52% as strong", () => {
    const g = group('Blasphemy', 5, { extras: [extra('Vulnerability', 14), extra('Repulsion', 1), extra('Forge Hammer', 1), extra("Sniper's Mark", 1)] });
    const f = cursesFor(o([g]), set);
    expect(f.curses.map((c) => c.name)).toEqual(['Vulnerability', 'Repulsion']);
    expect(f.curses[0].armour).toBeCloseTo(4752 * 0.52, 6);
    expect(f.later).toEqual(["Sniper's Mark is not worked out yet"]);
  });
  it('a curse as the first gem is at full strength; a switched-off group, another weapon set and a repeated curse count nothing more', () => {
    const list = [group('Despair', 13), group('Elemental Weakness', 14, { enabled: false }), group('Forge Hammer', 1, { extras: [extra('Despair', 13)] })];
    expect(cursesFor(o(list), set).curses.map((c) => [c.name, c.more])).toEqual([['Despair', 1]]);
    expect(cursesFor(o(list, 2), set).curses).toEqual([]);
  });
});

describe('DX3b: the damage the enemy takes', () => {
  const dmg = parseDmgRules(dmgRaw, '0.5.5.10').set!;
  const hit = (physical: number, fire: number) => evaluate({ skill: HAMMER, level: 1, supports: [], weapon: { byType: { physical, fire }, rate: 1 } }, undefined, RULES);
  const plain: Enemy = { preset: 'x', label: 'x', level: 70, res: { fire: 0, cold: 0, lightning: 0, chaos: 0 }, unique: false, power: 1, curseEffect: 1, takenMore: 0, armour: 10000, evasion: null };
  it('a boss at level 70 takes 1.38 times the fire damage under Elemental Weakness 14, and a pinnacle boss (level 82) is over its level cap', () => {
    const ew = [curseOf(EW, 14, RULES)];
    const boss = buildEnemy(dmg, { preset: 'boss' }, 70)!;
    expect(againstEnemy(hit(0, 100), boss, ew).byType.fire).toBeCloseTo(100 * (1 - 0.035), 6);
    const pin = buildEnemy(dmg, { preset: 'pinnacle' }, 70)!;
    const v = againstEnemy(hit(0, 100), pin, ew);
    expect([v.byType.fire, v.used, v.skipped]).toEqual([50, [], ['Elemental Weakness']]);
    expect(againstEnemy(hit(0, 100), pin, [curseOf(EW, 18, RULES)]).byType.fire).toBeCloseTo(100 * (1 - 0.215), 6);
  });
  it('physical goes through armour: 10,000 armour takes half of a 1,000 hit; Vulnerability takes 4,752 off, half as much from a unique', () => {
    const vu = [curseOf(VULN, 14, RULES)];
    const phys = (e: Enemy, c: typeof vu, k = 10) => againstEnemy(hit(1000, 0), e, c, k).byType.physical;
    expect([phys(plain, []), phys(plain, vu)]).toEqual([500, expect.closeTo(1000 * (1 - 5248 / 15248), 6)]);
    expect(phys({ ...plain, curseEffect: 0.5 }, vu)).toBeCloseTo(1000 * (1 - 7624 / 17624), 6);
    expect([phys({ ...plain, armour: null }, vu), phys(plain, vu, 0)]).toEqual([1000, 1000]);
  });
  it('the totals: per hit, and a second for one enemy and a pack (a single-target hit reaches one)', () => {
    const v = againstEnemy(hit(0, 100), plain, []);
    expect([v.perHit, v.perSecond.one, v.perSecond.pack]).toEqual([100, 100, 100]);
  });
});

describe('DX3b: the cries and heralds of a build', () => {
  it('finds the other switched-on cries with the cooldown recovery of their supports and their granted Combust', () => {
    const EMP = [st('warcry_empowers_per_X_monster_power', 10), st('warcry_empowers_per_X_monster_power_mp_cap', 50)];
    const INF = skill('Infernal Cry', ['Warcry'], EMP, { castTime: 0.8 });
    const COMB = skill('Combust', ['Fire', 'Triggered'], [st('secondary_minimum_base_fire_damage', 6), st('secondary_maximum_base_fire_damage', 9)]);
    const CDR: SupportEntry = { effect: 'CDRPlayer', name: 'Cooldown Recovery II', family: 'c', requires: [], excludes: [], adds: [], flags: [], stats: [st('support_cooldown_reduction_cooldown_recovery_+%', 30)] };
    const gems = { ...SET.gems!, gems: [gem('G/I', INF, false, { parts: [COMB.effect] }), gem('G/C', CDR, true), gem('G/F', HAMMER, false)], supports: [CDR] };
    const s2 = { ...SET, gems, skills: { ...SET.skills!, skills: [INF, COMB, HAMMER] } };
    const sup = { supports: ['Cooldown Recovery II'], supportIds: ['G/C'], supportLevels: [1] };
    const list = [group('Forge Hammer', 3), group('Infernal Cry', 3, sup), group('Infernal Cry', 3, { enabled: false })];
    const ctx = { power: 20, pool: () => ({ inc: { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0 }, more: { physical: 1, fire: 1, cold: 1, lightning: 1, chaos: 1 }, speedInc: 0 }) };
    const out = providersFor({ main: 1, weaponSet: 1, weapon: null, offhand: null, stats: {}, groups: list as Offence['groups'] }, s2, ctx);
    expect(out.map((u) => [u.source, u.empowers, u.events.length])).toEqual([['Infernal Cry', 2, 1]]);
    expect(out[0].cycle).toBeCloseTo(6.953846, 6);
  });
});
