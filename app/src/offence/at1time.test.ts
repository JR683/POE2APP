// AT1: Path of Building's Added Attack Time (additionalAttackTime in the gem skill data, in seconds) is the skill's own attack time; the
// file of patch note numbers is only the fallback for gem data that has none. PoB: base time = 1 / (weapon rate x skill speed) + added / skill speed.
import { describe, expect, it } from 'vitest';
import tableRaw from '../../../data/gems/mod-lines.json?raw';
import skillsRaw from '../../../data/game/gem-skills.json?raw';
import type { GearItem } from '../gear';
import type { ActiveEntry } from '../gemDataLib';
import { parseModTable } from '../modLinesLib';
import type { SkillData, SkillEntry } from '../skillDataLib';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import type { GemSet } from './gemLoader';
import { buildModPool } from './modPool';
import { attackTimeOf, mainSkillUse, NO_TIME, skillHit } from './skillMaths';
import type { Offence } from './skills';
import { OFFENCE, SET, WS } from './other.fixture';

const st = (stat: string, values: number) => ({ stat, values });
function gs(name: string, levels: Record<string, number | number[]>, stats: { stat: string; values: number }[] = []): ActiveEntry {
  return { effect: name + 'Player', name, types: ['Attack', 'Melee'], levels, sets: [{ label: name, flags: ['attack'], stats }] } as unknown as ActiveEntry;
}
const ent = (name: string, speed = 0): SkillEntry => ({ name, part: name, weapons: ['One Hand Mace'], mult: 2, speed, cooldown: 0, uses: 1 });
// The 10 attack skills the file of patch notes never had, with the numbers Path of Building 0.26.0 gives them (seconds).
const MISSING: [string, number][] = [
  ['Boneshatter', 0.45], ['Earthquake', 0.2], ['Plasma Blast', 2], ['Bloodied Blade', 0.5], ["Gladiator's Prowess", 0.45],
  ['Sand Scour', 0.25], ['Gathering Storm', 0.8], ['Whirling Blades', 0.6], ['Righteous Descent', 2.5], ["Tasalio's Charge", 0.15],
];

