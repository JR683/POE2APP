// HIT5: Aftershock II. Its chance of an aftershock is worked out, but only when "count aftershocks" is ticked (off by default,
// Path of Building does not count it); and the Gem checks block gives each support of a weapon attack its own status.
import { describe, expect, it } from 'vitest';
import type { SupportEntry } from '../gemDataLib';
import { classifyStat, coverage } from '../gemRulesLib';
import { AFTERSHOCK_TICK, supportRows } from './atkSupports';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import { gemChecks } from './gemChecks';
import type { GemSet } from './gemLoader';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import { sumSupports } from './supportMaths';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const HEAVY = 'enemy is heavy-stunned';
function sup(name: string, requires: string[], stats: object[]): SupportEntry {
  return { effect: `S${name}`, name, family: name, requires, excludes: [], adds: [], stats, flags: [] } as unknown as SupportEntry;
}
const gem = (name: string, effect: string) => ({
  id: `G/${effect}`,
  name,
  effect,
  support: true,
  gemType: '',
  tags: [],
  tier: 1,
  req: [0, 0, 0],
  maxLevel: 20,
  weapons: [],
});
const AFTER = sup('Aftershock II', ['Slam'], [{ stat: 'slam_aftershock_chance_%', values: 35 }]);
const OPEN = sup('Open Support', ['Attack'], [{ stat: 'no_rule_for_this_stat_at_all', values: 1 }]);
const LIST = [AFTER, OPEN];
const base = SET.gems!;
const SET2 = { ...SET, gems: { ...base, gems: [...base.gems, ...LIST.map((s) => gem(s.name, s.effect))], supports: LIST } } as unknown as GemSet;
const NAMES = LIST.map((s) => s.name);
const OFF = {
  ...OFFENCE,
  groups: [{ ...OFFENCE.groups[0], supports: NAMES, supportLevels: NAMES.map(() => 1) }, ...OFFENCE.groups.slice(1)],
} as unknown as Offence;
const A = { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace' };
function basis(ticks: string[], o: Offence = OFF, set: GemSet = SET2) {
  return makeBasis({ o, set, pool: POOL, pick: { enemy: 'boss', ticks }, level: 80, armourK: 10, weapon: WS?.damage });
}
const view = (ticks: string[] = [], o: Offence = OFF, set: GemSet = SET2) => attackView(damageUse(o, set).use, basis(ticks, o, set), A, 'one')!;
const plain = {
  ...OFFENCE,
  groups: [{ ...OFFENCE.groups[0], supports: [], supportLevels: [] }, ...OFFENCE.groups.slice(1)],
} as unknown as Offence;
const perSecond = (v: ReturnType<typeof view>) => v.result.perSecond.one;
const rowOf = (v: ReturnType<typeof view>, name: string) => v.rows.find((r) => r.gem === name)!;

describe('HIT5: the rule and the sum', () => {
  it('slam_aftershock_chance_% is read as a chance of an aftershock, not as a damage change', () => {
    const r = classifyStat(SET2.rules, 'slam_aftershock_chance_%');
    expect([r?.id, r?.effect, r?.params?.pobCounts]).toEqual(['aftershock.chance', 'aftershockChance', false]);
    const s = sumSupports([{ support: AFTER, level: 1 }], ['Attack', 'Slam'], 'attack', SET2.rules);
    expect([s.aftershock, s.notCounted, s.more.physical, s.inc.physical]).toEqual([35, [], 1, 0]);
    const types = ['Attack', 'Melee'];
    expect(sumSupports([{ support: AFTER, level: 1 }], types, 'attack', SET2.rules).notFitting).toEqual(['Aftershock II']);
  });
  it('the gem data check counts it as a rule that is used', () => {
    const c = coverage({ dataPatch: '0.5.5.10', gems: [], prints: {}, supports: [AFTER] }, SET2.rules);
    expect([c.unknown, c.counted]).toEqual([[], ['Aftershock II']]);
  });
});

describe('HIT5: the tick on the Aftershock II row', () => {
  const off = view();
  const on = view([AFTERSHOCK_TICK]);
  it('off by default: the row says so and carries the tick, Path of Building does not count it', () => {
    const r = rowOf(off, 'Aftershock II');
    expect([r.fx.map((f) => f.text), r.tick, r.pob, r.hit, r.off]).toEqual([
      ['35% chance a slam repeats, off until ticked'],
      { line: 'count aftershocks', on: false },
      true,
      '\u2014',
      true,
    ]);
  });
  it('off: the damage is what it is without the support, and the Not counted line names it', () => {
    expect(perSecond(off)).toBeCloseTo(perSecond(view([], plain, SET)), 6);
    expect(off.notCounted).toContain(`Aftershock II's aftershock chance (off until you tick "${AFTERSHOCK_TICK}")`);
    expect(off.open).toEqual(['Open Support']);
  });
  it('ticked: 35% more hits a second, the hit itself unchanged, the row counted', () => {
    expect(perSecond(on) / perSecond(off)).toBeCloseTo(1.35, 6);
    expect(on.result.hitsPerUse.one / off.result.hitsPerUse.one).toBeCloseTo(1.35, 6);
    expect(on.result.perHit).toBeCloseTo(off.result.perHit, 6);
    const r = rowOf(on, 'Aftershock II');
    expect([r.fx.map((f) => f.text), r.tick?.on, r.off, r.hit]).toEqual([['35% chance a slam repeats, counted as another full hit'], true, false, r.hit]);
    expect(r.hit).not.toBe('\u2014');
    expect(on.notCounted).not.toContain('aftershock chance');
  });
  it('with Seismic Cry ticked too, the 35% is added to its one extra aftershock', () => {
    const seis = view([HEAVY]);
    const both = view([HEAVY, AFTERSHOCK_TICK]);
    expect(perSecond(both) / perSecond(seis)).toBeCloseTo(2.35 / 2, 6);
  });
  it('the rows function alone: the totals and the supports it came from', () => {
    const use = damageUse(OFF, SET2).use;
    const rows = supportRows(use, SET2.rules, () => 1, true);
    expect([rows.aftershock, rows.aftershockFrom, rows.open]).toEqual([35, ['Aftershock II'], ['Open Support']]);
  });
});

describe('HIT5: the Gem checks block on a weapon attack', () => {
  const b = basis([]);
  const why = (v: ReturnType<typeof gemChecks>) => v.rows.filter((r) => r.kind.includes('supports')).map((r) => [r.names, r.status]);
  it('without the list of open supports it keeps the old line for every support', () => {
    const v = gemChecks(b, 'Forge Hammer', true, []);
    expect(why(v)).toEqual([[['Aftershock II', 'Open Support'], 'nc']]);
    expect(v.rows.find((r) => r.kind.includes('supports'))?.why).toBe('supports on weapon attacks are not counted yet');
  });
  it('with it, only the support with a stat not worked out yet is not counted here', () => {
    const v = gemChecks(b, 'Forge Hammer', true, [], ['Open Support']);
    const rows = v.rows.filter((r) => r.kind.includes('supports'));
    expect(rows.map((r) => [r.names, r.status === 'nc'])).toEqual([
      [['Aftershock II'], false],
      [['Open Support'], true],
    ]);
    expect(rows[1].why).toContain('not worked out yet');
  });
  it('the other cards in the block still read as before', () => {
    const a = gemChecks(b, 'Forge Hammer', true, []);
    const c = gemChecks(b, 'Forge Hammer', true, [], []);
    expect(c.rows.filter((r) => !r.kind.includes('supports'))).toEqual(a.rows.filter((r) => !r.kind.includes('supports')));
  });
});
