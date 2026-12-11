// DX4c: the damage card for a weapon attack: hit, uses and damage a second, the other skills, the enemy and the maths.
import { describe, expect, it } from 'vitest';
import { attackView } from './attackView';
import type { Scenario } from './attackView';
import { makeBasis } from './enemyPick';
import { damageUse } from './skillMaths';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const HEAVY = 'enemy is heavy-stunned';
const A = { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace' };
const view = (enemy = 'boss', ticks: string[] = [], scenario: Scenario = 'one') => {
  const pick = { enemy, ticks };
  const b = makeBasis({ o: OFFENCE, set: SET, pool: POOL, pick, level: 80, armourK: 10, weapon: WS?.damage });
  return attackView(damageUse(OFFENCE, SET).use, b, A, scenario)!;
};
const tile = (v: ReturnType<typeof view>, label: string) => v.tiles.find((t) => t.label === label);

describe('DX4c: Forge Hammer against a level 80 boss, one enemy', () => {
  const v = view();
  it('the ledger: the hit before and with the other skills, and the weapon hit under it', () => {
    expect(v.title).toBe('Forge Hammer worked out here');
    expect(v.rows[0].gem).toBe('Forge Hammer');
    expect(v.rows[0].hit).toBe('947.0');
    expect([v.before, v.after]).toEqual(['947.0', '1,250.0']);
    expect(v.others.map((r) => r.gem)).toEqual(['Infernal Cry', 'Seismic Cry', 'Blasphemy']);
    expect(v.others[0].fx.map((f) => f.text)).toEqual([
      '+32% gained as fire',
      'empowered on every use (2 empowered attacks per cry, a cry every 8.80 s)',
    ]);
    expect(v.others[0].hit).toBe('1,250.0');
  });
  it('the four tiles: hit, uses a second, damage a second, and against this boss', () => {
    expect(tile(v, 'Hit (average)')).toMatchObject({
      value: '1,250.0',
      sub: '947.0 physical + 303.0 fire \u00b7 was 947.0 without Infernal Cry',
    });
    expect(tile(v, 'Uses a second')).toMatchObject({ value: '0.125', sub: 'held back by the 8 s cooldown' });
    expect(tile(v, 'Damage a second')).toMatchObject({
      value: '156.2',
      sub: 'was 118.4 without Infernal Cry \u00b7 before the enemy',
    });
    expect(tile(v, 'Against this boss')).toMatchObject({ value: '1,159.1' });
    expect(tile(v, 'Against this boss')?.sub).toBe(
      '144.9 a second \u00b7 fire lose 30% to resistance \u00b7 your curses do not work on this boss',
    );
  });
  it('the enemy buttons, the line, the assumption and what is not counted', () => {
    expect(v.picks.map((p) => [p.label, p.on])).toEqual([
      ['Normal pack', false],
      ['Rare', false],
      ['Boss', true],
      ['Pinnacle boss', false],
      ['Uber', false],
    ]);
    expect(v.line).toBe(
      'level 80 \u00b7 fire, cold and lightning resistance 30% \u00b7 power 20 \u00b7 curses 50% weaker',
    );
    expect(v.assume).toContain('one enemy');
    expect(v.notCounted).toContain(`Seismic Cry's aftershock (off until you tick "${HEAVY}")`);
    expect(v.notCounted).toContain('Vulnerability and Repulsion (do not work on this boss)');
    expect(v.maths[0]).toBe('hit: 947.0 + 32.0% of it as fire = 1,250.0');
  });
});

describe('DX4c: the tick, the pack and the other enemies', () => {
  it('ticking heavy-stunned counts the aftershock as another full hit', () => {
    const off = view('boss');
    const on = view('boss', [HEAVY]);
    const row = on.others.find((r) => r.gem === 'Seismic Cry')!;
    expect([off.others[1].tick, row.tick]).toEqual([
      { line: HEAVY, on: false },
      { line: HEAVY, on: true },
    ]);
    expect(tile(on, 'Damage a second')?.value).toBe('312.5');
    expect(on.notCounted).not.toContain('aftershock');
    expect(on.maths[2]).toBe('1,159.1 \u00d7 2 \u00d7 0.125 = 289.8 a second');
  });
  it('a pack of 3 normal enemies: each cry empowers by the power of one of them, so Infernal Cry empowers none', () => {
    const v = view('boss', [], 'pack');
    expect(tile(v, 'Damage a second')).toMatchObject({
      value: '355.1',
      sub: 'pack of 3 \u00b7 one enemy 156.2',
    });
    expect(v.others[0].fx[0].text).toBe('empowers no attack: this normal enemy has power 1');
  });
  it('a normal enemy takes the full hit, and curses do not work on it either at level 80', () => {
    const v = view('normal', [HEAVY]);
    expect(tile(v, 'Against this normal enemy')).toMatchObject({ value: '947.0' });
    expect(tile(v, 'Damage a second')?.value).toBe('236.7');
  });
  it('gives nothing for a spell, a weapon of the wrong kind, or no weapon', () => {
    const b = makeBasis({ o: OFFENCE, set: SET, pool: POOL });
    const use = damageUse(OFFENCE, SET).use;
    expect(attackView({ ...use, status: 'ok' }, b, A, 'one')).toBeNull();
    expect(attackView(use, b, { ...A, cls: 'Staff' }, 'one')).toBeNull();
    expect(attackView(use, b, { ...A, ws: null }, 'one')).toBeNull();
  });
});