describe('AT1: the added attack time from the gem data', () => {
  it('counts the 10 skills the file never had: the number in seconds as ms, before attack speed', () => {
    for (const [name, sec] of MISSING) {
      const t = attackTimeOf(gs(name, { additionalAttackTime: sec }), ent(name), 10);
      expect([name, t.ms, t.scales, t.from]).toEqual([name, Math.round(sec * 1000), true, 'the gem data']);
    }
  });
  it('wins over the file: Shattering Spite is 500 (the notes said 450), Rolling Slam is 1000 (the notes gave none)', () => {
    expect(attackTimeOf(gs('Shattering Spite', { additionalAttackTime: 0.5 }), ent('Shattering Spite'), 10).ms).toBe(500);
    expect(attackTimeOf(gs('Rolling Slam', { additionalAttackTime: 1 }), ent('Rolling Slam'), 10)).toEqual({ ...NO_TIME, ms: 1000, scales: true, from: 'the gem data' });
  });
  it('the file is the fallback for gem data without the number, now with 500 and 1000', () => {
    const a = attackTimeOf(gs('Shattering Spite', {}), ent('Shattering Spite'), 10);
    expect([a.ms, a.scales, a.from]).toEqual([500, true, 'the 1.0.0 patch notes, from patch 1.0.0']);
    expect(attackTimeOf(gs('Rolling Slam', {}), ent('Rolling Slam'), 10)).toMatchObject({ ms: 1000, scales: true, note: '' });
  });
  it('a number for each gem level is read at the gem level; zero or none is no number', () => {
    const g = gs('Rake', { additionalAttackTime: [0.5, 0.4, 0.3] });
    expect([1, 2, 3, 9].map((l) => attackTimeOf(g, ent('Rake'), l).ms)).toEqual([500, 400, 300, 300]);
    expect(attackTimeOf(gs('Nothing', { additionalAttackTime: 0 }), ent('Nothing'), 5)).toEqual(NO_TIME);
    expect(attackTimeOf(gs('Nothing', {}), ent('Nothing'), 5)).toEqual(NO_TIME);
    expect(attackTimeOf({ effect: 'N', name: 'N', types: [], sets: [] } as unknown as ActiveEntry, ent('N'), 5)).toEqual(NO_TIME);
  });
  it('the skill own attack speed divides it as Path of Building does: Bloodied Blade, -10% speed, 0.5 s', () => {
    const e = ent('Bloodied Blade', -10);
    const t = attackTimeOf(gs('Bloodied Blade', { additionalAttackTime: 0.5, attackSpeedMultiplier: -10 }), e, 10);
    expect(t.ms).toBeCloseTo(500 / 0.9, 3);
    const h = skillHit(e, 10, WS!, {}, t, 1);
    expect(h.freeRate).toBeCloseTo(1 / ((1 / WS!.attackRate + 0.5) / 0.9), 5);
  });
  it('the older gem data keeps working: the 0.5 and early 1.0 attack time stats come first', () => {
    const own = gs('Leap Slam', { additionalAttackTime: 0.65 }, [st('additional_weapon_base_attack_time_ms', 700)]);
    expect(attackTimeOf(own, ent('Leap Slam'), 9)).toMatchObject({ ms: 700, scales: true, from: 'the gem data' });
    const total = gs('Leap Slam', { additionalAttackTime: 0.65 }, [st('total_attack_time_+_ms', 650)]);
    expect(attackTimeOf(total, ent('Leap Slam'), 9)).toEqual({ ...NO_TIME, ms: 650, from: 'the gem data' });
  });
  it('the Leap Slam card is the same from the gem data: 0.93 a second, the minimum use time, the leap not counted', () => {
    const leap = gs('Leap Slam', { additionalAttackTime: 0.65 }, [st('skill_minimum_use_time_ms', 650), st('skill_added_attack_time_by_distance_ms', 500)]);
    expect(attackTimeOf(leap, ent('Leap Slam'), 9)).toEqual({ ...NO_TIME, ms: 650, scales: true, minMs: 650, from: 'the gem data', note: 'a long leap adds up to 0.5 s more (not counted)' });
    const G = SET.gems!;
    const gem = { ...G.gems[0], id: 'G/LeapSlamPlayer', effect: 'LeapSlamPlayer', support: false };
    const skill = { ...leap, effect: 'LeapSlamPlayer' };
    const set = { ...SET, gems: { ...G, gems: [...G.gems, gem] }, skills: { ...SET.skills!, skills: [...SET.skills!.skills, skill] } } as unknown as GemSet;
    const g0 = { ...OFFENCE.groups[0], name: 'Leap Slam', level: 9, gemId: 'G/LeapSlamPlayer', supports: [] };
    const o = { ...OFFENCE, groups: [g0, ...OFFENCE.groups.slice(1)] } as unknown as Offence;
    const gear = [{ slot: 'Gloves', name: 'G', lines: [{ text: '10% increased Attack Speed', kind: 'explicit' }] }] as unknown as GearItem[];
    const pool = buildModPool({ gear, offence: { weaponSet: 1 as const }, weaponClass: 'One Hand Mace' }, null, parseModTable(JSON.parse(tableRaw))!);
    const b = makeBasis({ o, set, pool, pick: { enemy: 'boss', ticks: [] }, level: 80, weapon: WS?.damage });
    const data = { schema: 1, source: 's', commit: null, skills: [ent('Leap Slam')] } as unknown as SkillData;
    const v = attackView(mainSkillUse(o, set), b, { skills: data, ws: WS, cls: 'One Hand Mace' }, 'one')!;
    const t = v.tiles.find((x) => x.label === 'Uses a second')!;
    expect([t.value, t.sub]).toEqual([
      '0.93',
      'weapon 1.86 a second, the skill adds 0.65 s to each attack before attack speed, at least 0.65 s a use, skill +0%, supports, tree and gear +10%',
    ]);
    expect(v.maths[1]).toBe('attacks a second: 1.10 / (1 / 1.86 + 0.65) = 0.926');
    expect(JSON.stringify(v)).toContain('a long leap adds up to 0.5 s more (not counted)');
  });
});

describe('AT1: the fetched gem data', () => {
  const DATA = JSON.parse(skillsRaw) as { skills: ActiveEntry[] };
  const has = DATA.skills.filter((s) => typeof s.levels?.additionalAttackTime === 'number' && s.levels.additionalAttackTime > 0);
  it('every attack skill with an additionalAttackTime counts it from the gem data', () => {
    for (const s of has) {
      const speed = typeof s.levels.attackSpeedMultiplier === 'number' ? s.levels.attackSpeedMultiplier : 0;
      const t = attackTimeOf(s, ent(s.name, speed), 10);
      expect([s.name, t.from, t.scales, Math.abs(t.ms - ((s.levels.additionalAttackTime as number) * 1000) / (1 + speed / 100)) < 0.01]).toEqual([s.name, 'the gem data', true, true]);
    }
  });
});
