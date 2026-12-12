// O8d: physical converted to another type (Charged Slash 75% to lightning) and the dual wielding attack time line with Sand Scour.
import { describe, expect, it } from 'vitest';
import type { ActiveEntry } from '../gemDataLib';
import type { SkillEntry } from '../skillDataLib';
import { convOf, convertRanges } from './convert';
import { DUAL_LESS } from './dualWield';
import type { PoolMods } from './modPool';
import { WS } from './other.fixture';
import type { MainUse } from './skillMaths';
import { atkPick, timeText } from './treeGear';
import { evaluate } from './useModel';
import type { WeaponStats } from './weapon';

const TOL = 'active_skill_base_physical_damage_%_to_convert_to_lightning';
const sk = (label: string, stats: { stat: string; values: number }[]) => ({ effect: 'X', name: label, types: ['Attack', 'Melee'], levels: {}, sets: [{ label, flags: [], stats }] }) as unknown as ActiveEntry;
const pool = (inc: Partial<Record<string, number>>): PoolMods => ({ inc: { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0, ...inc }, more: { physical: 1, fire: 1, cold: 1, lightning: 1, chaos: 1 }, speedInc: 0 }) as unknown as PoolMods;
const hit = (inc: Partial<Record<string, number>>) => evaluate({ skill: sk('Base', [{ stat: TOL, values: 75 }]), level: 1, supports: [], weapon: { byType: { physical: 100 }, rate: 1, final: true, conv: { lightning: 75 } }, pool: pool(inc) }, { pack: null, allProjectilesHit: false } as never, []).perHit;

describe('O8d physical converted to another type', () => {
  it('reads the conversion from the gem data and never converts more than all of it', () => {
    expect(convOf(sk('Base', [{ stat: TOL, values: 75 }]), 'Base', 1)).toEqual({ lightning: 75 });
    const two = convOf(sk('Base', [{ stat: TOL, values: 80 }, { stat: TOL.replace('lightning', 'fire'), values: 40 }]), 'Base', 1);
    expect((two.lightning ?? 0) + (two.fire ?? 0)).toBeCloseTo(100);
    expect(convOf(sk('Base', []), 'Base', 1)).toEqual({});
  });
  it('moves the converted part out of physical in the damage breakdown', () => {
    const r = convertRanges({ physical: { min: 20, max: 40 }, lightning: { min: 1, max: 2 } }, { lightning: 75 });
    expect(r.physical).toEqual({ min: 5, max: 10 });
    expect(r.lightning).toEqual({ min: 16, max: 32 });
    expect(convertRanges({ fire: { min: 1, max: 2 } }, { lightning: 75 })).toEqual({ fire: { min: 1, max: 2 } });
  });
  it('scales the converted part with both the physical and the lightning increases', () => {
    expect(hit({})).toBeCloseTo(100);
    expect(hit({ lightning: 100 })).toBeCloseTo(25 + 75 * 2);
    expect(hit({ physical: 100 })).toBeCloseTo(25 * 2 + 75 * 2);
    expect(hit({ physical: 100, lightning: 100 })).toBeCloseTo(25 * 2 + 75 * 3);
  });
});

const wpn = (damage: WeaponStats['damage'], attackRate: number): WeaponStats => ({ ...WS!, damage, attackRate });
const MH = wpn({ physical: { min: 14, max: 23 }, cold: { min: 7, max: 13 }, lightning: { min: 3, max: 41 } } as never, 1.73);
const OH = wpn({ physical: { min: 18.8, max: 34.2 }, fire: { min: 1.3, max: 6 } } as never, 1.67);
const ENT = { name: 'Sand Scour', part: 'Strike', weapons: ['One Hand Sword'], mult: 1, speed: 0, cooldown: 0, uses: 1 } as unknown as SkillEntry;
const USE = { status: 'ok', name: 'Sand Scour', level: 1, skill: sk('Strike', [{ stat: DUAL_LESS, values: -35 }]), supports: [], missing: [], result: null, steps: [] } as unknown as MainUse;
const ctx = { lines: [], ticked: [], rules: [] };

describe('O8d dual wielding time line and Sand Scour', () => {
  it('writes both hands and the 1.30 bonus, and Sand Scour deals 35% less', () => {
    const p = atkPick(USE, ENT, MH, { ...ctx, off: { ws: OH, cls: 'One Hand Sword' } });
    expect(timeText(p, MH.attackRate)).toBe('2 / (1 / 1.73 + 1 / 1.67) x 1.30 (dual wielding) = 2.209');
    expect(p.h.avgHit).toBeCloseTo(((MH.damage.physical!.min + MH.damage.physical!.max) / 2 + 10 + 22 + 26.5 + 3.65) / 2 * 0.65, 1);
  });
  it('keeps the one-weapon line with one weapon', () => {
    expect(timeText(atkPick(USE, ENT, MH, ctx), MH.attackRate)).toBe('1.73 = 1.730');
  });
});
