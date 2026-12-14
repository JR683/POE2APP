// ATK10: 1.0 Added Attack Time (before attack speed) and the minimum use time. Jerry's Leap Slam level 9 on Sadist's Mercy (1.86 a second), +10% speed.
import { describe, expect, it } from 'vitest';
import tableRaw from '../../../data/gems/mod-lines.json?raw';
import timeRaw from '../../../data/patch/added-attack-time.json?raw';
import type { GearItem } from '../gear';
import type { ActiveEntry } from '../gemDataLib';
import { parseModTable } from '../modLinesLib';
import type { SkillData, SkillEntry } from '../skillDataLib';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import type { GemSet } from './gemLoader';
import { buildModPool } from './modPool';
import { attackTimeOf, mainSkillUse, NO_TIME, parseTimeFile, skillHit } from './skillMaths';
import type { Offence } from './skills';
import { OFFENCE, SET, WS } from './other.fixture';

const st = (stat: string, values: number) => ({ stat, values });
function sk(name: string, part: string, stats: { stat: string; values: number }[]): ActiveEntry {
  return { effect: 'LeapSlamPlayer', name, types: ['Attack', 'Melee', 'Slam'], levels: {}, sets: [{ label: part, flags: ['attack'], stats }] } as unknown as ActiveEntry;
}
const ent = (name: string, part: string, speed: number, cooldown = 0): SkillEntry => ({ name, part, weapons: ['One Hand Mace'], mult: 2, speed, cooldown, uses: 1 });
const DIST = st('skill_added_attack_time_by_distance_ms', 500);
const LEAP05 = sk('Leap Slam', 'Leap Slam', [st('total_attack_time_+_ms', 650), DIST]);
const LEAP10 = sk('Leap Slam', 'Leap Slam', [st('skill_minimum_use_time_ms', 650), DIST]);
const D = ent('Leap Slam', 'Leap Slam', 0);
const FH = sk('Forge Hammer', 'Impact', []);
const FH10 = ent('Forge Hammer', 'Impact', 0, 8);
const JERRY = 1 / (1 / 1.86 + 0.65);

describe('ATK10: where the attack time comes from', () => {
  it('0.5: Total Attack Time from the gem data, after attack speed, as before', () => {
    expect(attackTimeOf(LEAP05, D, 9)).toEqual({ ...NO_TIME, ms: 650, from: 'the gem data' });
  });
  it('1.0: 0.65 s from the file, before attack speed, the minimum use time from the gem data', () => {
    const t = attackTimeOf(LEAP10, D, 9);
    expect([t.ms, t.scales, t.minMs, t.from]).toEqual([650, true, 650, 'the 1.0.0 patch notes, from patch 1.0.0']);
    expect(t.note).toBe('a long leap adds up to 0.5 s more (not counted)');
  });
  it("the gem data's own Added Attack Time stat wins as soon as it has one", () => {
    const t = attackTimeOf(sk('Leap Slam', 'Leap Slam', [st('additional_weapon_base_attack_time_ms', 700)]), D, 9);
    expect([t.ms, t.scales, t.from]).toEqual([700, true, 'the gem data']);
  });
  it('the file only counts for gem data with its attack speed; no gem skill, nothing; no number, not worked out yet', () => {
    expect(attackTimeOf(FH, FH10, 20).ms).toBe(300);
    expect(attackTimeOf(FH, ent('Forge Hammer', 'Impact', -30, 8), 20)).toEqual(NO_TIME);
    expect(attackTimeOf(undefined, D, 9)).toEqual(NO_TIME);
    const none = parseTimeFile('{"schema": 1, "id": "x", "patchFrom": "1.0.0", "source": {"title": "t", "url": "https://x"}, "skills": [{"skill": "Rolling Slam", "addedMs": null, "speed": 0, "claim": "Not worked out yet"}]}');
    const t = attackTimeOf(sk('Rolling Slam', 'Rolling Slam', []), ent('Rolling Slam', 'Rolling Slam', 0), 10, none);
    expect([t.ms, t.note]).toEqual([0, "Rolling Slam's added attack time (not worked out yet)"]);
  });
  it('the file: patchFrom 1.0.0, a source, and every number in its quoted line', () => {
    const f = parseTimeFile(timeRaw)!;
    expect([f.id, f.patchFrom, f.source.url.startsWith('https://')]).toEqual(['added-attack-time', '1.0.0', true]);
    for (const s of f.skills) expect(s.claim).toContain(s.addedMs === null ? 'Not worked out yet' : `${s.addedMs / 1000} second`);
    expect(parseTimeFile('{"schema": 2}')).toBeNull();
  });
});

