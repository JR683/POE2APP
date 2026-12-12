// O8c: dual wielding and the gem data's own attack speed, checked against Xavus (Duelist level 14, live 1.0, 2026-12-12):
// Sword Slash level 5 with two one-handed swords, live 140.31 DPS, 63.49 average hit, 2.21 attacks a second.
import { describe, expect, it } from 'vitest';
import type { ActiveEntry } from '../gemDataLib';
import type { GearItem } from '../gear';
import type { SkillEntry } from '../skillDataLib';
import { DUAL_LESS, dualHit, SKILL_SPEED, speedOf } from './dualWield';
import { buildModPool } from './modPool';
import { skillHit } from './skillMaths';
import { MODS } from './sources.fixture';
import { WS } from './other.fixture';
import type { WeaponStats } from './weapon';

const ent = (speed = 0): SkillEntry => ({ name: 'Charged Slash', part: 'Base', weapons: ['One Hand Sword'], mult: 1, speed, cooldown: 0, uses: 1 });
const sk = (stats: { stat: string; values: number }[]): ActiveEntry => ({ effect: 'X', name: 'Charged Slash', types: ['Attack'], levels: {}, sets: [{ label: 'Base', flags: [], stats }] }) as unknown as ActiveEntry;
const wpn = (damage: WeaponStats['damage'], attackRate: number): WeaponStats => ({ ...WS!, damage, attackRate });
// The 0.22.0 main hand hit (no tree or gear), and an off hand on the same scale.
const MH = wpn({ physical: { min: 14, max: 23, dps: 0 }, cold: { min: 7, max: 13, dps: 0 }, lightning: { min: 3, max: 41, dps: 0 } }, 1.73);
const OH = wpn({ physical: { min: 18.8, max: 34.2, dps: 0 }, fire: { min: 1.3, max: 6, dps: 0 } }, 1.67);
const line = (text: string): GearItem => ({ slot: 'Gloves', name: 'Test', lines: [{ text }] }) as unknown as GearItem;

describe('O8c: dual wielding', () => {
  it('averages the two hands and attacks at 130% of the alternating rate', () => {
    const h = dualHit(skillHit(ent(), 1, MH), skillHit(ent(), 1, OH), 0);
    expect(h.avgHit).toBeCloseTo(40.33, 1);
    expect(h.rate).toBeCloseTo(2.21, 2);
    expect(h.ranges.fire?.max).toBeCloseTo(3, 2);
    expect(h.dps).toBeCloseTo(h.avgHit * h.rate, 6);
  });
  it('takes the less damage while dual wielding from the gem data', () => {
    const a = dualHit(skillHit(ent(), 1, MH), skillHit(ent(), 1, OH), -30);
    expect(a.avgHit).toBeCloseTo(40.33 * 0.7, 1);
    expect(DUAL_LESS).toBe('active_skill_damage_+%_final_while_dual_wielding');
  });
  it('reads the skill own more attack speed from the gem data when the skill data has none', () => {
    const s = sk([{ stat: SKILL_SPEED, values: 15 }]);
    expect(speedOf(s, ent(0), 2)).toBe(15);
    expect(speedOf(s, ent(20), 2)).toBe(20);
    expect(speedOf(null, ent(0), 2)).toBe(0);
  });
  it('counts while Dual Wielding lines from the off hand', () => {
    const g = [line('10% increased Attack Damage while Dual Wielding')];
    const st = (dual?: boolean) => buildModPool({ gear: g, dual }, null, MODS).lines[0]?.status;
    expect(st()).toBe('condition');
    expect(st(true)).toBe('counted');
    expect(st(false)).toBe('other');
  });
});
