// O8d: physical damage an attack skill turns into another type (Charged Slash: 75% of it to lightning), read from the gem data.
import type { ActiveEntry } from '../gemDataLib';
import { skillStat } from './dualWield';
import type { SkillHit } from './skillMaths';
import type { HitType } from './supportMaths';
import { WEAPON_DMG } from './weapon';

export type Conv = Partial<Record<HitType, number>>;
const TO = ['fire', 'cold', 'lightning', 'chaos'] as const;

// Percent of the physical damage turned into each type at a gem level; all of it at most.
export function convOf(skill: ActiveEntry | null | undefined, part: string, level: number): Conv {
  const raw = TO.map((t) => skillStat(skill, part, `active_skill_base_physical_damage_%_to_convert_to_${t}`, level));
  const total = raw.reduce((n, v) => n + Math.max(0, v), 0);
  const k = total > 100 ? 100 / total : 1;
  const out: Conv = {};
  TO.forEach((t, i) => {
    if (raw[i] > 0) out[t] = raw[i] * k;
  });
  return out;
}

// The weapon ranges with that physical damage moved into the target types, for the damage breakdown.
export function convertRanges(r: SkillHit['ranges'], conv: Conv): SkillHit['ranges'] {
  const p = r.physical;
  const total = TO.reduce((n, t) => n + (conv[t] ?? 0), 0);
  if (!p || total <= 0) return r;
  const out: SkillHit['ranges'] = {};
  for (const t of WEAPON_DMG) {
    const own = t === 'physical' ? 1 - total / 100 : 1;
    const add = t === 'physical' ? 0 : (conv[t] ?? 0) / 100;
    const a = r[t];
    if (!a && !add) continue;
    const min = (t === 'physical' ? p.min * own : (a?.min ?? 0) + p.min * add);
    const max = (t === 'physical' ? p.max * own : (a?.max ?? 0) + p.max * add);
    if (min > 0 || max > 0) out[t] = { min, max };
  }
  return out;
}
