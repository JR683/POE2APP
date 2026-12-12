// FBA10: Fully Broken Armour makes the enemy take more physical hit damage, by the pack's number, scaled by "increased effect" lines.
import { describe, expect, it } from 'vitest';
import raw from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from '../defence/pack';
import type { GearItem } from '../gear';
import { againstEnemy } from './curses';
import type { Enemy } from './enemy';
import { brokenCharacter, fbaBase, fbaEffect, fullyBroken, withBroken } from './fba';
import type { Offence } from './skills';
import type { UseResult } from './useModel';

const pack = loadPack(JSON.parse(raw));
const O = { main: 1, weaponSet: 1, groups: [], weapon: null, stats: {}, offhand: null, enemy: { boss: 'Pinnacle', level: 83 } } as unknown as Offence;
const item = (slot: string, ...texts: string[]): GearItem => ({ slot, name: slot, base: '', rarity: 'Rare', quality: 0, itemLevel: null, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, lines: texts.map((text) => ({ text, kind: 'explicit' as const })) });
const ON = { conditionEnemyArmourBroken: true };
const hit = { hitByType: { physical: 100, fire: 100, cold: 100, lightning: 100, chaos: 100 }, hitsPerUse: { one: 1, pack: 1 }, usesPerSecond: 1 } as unknown as UseResult;
const enemy = (more: Partial<Enemy> = {}): Enemy => ({ preset: 'boss', label: 'Boss', level: 83, res: { fire: 0, cold: 0, lightning: 0, chaos: 0 }, unique: true, power: 20, curseEffect: 1, takenMore: 0, armour: null, evasion: null, ...more });

describe('FBA10 the switch and the numbers', () => {
  it('reads the base from the pack, not from code', () => {
    expect(fbaBase(pack)).toBe(25);
    expect(fbaBase(null)).toBe(0);
  });
  it('is on only when the option is ticked and no partial break count turns it off', () => {
    expect([fullyBroken(undefined), fullyBroken({}), fullyBroken({ conditionEnemyArmourBroken: false })]).toEqual([false, false, false]);
    expect([fullyBroken(ON), fullyBroken({ ...ON, multiplierArmourBreak: 0 }), fullyBroken({ ...ON, multiplierArmourBreak: 1 })]).toEqual([true, true, false]);
  });
  it('adds up the effect lines, with or without the Bonded: prefix', () => {
    expect(fbaEffect(['40% increased effect of Fully Broken Armour', 'Bonded: 40% increased effect of Fully Broken Armour', '10% reduced effect of Fully Broken Armour', '30% increased Armour'])).toBe(70);
    expect(fbaEffect([])).toBe(0);
  });
});

describe('FBA10 what the enemy takes', () => {
  it('is inactive when the option is off', () => {
    expect(withBroken(O, {}, pack)).toBe(O);
    expect(withBroken(O, { config: { conditionEnemyArmourBroken: false } }, pack)).toBe(O);
    expect(withBroken({ ...O, enemy: undefined }, { config: ON }, pack)?.enemy).toBeUndefined();
  });
  it('gives plus 25 percent physical hit damage taken at 0 percent effect, and nothing else changes', () => {
    const o = withBroken(O, { config: ON, gear: [item('Body Armour', '+50 to maximum Life')] }, pack);
    expect(o?.enemy?.brokenInc).toBe(25);
    const e = enemy({ broken: o?.enemy?.brokenInc });
    const vs = againstEnemy(hit, e, []);
    const plain = againstEnemy(hit, enemy(), []);
    expect(vs.byType.physical).toBeCloseTo(125, 6);
    for (const t of ['fire', 'cold', 'lightning', 'chaos'] as const) expect(vs.byType[t]).toBeCloseTo(plain.byType[t] ?? 0, 6);
    expect(plain.byType.physical).toBeCloseTo(100, 6);
  });
  it('scales with 40 percent increased effect to plus 35 percent, with the Bonded: prefix on a weapon', () => {
    const gear = [item('Weapon 1', 'Bonded: 40% increased effect of Fully Broken Armour')];
    const o = withBroken(O, { config: ON, gear }, pack);
    expect(o?.enemy?.brokenInc).toBeCloseTo(35, 6);
    expect(againstEnemy(hit, enemy({ broken: o?.enemy?.brokenInc }), []).byType.physical).toBeCloseTo(135, 6);
    expect(withBroken(O, { config: ON, gear: [item('Helmet', '40% increased effect of Fully Broken Armour')] }, pack)?.enemy?.brokenInc).toBeCloseTo(35, 6);
  });
  it('leaves out a weapon in the other weapon set', () => {
    const swap = [item('Weapon 1 Swap', 'Bonded: 40% increased effect of Fully Broken Armour')];
    expect(withBroken(O, { config: ON, gear: swap }, pack)?.enemy?.brokenInc).toBe(25);
  });
  it('takes off the armour cut, since a fully broken armour is 0', () => {
    const armoured = enemy({ armour: 5000 });
    const cut = againstEnemy(hit, armoured, [], 12).byType.physical ?? 0;
    const broken = againstEnemy(hit, { ...armoured, broken: 25 }, [], 12).byType.physical ?? 0;
    expect(cut).toBeLessThan(100);
    expect(broken).toBeCloseTo(125, 6);
  });
  it('sets brokenInc on a whole character and leaves a missing one alone', () => {
    const c = brokenCharacter({ offence: O, gear: [], config: ON }, pack);
    expect(c?.offence?.enemy?.brokenInc).toBe(25);
    expect(brokenCharacter(null, pack)).toBeNull();
  });
});
