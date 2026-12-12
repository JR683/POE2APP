// O8c: dual wielding (two one-handed weapons) as the 1.0 game shows it on Xavus (Duelist level 14, 2026-12-12). The skill alternates the
// main hand and the off hand (Path of Building: 2 / (1 / main rate + 1 / off rate)), dual wielding gives 130% of the base attack speed
// (the live Sword Slash tooltip) and some skills deal less damage while dual wielding (gem data). The skill's own more attack speed comes
// from the gem data when the skill data has none (Charged Slash 15%, Earthrend 10%).
import type { MechanicsPack } from '../defence/types';
import type { GameIndex, ItemBase } from '../gameDataLib';
import type { ActiveEntry } from '../gemDataLib';
import { levelValue } from '../skillDataLib';
import type { SkillEntry } from '../skillDataLib';
import { weaponBaseOf } from './bases';
import type { SkillHit } from './skillMaths';
import type { Offence } from './skills';
import { WEAPON_DMG, weaponStats } from './weapon';
import type { WeaponStats } from './weapon';

export const DUAL_SPEED = 1.3;
export const DUAL_LESS = 'active_skill_damage_+%_final_while_dual_wielding';
export const SKILL_SPEED = 'supplementary_stat_container_attack_speed_+%_final';
export interface OffHand { ws: WeaponStats; cls: string }

// A stat of the skill's stat set at a gem level, 0 when it has none.
export function skillStat(skill: ActiveEntry | null | undefined, part: string, stat: string, level: number): number {
  const s = skill?.sets.find((x) => x.label === part) ?? skill?.sets[0];
  const v = s?.stats.find((x) => x.stat === stat)?.values;
  return v === undefined ? 0 : levelValue(v, level);
}

// The skill's own more attack speed in percent: the skill data first, else the gem data.
export function speedOf(skill: ActiveEntry | null | undefined, e: SkillEntry, level: number): number {
  const own = levelValue(e.speed, level);
  return own !== 0 ? own : skillStat(skill, e.part, SKILL_SPEED, level);
}

// The off hand weapon's own numbers, or null for a shield, a focus, an empty hand or a base the app does not know.
export function offHandOf(o: Offence | undefined, bases: ItemBase[], index: GameIndex | null, pack: MechanicsPack | null): OffHand | null {
  const w = o?.offhand;
  const base = w ? weaponBaseOf(bases, w.base) : null;
  const cls = w ? (bases.find((b) => b.name === w.base && b.weapon)?.itemClass ?? null) : null;
  const ws = w && base && pack && index?.counts.weapons ? weaponStats(w, base, pack) : null;
  return ws && cls ? { ws, cls } : null;
}

// Both hands as one hit: the average of the two hits, the less damage while dual wielding, and the alternating rate times 130%.
export function dualHit(m: SkillHit, o: SkillHit, lessPct: number): SkillHit {
  const k = Math.max(0, 1 + lessPct / 100);
  const ranges: SkillHit['ranges'] = {};
  for (const t of WEAPON_DMG) {
    const a = m.ranges[t];
    const b = o.ranges[t];
    if (a || b) ranges[t] = { min: (((a?.min ?? 0) + (b?.min ?? 0)) / 2) * k, max: (((a?.max ?? 0) + (b?.max ?? 0)) / 2) * k };
  }
  const both = (x: number, y: number): number => (x > 0 && y > 0 ? (2 / (1 / x + 1 / y)) * DUAL_SPEED : 0);
  const freeRate = both(m.freeRate, o.freeRate);
  const rate = m.cooldown > 0 ? Math.min(freeRate, 1 / m.cooldown) : freeRate;
  const avgHit = ((m.avgHit + o.avgHit) / 2) * k;
  return { ...m, ranges, avgHit, freeRate, rate, dps: avgHit * rate };
}