describe('ATK10: the rate', () => {
  it('Leap Slam: 0.5 gives 0.878, 1.0 gives 1.10 / (1 / 1.86 + 0.65) = 0.926, at most 1 / 0.65 s', () => {
    expect(skillHit(D, 9, WS!, {}, 650, 1.1).freeRate).toBeCloseTo(1 / (1 / (1.86 * 1.1) + 0.65), 9);
    expect(skillHit(D, 9, WS!, {}, attackTimeOf(LEAP10, D, 9), 1.1).freeRate).toBeCloseTo(1.1 * JERRY, 9);
    expect(skillHit(D, 9, WS!, {}, attackTimeOf(LEAP10, D, 9), 3).freeRate).toBeCloseTo(1 / 0.65, 9);
  });
  it('Forge Hammer on 1.0: 1 / (1 / 1.86 + 0.3) free, the 8 s cooldown still holds it to 0.125', () => {
    const h = skillHit(FH10, 20, WS!, {}, attackTimeOf(FH, FH10, 20));
    expect([h.freeRate.toFixed(3), h.rate]).toEqual(['1.194', 0.125]);
  });
});

describe("ATK10: Jerry's Leap Slam card on 1.0 gem data", () => {
  it('0.93 a second, the tile, the maths line and the not counted leap', () => {
    const G = SET.gems!;
    const gem = { ...G.gems[0], id: 'G/LeapSlamPlayer', effect: 'LeapSlamPlayer', support: false };
    const set = { ...SET, gems: { ...G, gems: [...G.gems, gem] }, skills: { ...SET.skills!, skills: [...SET.skills!.skills, LEAP10] } } as unknown as GemSet;
    const g0 = { ...OFFENCE.groups[0], name: 'Leap Slam', level: 9, gemId: 'G/LeapSlamPlayer', supports: [] };
    const o = { ...OFFENCE, groups: [g0, ...OFFENCE.groups.slice(1)] } as unknown as Offence;
    const gear = [{ slot: 'Gloves', name: 'G', lines: [{ text: '10% increased Attack Speed', kind: 'explicit' }] }] as unknown as GearItem[];
    const pool = buildModPool({ gear, offence: { weaponSet: 1 as const }, weaponClass: 'One Hand Mace' }, null, parseModTable(JSON.parse(tableRaw))!);
    const b = makeBasis({ o, set, pool, pick: { enemy: 'boss', ticks: [] }, level: 80, weapon: WS?.damage });
    const data = { schema: 1, source: 's', commit: null, skills: [D] } as unknown as SkillData;
    const v = attackView(mainSkillUse(o, set), b, { skills: data, ws: WS, cls: 'One Hand Mace' }, 'one')!;
    expect(v.result.usesPerSecond).toBeCloseTo(1.1 * JERRY, 9);
    const t = v.tiles.find((x) => x.label === 'Uses a second')!;
    expect([t.value, t.sub]).toEqual([
      '0.93',
      'weapon 1.86 a second, the skill adds 0.65 s to each attack before attack speed, at least 0.65 s a use, skill +0%, supports, tree and gear +10%',
    ]);
    expect(v.maths[1]).toBe('attacks a second: 1.10 / (1 / 1.86 + 0.65) = 0.926');
    expect(JSON.stringify(v)).toContain('a long leap adds up to 0.5 s more (not counted)');
  });
});
