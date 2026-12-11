// DX4b: what the cries, heralds and curses of a build do (the Your other skills card), and the Build Planner lines.
import { describe, expect, it } from 'vitest';
import type { PlanSkill } from '../buildFileLib';
import { makeBasis } from './enemyPick';
import { criesOn, holdersOf, kindStats, list, otherView } from './otherView';
import { planSkillsView } from './planSkillsView';
import type { PlanGame } from './planSkillsView';
import { BASES, INDEX, OFFENCE, PACK, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const basis = (enemy: string) => {
  const pick = { enemy, ticks: [] };
  return makeBasis({ o: OFFENCE, set: SET, pool: POOL, pick, weapon: WS?.damage });
};
type Rows = { label: string; value: string }[];
const row = (label: string, rows: Rows) => {
  return rows.find((r) => r.label === label)?.value;
};

describe('DX4b: the Your other skills card', () => {
  it('lists each cry, herald and curse holder with its own damage, when it happens and what it does a second', () => {
    const v = otherView(basis('boss'));
    expect(v.rows.map((r) => [r.gem, r.kind])).toEqual([
      ['Combust', 'Warcry'],
      ['Seismic Cry', 'Warcry'],
      ['Herald of Ice', 'Herald'],
      ['Herald of Ash', 'Herald'],
      ['Blasphemy', 'Curse aura'],
    ]);
    const [comb, seis, ice, ash] = v.rows;
    expect([comb.own, comb.dmg, comb.pob]).toEqual(['6.0\u20139.0 fire', 'per corpse', true]);
    expect([seis.own, seis.when, seis.dmg]).toEqual([
      '60.0\u201390.0 physical',
      'once every 8.80 s',
      '8.5 a second',
    ]);
    expect([ice.own, ice.when, ice.dmg]).toEqual(['310\u2013461 cold', 'per shattered enemy', 'per shatter']);
    expect([ash.own, ash.counted.text]).toEqual(['\u2014', 'not worked out yet']);
    expect(v.legend).toContain('never added to damage a second');
  });
  it('the curses: what each does, its level cap, and why it does not work on a level 80 boss', () => {
    const v = otherView(basis('boss'));
    expect(v.curses.map((c) => [c.gem, c.cap, c.status.text])).toEqual([
      ['Vulnerability', '66', 'does not work: this boss is level 80'],
      ['Repulsion', '72', 'does not work: this boss is level 80'],
    ]);
    expect(v.curses[0].what).toBe(
      "takes 1,837 armour off the enemy (3,280 before Blasphemy's weaker effect)",
    );
    expect(v.curses[1].extra).toBe('Fragility not worked out yet');
    expect(v.cursesNote).toBe(
      "Blasphemy level 14 makes its curses 56% as strong. A boss takes 50% of every curse's effect. Both come from the gem and enemy data.",
    );
  });
  it('the holders of curses and the word list', () => {
    const b = basis('boss');
    expect(holdersOf(b, []).length).toBe(0);
    expect([list([]), list(['a']), list(['a', 'b']), list(['a', 'b', 'c'])]).toEqual([
      '',
      'a',
      'a and b',
      'a, b and c',
    ]);
  });
});

describe('DX4b: the lines of one cry, herald or curse (Build Planner)', () => {
  it('Infernal Cry: empowers 2 attacks against a boss and none against a normal enemy; Combust is per corpse', () => {
    const k = kindStats(basis('boss'), 'Infernal Cry', 3)!;
    expect(k.summary).toBe(
      'Empowers 2 melee attacks per cry: +32% gained as fire \u00b7 Combust 6.0\u20139.0 fire per corpse',
    );
    expect([
      row('Empowered attacks per cry', k.rows),
      row('One cry every', k.rows),
      row('Gained as fire', k.rows),
    ]).toEqual(['2', '8.80 s', '32%']);
    expect(kindStats(basis('normal'), 'Infernal Cry', 3)!.summary).toBe(
      'Empowers no attack against this enemy \u00b7 Combust 6.0\u20139.0 fire per corpse',
    );
  });
  it('Seismic Cry, Herald of Ice, Herald of Ash and a curse each say what they do; a plain skill has no line', () => {
    expect(kindStats(basis('boss'), 'Seismic Cry', 11)!.summary).toBe(
      'Own hit 60.0\u201390.0 physical, once every 8.80 s: 8.5 a second',
    );
    expect(kindStats(basis('boss'), 'Herald of Ice', 10)!.summary).toBe(
      'Explosion 310\u2013461 cold per shattered enemy',
    );
    expect(kindStats(basis('boss'), 'Herald of Ash', 4)!.summary).toBe('Not worked out yet');
    expect(kindStats(basis('boss'), 'Vulnerability', 13)!.summary).toBe(
      'Takes 1,837 armour off the enemy, in Blasphemy (56% effect): does not work above enemy level 66',
    );
    expect(kindStats(basis('boss'), 'Forge Hammer', 10)).toBeNull();
  });
  it('which cries empower an attack: Infernal Cry gives 32% to melee, and nothing against a normal enemy', () => {
    expect(criesOn(basis('boss'), ['Attack', 'Melee', 'Slam'], 0.125)).toEqual({
      pct: 32,
      names: ['Infernal Cry'],
    });
    expect(criesOn(basis('boss'), ['Attack', 'Projectile'], 0.125)).toEqual({ pct: 0, names: [] });
    expect(criesOn(basis('normal'), ['Attack', 'Melee'], 0.125)).toEqual({ pct: 0, names: [] });
  });
  it('the planner shows Forge Hammer with and without the cry, and nothing new without the extra input', () => {
    const game: PlanGame = { bases: BASES, index: INDEX, skills: SKILL_DATA, gems: SET, pack: PACK };
    const S = (id: string, name: string, level: number): PlanSkill => ({
      id,
      name,
      level,
      note: '',
      supports: [],
    });
    const list3 = [S('FH', 'Forge Hammer', 10), S('IC', 'Infernal Cry', 3), S('BL', 'Blasphemy', 14)];
    const plain = planSkillsView(list3, OFFENCE, game);
    expect(plain.get('FH')?.stats?.summary).toBe('Hit 761\u20131,133, DPS 118.4');
    expect(plain.get('IC')?.stats).toBeNull();
    const v = planSkillsView(list3, OFFENCE, game, {
      pool: POOL,
      pick: { enemy: 'boss', ticks: [] },
      level: 80,
    });
    expect(v.get('FH')?.stats?.summary).toBe('Hit 761\u20131,133, DPS 118.4 \u2192 156.2 with Infernal Cry');
    expect(v.get('FH')?.stats?.rows.map((r) => r.label)).toContain('Damage a second with Infernal Cry');
    expect(v.get('IC')?.stats?.summary).toContain('Empowers 2 melee attacks per cry');
    expect(v.get('BL')?.stats?.summary).toContain('Curse aura holding Vulnerability and Repulsion');
  });
});
