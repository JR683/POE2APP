// P13a: the campaign data and the tracker view. Lines are the same Client.txt lines Game Log already reads; ticks are plain ids.
import { describe, expect, it } from 'vitest';
import { ACTS, BUFFS, ICONS, MILESTONES, ZONES, zoneKey } from './campaignData';
import { actForLevel, campaignView, cleanChecked, toggleChecked, viewFromLines } from './campaignLib';

const P = '2026/12/12 10:00:03 123456789 abcdef12 [INFO Client 1234] ';
const D = '2026/12/12 10:00:02 123456700 abcdef12 [DEBUG Client 1234] ';
const area = (lvl: number, id: string): string => D + 'Generating level ' + lvl + ' area "' + id + '" with seed 77';
const enter = (zone: string): string => P + ': You have entered ' + zone + '.';
const up = (lvl: number): string => P + ': Jerry (Witch) is now level ' + lvl;
const find = <T extends { id: string }>(xs: T[], id: string): T => xs.find((x) => x.id === id) as T;

describe('P13a campaign data', () => {
  it('has six acts with unique ids, known icons, tooltips, and every zone found in its own act', () => {
    expect(ACTS.map((a) => a.town)).toEqual(['Clearfell Encampment', 'The Ardura Caravan', 'Ziggurat Encampment', 'Kingsmarch', 'The Hideaway', 'All That Remains']);
    const all = [...MILESTONES, ...BUFFS];
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    for (const x of all) {
      expect(ICONS).toContain(x.icon);
      expect(x.tooltip.length).toBeGreaterThan(20);
      if (x.zone) expect(ZONES[zoneKey(x.zone)]?.act).toBe(x.act);
      expect(/^[\x20-\x7e]+$/.test(x.title + x.tooltip)).toBe(true);
    }
    expect(MILESTONES.filter((m) => m.kind === 'final').map((m) => m.act)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(MILESTONES.filter((m) => m.kind === 'town').map((m) => m.zone)).toEqual(ACTS.map((a) => a.town));
  });

  it('adds the permanent rewards up to the guides: 24 passive points and 100 Spirit, Acts 5 and 6 marked as one guide only', () => {
    const v = campaignView({ char: '', cls: '', level: null, zone: null }, []);
    expect(v.counts.passivePoints).toEqual({ done: 0, total: 24 });
    expect(v.counts.spirit).toEqual({ done: 0, total: 100 });
    expect(BUFFS.filter((b) => b.check).map((b) => b.act)).toEqual([5, 5, 5, 5, 6, 6]);
    expect(BUFFS.filter((b) => b.act <= 4).every((b) => !b.check)).toBe(true);
    expect(find(BUFFS, 'b1-king-in-the-mists')).toMatchObject({ kind: 'item-buff', icon: 'spirit', reward: '+30 Spirit', zone: 'Freythorn' });
    expect(find(BUFFS, 'b3-venom-draught').tooltip).toContain('check before you choose');
  });

  it('maps an area level to an act, and maps and zero to none', () => {
    expect([actForLevel(1), actForLevel(15), actForLevel(16), actForLevel(31), actForLevel(33), actForLevel(50), actForLevel(60), actForLevel(64)]).toEqual([1, 1, 2, 2, 3, 4, 5, 6]);
    expect([actForLevel(65), actForLevel(80), actForLevel(0), actForLevel(null)]).toEqual([null, null, null, null]);
  });
});

describe('P13a campaign view', () => {
  it('reads zone, area level and level-ups from Client.txt lines into act, zone, levels and the level check', () => {
    const v = viewFromLines([up(19), area(21, 'G2_4'), enter('Keth')], []);
    expect(v).toMatchObject({ act: 2, chapter: 'Vastiri desert', town: 'The Ardura Caravan', source: 'zone', zone: 'Keth', monsterLevel: 21, levelSource: 'log', char: 'Jerry', cls: 'Witch', charLevel: 19, delta: -2, state: 'ok', inTown: false });
    expect(v.headline).toBe('Act 2: Vastiri desert - Keth, area level 21 - you are level 19');
    expect(viewFromLines([up(10), area(21, 'G2_4'), enter('Keth')], []).state).toBe('under');
    expect(viewFromLines([up(30), area(21, 'G2_4'), enter('Keth')], [])).toMatchObject({ state: 'over', delta: 9 });
    expect(viewFromLines([up(30), enter('Keth')], [])).toMatchObject({ monsterLevel: 21, levelSource: 'table', delta: 9 });
  });

  it('falls back to the area level for a zone the table lacks, and gives no act in a hideout or a map', () => {
    expect(viewFromLines([area(36, 'X'), enter('Some New Zone')], [])).toMatchObject({ act: 3, source: 'level', monsterLevel: 36 });
    expect(viewFromLines([area(80, 'MapX'), enter('Example Map')], [])).toMatchObject({ act: null, source: null, milestones: [], buffs: [] });
    expect(viewFromLines([], [])).toMatchObject({ act: null, zone: null, state: 'unknown', headline: 'no zone yet' });
  });

  it('ticks a town by itself, keeps manual ticks, and raises what is waiting in the zone you are in', () => {
    const lines = [enter('Clearfell Encampment'), up(8), enter('Hunting Grounds')];
    const v = viewFromLines(lines, ['b1-crowbell']);
    expect(find(v.allMilestones, 'm1-clearfell-encampment')).toMatchObject({ done: true, auto: true });
    expect(find(v.allBuffs, 'b1-crowbell')).toMatchObject({ done: true, auto: false, here: true });
    expect(v.attention).toEqual([]);
    const w = viewFromLines(lines, []);
    expect(w.attention.map((x) => x.id)).toEqual(['b1-crowbell']);
    expect(w.counts.milestonesAct).toEqual({ done: 1, total: 9 });
    expect(w.milestones.every((m) => m.act === 1)).toBe(true);
    expect(w.counts.buffsAct.total).toBe(5);
    expect(v.counts.passivePoints.done).toBe(2);
  });

  it('cleans and toggles the saved ids', () => {
    expect(cleanChecked(['b1-crowbell', 'nope', 7, 'b1-crowbell', 'b3-venom-draught'])).toEqual(['b1-crowbell', 'b3-venom-draught']);
    expect(toggleChecked(['b1-crowbell'], 'b1-crowbell')).toEqual([]);
    expect(toggleChecked([], 'b1-crowbell')).toEqual(['b1-crowbell']);
  });
});
