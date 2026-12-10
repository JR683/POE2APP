// O5b: a weapon attack skill on the equipped weapon, from the skill data (O5a) and the weapon's own numbers (O1b): the skill's damage
// multiplier at its gem level times the weapon's hit, attacks a second changed by the skill, and the cooldown limit. Nothing else is counted.
import { levelValue, parseSkills } from '../skillDataLib';
import type { SkillData, SkillEntry } from '../skillDataLib';
import type { Offence } from './skills';
import { WEAPON_DMG } from './weapon';
import type { WeaponDmg, WeaponStats } from './weapon';

export interface SkillHit {
  name: string; part: string; level: number; mult: number; speedMult: number; cooldown: number;
  ranges: Partial<Record<WeaponDmg, { min: number; max: number }>>; avgHit: number;
  freeRate: number; // uses a second with no cooldown
  rate: number; // uses a second, held back by the cooldown when there is one
  dps: number;
}

export function skillHit(s: SkillEntry, level: number, w: WeaponStats): SkillHit {
  const mult = levelValue(s.mult, level);
  const speedMult = levelValue(s.speed, level);
  const cooldown = levelValue(s.cooldown, level);
  const ranges: SkillHit['ranges'] = {};
  let avgHit = 0;
  for (const t of WEAPON_DMG) {
    const d = w.damage[t];
    if (!d) continue;
    ranges[t] = { min: d.min * mult, max: d.max * mult };
    avgHit += ((d.min + d.max) / 2) * mult;
  }
  const freeRate = Math.max(0, w.attackRate * (1 + speedMult / 100));
  const rate = cooldown > 0 ? Math.min(freeRate, 1 / cooldown) : freeRate;
  return { name: s.name, part: s.part, level, mult, speedMult, cooldown, ranges, avgHit, freeRate, rate, dps: avgHit * rate };
}

export interface AltSkill { index: number; supports: string[]; hit: SkillHit }
// The other skills of the build that the app can work out: switched on in the weapon set of the main skill, needing a weapon type the
// equipped weapon is, with skill data and a gem level. Best DPS first. Never the main skill itself.
export function altSkills(o: Offence, data: SkillData | null, weaponClass: string | null, w: WeaponStats | null): AltSkill[] {
  if (!data || !weaponClass || !w) return [];
  const out: AltSkill[] = [];
  o.groups.forEach((g, index) => {
    const entry = data.skills.find((s) => s.name === g.name);
    if (index === o.main - 1 || !entry || !g.enabled || !(o.weaponSet === 1 ? g.set1 : g.set2) || g.level < 1 || !entry.weapons.includes(weaponClass)) return;
    if (out.some((a) => a.hit.name === g.name)) return;
    out.push({ index, supports: g.supports, hit: skillHit(entry, g.level, w) });
  });
  return out.sort((a, b) => b.hit.dps - a.hit.dps);
}

// Our own site's copy of the skill data. Never throws: no data is null.
export async function loadSkills(fetchFn: typeof fetch = fetch): Promise<SkillData | null> {
  try {
    const res = await fetchFn(`game/skills.json?ts=${Date.now()}`, { cache: 'no-store' });
    return res.ok ? parseSkills(await res.text()) : null;
  } catch {
    return null;
  }
}
