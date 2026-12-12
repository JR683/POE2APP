// CRITW10: Critical Weakness adds flat total critical hit chance after the increased scaling, from the pack's numbers and Path of Building's options.
import { describe, expect, it } from 'vitest';
import raw from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from '../defence/pack';
import { parsePobXml } from '../pobImport';
import { attackView } from './attackView';
import { critOf, critRow, critText } from './crit';
import { weakCharacter, weakFlat, weakRuleOf, weakStacks, withWeak } from './critw';
import { makeBasis } from './enemyPick';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';

const pack = loadPack(JSON.parse(raw));
const ON = { conditionEnemyCriticalWeakness: true };
const O = { main: 1, weaponSet: 1, groups: [], weapon: null, stats: {}, offhand: null } as unknown as Offence;
const xml = (inputs: string): string => '<PathOfBuilding2><Build level="80" className="Warrior" ascendClassName=""></Build><Config>' + inputs + '</Config></PathOfBuilding2>';

describe('CRITW10 the rule and the switch', () => {
  it('reads both numbers from the pack, not from code', () => {
    expect(weakRuleOf(pack)).toEqual({ perStack: 1, max: 10 });
    expect(weakRuleOf(null)).toBeNull();
    expect(weakFlat(ON, null)).toBe(0);
  });
  it('is off without the option, and uses the maximum when no stacks are typed', () => {
    expect([weakStacks(undefined, 10), weakStacks({}, 10), weakStacks({ conditionEnemyCriticalWeakness: false, enemyCriticalWeaknessStacks: 5 }, 10)]).toEqual([0, 0, 0]);
    expect([weakStacks(ON, 10), weakStacks({ ...ON, enemyCriticalWeaknessStacks: 4 }, 10), weakStacks({ ...ON, enemyCriticalWeaknessStacks: 0 }, 10)]).toEqual([10, 4, 0]);
  });
  it('keeps typed stacks between 0 and the maximum', () => {
    expect([weakStacks({ ...ON, enemyCriticalWeaknessStacks: 25 }, 10), weakStacks({ ...ON, enemyCriticalWeaknessStacks: -3 }, 10)]).toEqual([10, 0]);
    expect([weakFlat(ON, pack), weakFlat({ ...ON, enemyCriticalWeaknessStacks: 4 }, pack), weakFlat({ ...ON, enemyCriticalWeaknessStacks: 25 }, pack)]).toEqual([10, 4, 10]);
  });
});

describe('CRITW10 the critical hit chance', () => {
  it('is unchanged when nothing is added', () => {
    expect(critOf(10, 100, 100, 0).chance).toBe(20);
    expect(critOf(10, 100, 100, 0, false, 0)).toEqual(critOf(10, 100, 100, 0));
  });
  it('adds the flat chance after the increased scaling, not multiplied by it', () => {
    const c = critOf(5, 100, 100, 0, false, 10);
    expect(c.chance).toBe(20);
    expect(c.chance).not.toBe(11);
    expect(c.flat).toBe(10);
    expect(critOf(5, 100, 100, 0, false, 4).chance).toBe(14);
  });
  it('keeps the total at most 100 percent, and no crits when a support says so', () => {
    expect(critOf(95, 0, 100, 0, false, 10).chance).toBe(100);
    expect(critOf(60, 100, 100, 0, false, 10).chance).toBe(100);
    expect(critOf(5, 0, 100, 0, true, 10).chance).toBe(0);
  });
  it('shows the flat part in the row and in the maths', () => {
    const c = critOf(5, 100, 100, 0, false, 10);
    expect(critRow(c, 100).sub).toContain('+10% Critical Weakness');
    expect(critText(c)).toContain('+ 10% (Critical Weakness)');
    expect(critText(critOf(5, 100, 100, 0))).not.toContain('Critical Weakness');
  });
});

describe('CRITW10 from Path of Building options to the damage card', () => {
  it('reads the options of an import into critWeak', () => {
    const on = parsePobXml(xml('<Input name="conditionEnemyCriticalWeakness" boolean="true"/><Input name="enemyCriticalWeaknessStacks" number="4"/>'));
    expect(on.config).toMatchObject({ conditionEnemyCriticalWeakness: true, enemyCriticalWeaknessStacks: 4 });
    expect(weakCharacter({ offence: O, config: on.config }, pack)?.offence?.critWeak).toBe(4);
    const off = parsePobXml(xml('<Input name="enemyCriticalWeaknessStacks" number="4"/>'));
    expect(weakCharacter({ offence: O, config: off.config }, pack)?.offence).toBe(O);
  });
  it('sets critWeak on a character and leaves a missing one alone', () => {
    expect(weakCharacter({ offence: O, config: ON }, pack)?.offence?.critWeak).toBe(10);
    expect(withWeak(O, { config: { ...ON, enemyCriticalWeaknessStacks: 0 } }, pack)).toBe(O);
    expect(withWeak(undefined, { config: ON }, pack)).toBeUndefined();
    expect(weakCharacter(null, pack)).toBeNull();
  });
  it('adds the flat chance to the crit row of the damage card', () => {
    const chance = (o: Offence): number => {
      const b = makeBasis({ o, set: SET, pool: POOL, pick: { enemy: 'boss', ticks: [] }, level: 80, armourK: 10, weapon: WS?.damage });
      const v = attackView(damageUse(o, SET).use, b, { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace', critBonus: 100 }, 'one')!;
      return Number(v.rows.find((r) => r.gem === 'Critical hits')!.fx[0].text.split('%')[0]);
    };
    const plain = chance(OFFENCE);
    expect(chance({ ...OFFENCE, critWeak: 10 })).toBeCloseTo(Math.min(100, plain + 10), 6);
    expect(chance({ ...OFFENCE, critWeak: 4 })).toBeCloseTo(Math.min(100, plain + 4), 6);
  });
});
