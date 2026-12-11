// HIT2: Leap Slam level 9 on Sadist's Mercy (1.86 a second) with Jerry's speed lines: -5%, +4% Skill Speed, +8% and +3% with One Handed Weapons.
import { describe, expect, it } from 'vitest';
import tableRaw from '../../../data/gems/mod-lines.json?raw';
import type { GearItem } from '../gear';
import type { ActiveEntry } from '../gemDataLib';
import { parseModTable } from '../modLinesLib';
import type { SkillData } from '../skillDataLib';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import type { GemSet } from './gemLoader';
import { buildModPool, pickPool, weaponFits } from './modPool';
import { attackMissing } from './pobCheck';
import { mainSkillUse, skillHit } from './skillMaths';
import { buildSourcesView } from './sourcesView';
import type { Offence } from './skills';
import { speedMod } from './treeGear';
import { OFFENCE, SET, WS } from './other.fixture';

const TABLE = parseModTable(JSON.parse(tableRaw))!;
const ST = [{ stat: 'total_attack_time_+_ms', values: 650 }];
const TYPES = ['Attack', 'Area', 'Melee', 'Slam', 'Jumping'];
const SS = [{ label: 'Leap Slam', flags: ['attack'], stats: ST }];
const LEAP = {
  effect: 'LeapSlamPlayer',
  name: 'Leap Slam',
  types: TYPES,
  levels: {},
  sets: SS,
} as unknown as ActiveEntry;
const D = {
  name: 'Leap Slam',
  part: 'Leap Slam',
  weapons: ['One Hand Mace'],
  mult: 2,
  speed: 0,
  cooldown: 0,
  uses: 1,
};
const DATA = { schema: 1, source: 's', commit: null, skills: [D] } as unknown as SkillData;
const G = SET.gems!;
const GEM = { ...G.gems[0], id: 'G/LeapSlamPlayer', effect: 'LeapSlamPlayer', support: false };
const SET2 = {
  ...SET,
  gems: { ...G, gems: [...G.gems, GEM] },
  skills: { ...SET.skills!, skills: [...SET.skills!.skills, LEAP] },
} as unknown as GemSet;
const G0 = { ...OFFENCE.groups[0], name: 'Leap Slam', level: 9, gemId: 'G/LeapSlamPlayer', supports: [] };
const OFF = { ...OFFENCE, groups: [G0, ...OFFENCE.groups.slice(1)] } as unknown as Offence;
const LINES = [
  '5% reduced Attack Speed',
  '4% increased Skill Speed',
  '8% increased Attack Speed with One Handed Weapons',
  '3% increased Attack Speed with One Handed Weapons',
  '100% increased Physical Damage',
  '10% increased Damage with One Handed Weapons',
];
const GEAR = [
  { slot: 'Gloves', name: 'G', lines: LINES.map((text) => ({ text, kind: 'explicit' })) },
] as unknown as GearItem[];
const OPT = { gear: GEAR, offence: { weaponSet: 1 as const } };
const poolOf = (c: string | null) => buildModPool({ ...OPT, weaponClass: c }, null, TABLE);
const use = mainSkillUse(OFF, SET2);
const speedOf = (cls: string | null) => pickPool(poolOf(cls).lines, TYPES, 'attack', []).speedInc;
const num = (s: string) => Number(s.replace(/,/g, ''));
const viewOf = (cls: string | null) => {
  const b = makeBasis({
    o: OFF,
    set: SET2,
    pool: poolOf(cls),
    pick: { enemy: 'boss', ticks: [] },
    level: 80,
    weapon: WS?.damage,
  });
  return attackView(use, b, { skills: DATA, ws: WS, cls: 'One Hand Mace' }, 'one')!;
};
const RATE = 1 / (1 / (WS!.attackRate * 1.1) + 0.65);

