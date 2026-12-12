// DX6a: the damage of a summoned minion's basic attack (mockup DMGEXT-C, the Minion card), from the minion data and the gem data.
import { describe, expect, it } from 'vitest';
import type { ActiveEntry } from '../gemDataLib';
import type { ConstantsData, MinionData, MinionType } from '../minionDataLib';
import { BASIC_ATTACK, minionHit, minionUse, summonCount } from './minionMaths';

const WARRIOR: MinionType = { id: 'RaisedSkeletonWarriors', name: 'Skeletal Warrior', tags: ['melee'], category: 'Undead', life: 0.88, damage: 0.7, spread: 0.3, time: 1, range: 12, accuracy: 1, crit: 5, move: 42,
  weapons: ['One Hand Sword'], limit: 'ActiveSkeletonLimit', skills: [BASIC_ATTACK], res: [0, 0, 0, 0], companionRes: [0, 0, 0, 0], spectre: 50, companion: 30, armour: 0.5, mods: [['BlockChance', 'BASE', 30]] };
const ARSONIST: MinionType = { ...WARRIOR, id: 'RaisedSkeletonArsonist', name: 'Skeletal Arsonist', skills: ['FireBombSkeletonMinion'] };
const BRUTE: MinionType = { ...WARRIOR, id: 'RaisedSkeletonBrute', name: 'Skeletal Brute', damage: 2.4, time: 1.75, skills: [BASIC_ATTACK, 'BoneshatterBruteMinion'] };
const DJINN: MinionType = { ...WARRIOR, id: 'SandDjinn', name: 'Sand Djinn', damage: 1, time: 0 };
const STAMP = { schema: 1 as const, source: 's', commit: 'c', dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f', parser: 1 };
const MINIONS: MinionData = { ...STAMP, counts: { minions: 4, skills: 0 }, minions: [WARRIOR, ARSONIST, BRUTE, DJINN], skills: [] };
const ALLY = Array.from({ length: 100 }, () => 1);
ALLY[39] = 204.04;
const C: ConstantsData = { ...STAMP, tables: { allyDamage: ALLY, minionLevel: Array.from({ length: 40 }, (_, i) => 2 * (i + 1)) }, game: {}, monster: {}, playerMinion: {} };
const summon = (effect: string, minions: string[], count: number | number[] = 2, types: string[] = ['Minion', 'CreatesMinion']): ActiveEntry => ({ effect, name: effect, types, castTime: 0, levels: {}, minions,
  sets: [{ label: 'Minion Info', flags: ['minion'], stats: [{ stat: 'display_minion_monster_type', values: 2 }, { stat: 'skill_desired_initial_amount', values: count }] }] });
const WARRIORS = summon('SummonSkeletalWarriorsPlayer', ['RaisedSkeletonWarriors']);

describe('DX6a minion damage', () => {
  it('works out the hit: ally damage, type damage, spread', () => {
    const h = minionHit(WARRIOR, 40, C);
    expect(h.base).toBeCloseTo(142.828, 3);
    expect([h.min, h.max, h.average]).toEqual([99, 185, 142]);
    expect(minionHit(WARRIOR, 500, C).base).toBeCloseTo(0.7, 5);
  });
  it('counts the minions a gem summons', () => {
    expect(summonCount(WARRIORS, 20)).toBe(2);
    expect(summonCount(summon('X', ['RaisedSkeletonWarriors'], [1, 2, 3]), 3)).toBe(3);
    expect(summonCount({ ...WARRIORS, sets: [] }, 20)).toBe(1);
  });
  it('gives the Skeletal Warrior rows of the mock at gem level 20', () => {
    const u = minionUse(WARRIORS, 20, MINIONS, C);
    expect(u.status).toBe('ok');
    expect([u.minion, u.minionLevel, u.count, u.attacksPerSecond]).toEqual(['Skeletal Warrior', 40, 2, 1]);
    expect(u.steps.map((s) => s.value)).toEqual(['40', '142.8', '142.0', '1.00', '-', '-', '142.0', '284.0']);
    expect(u.steps[1].from).toBe('ally damage at level 40: 204 x 0.7 (Skeletal Warrior damage)');
    expect(u.steps[2].from).toBe('spread +-30%: 99-185');
    expect(u.steps[7].step).toBe('x 2 skeletal warriors');
    expect([u.each, u.total]).toEqual([142, 284]);
    expect(u.notCounted).toHaveLength(3);
    expect(u.note).toContain('Minion supports');
  });
  it('uses the attack time, and a gem that summons one minion has no times row', () => {
    const u = minionUse(summon('SummonBrute', ['RaisedSkeletonBrute'], 1), 20, MINIONS, C);
    expect(u.each).toBeCloseTo((Math.floor(204.04 * 2.4 * 0.7) + Math.floor(204.04 * 2.4 * 1.3)) / 2 / 1.75, 6);
    expect(u.steps).toHaveLength(7);
    expect(u.steps[3].from).toContain('attack time 1.75 s');
  });
  it('says why a skill has no minion numbers', () => {
    expect(minionUse(null, 1, MINIONS, C).status).toBe('not-minion');
    expect(minionUse({ ...WARRIORS, minions: undefined }, 1, MINIONS, C).note).toBe('This skill does not summon a minion.');
    expect(minionUse(WARRIORS, 20, null, C).status).toBe('no-minion-data');
    expect(minionUse(summon('C', ['BearCompanion'], 1, ['CreatesCompanion']), 5, MINIONS, C).status).toBe('companion');
    expect(minionUse(summon('N', ['Nobody']), 5, MINIONS, C).status).toBe('no-type');
    expect(minionUse(summon('A', ['RaisedSkeletonArsonist']), 5, MINIONS, C)).toMatchObject({ status: 'own-skills', minion: 'Skeletal Arsonist', total: 0 });
    expect(minionUse(summon('D', ['SandDjinn']), 5, MINIONS, C).status).toBe('no-attack');
  });
  it('names the other minions a gem summons', () => {
    expect(minionUse(summon('M', ['RaisedSkeletonWarriors', 'RaisedSkeletonBrute']), 20, MINIONS, C).note).toContain('also summons RaisedSkeletonBrute: not counted');
  });
});