describe('HIT2: the weapon decides the lines that depend on it', () => {
  it('weaponFits reads the weapon words and leaves other conditions alone', () => {
    const f = weaponFits;
    expect([f('with One Handed Weapons', 'One Hand Mace'), f('with One Handed Weapons', 'Bow')]).toEqual([
      true,
      false,
    ]);
    expect([f('with One Handed Melee Weapons', 'Wand'), f('with Two Handed Weapons', 'Warstaff')]).toEqual([
      false,
      true,
    ]);
    expect([
      f('with Maces', 'Two Hand Mace'),
      f('while wielding a Quarterstaff', 'Warstaff'),
      f('with Axes', 'Bow'),
    ]).toEqual([true, true, false]);
    expect([f('against Heavy Stunned Enemies', 'Bow'), f('Bonded', 'Bow')]).toEqual([null, null]);
  });
  it('a mace counts the one handed lines and drops the bow line; no class leaves them as conditions', () => {
    const st = (cls: string | null) => poolOf(cls).lines.map((l) => l.status);
    expect(st('One Hand Mace')).toEqual(Array(6).fill('counted'));
    expect(st('Bow')).toEqual(['counted', 'counted', 'other', 'other', 'counted', 'other']);
    expect(st(null).filter((s) => s === 'condition')).toHaveLength(3);
    expect([speedOf('One Hand Mace'), speedOf('Bow'), speedOf(null)]).toEqual([10, -1, -1]);
  });
});

describe('HIT2: the attack rate the way Path of Building works it out', () => {
  it('speedMod rounds to two places and skillHit adds the time after the speed', () => {
    expect([speedMod(10, 1), speedMod(-1, 1), speedMod(3.3, 1), speedMod(8, 1.1)]).toEqual([
      1.1, 0.99, 1.03, 1.19,
    ]);
    expect(skillHit(D, 9, WS!, {}, 650, 1.1).freeRate).toBeCloseTo(RATE, 9);
  });
  it('the damage card shows 0.88 a second, with the sum in the maths and the reason on the tile', () => {
    const v = viewOf('One Hand Mace');
    expect(v.result.usesPerSecond).toBeCloseTo(0.878, 3);
    const t = v.tiles.find((x) => x.label === 'Uses a second')!;
    expect(t.value).toBe('0.88');
    expect(t.sub).toBe(
      'weapon 1.86 a second, the skill adds 0.65 s to each attack, skill +0%, supports, tree and gear +10%',
    );
    expect(v.maths[1]).toBe('attacks a second: 1 / (1 / (1.86 \u00d7 1.10) + 0.65) = 0.878');
  });
});

describe('HIT2: the passive tree and gear row', () => {
  const v = viewOf('One Hand Mace');
  it('the row says what the lines add and what is left to a condition', () => {
    const row = v.rows[v.rows.length - 1];
    expect([row.gem, row.sub, row.off, row.hit]).toEqual([
      'Passive tree and gear',
      '6 lines counted \u00b7 0 need a condition',
      false,
      v.before,
    ]);
    expect(row.fx.map((f) => f.text)).toEqual(['+110% increased damage', '+10% attack speed']);
    expect(viewOf(null).rows[1].sub).toBe('3 lines counted \u00b7 3 need a condition');
  });
  it('the hit and the damage a second include the lines; the row before does not', () => {
    const open = viewOf(null);
    expect(num(v.before) / num(open.before)).toBeCloseTo(2.1 / 2, 2);
    expect(v.rows[0].hit).toBe(open.rows[0].hit);
    expect(v.result.perSecond.one).toBeCloseTo(v.result.perUse.one * v.result.usesPerSecond, 6);
  });
  it('the Where the damage comes from sentence uses the same numbers, with no weapon line left to tick', () => {
    const asm = { pack: 3, allProjectilesHit: false };
    const s = buildSourcesView(use, SET2, poolOf('One Hand Mace'), [], asm, { ws: WS!, skills: DATA });
    expect(s.hit[0]).toBe('Hit with passive tree and gear: ');
    expect(Math.abs(num(s.hit[1]) - num(v.before))).toBeLessThanOrEqual(0.5);
    expect(s.hit[2]).toContain('with the weapon, skill and supports alone');
    expect(s.hit[2]).toContain('0.878 a second');
    expect(s.conditions).toEqual([]);
    const open = buildSourcesView(use, SET2, poolOf(null), [], asm, { ws: WS!, skills: DATA });
    expect(open.conditions.map((c) => c.line)).toContain('8% increased Attack Speed with One Handed Weapons');
  });
  it('the check no longer waits for tree lines', () => {
    expect(attackMissing(['Crater'])).toEqual(['supports on weapon attacks (Crater)', 'critical hits']);
  });
});
