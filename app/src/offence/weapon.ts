// O1b: a weapon's own numbers (damage, attacks a second, crit, tooltip DPS) the way Path of Building works them out for an item.
// Input: mod lines as text, quality and the base (from game data, O2). Reusable by the paste-an-item check (P10).
// Rounding and quality come from the weapon.* rules in the pack, not from code.
import { findRule, rollup } from '../defence/pack';
import type { Confidence, MechanicsPack, Rule } from '../defence/types';

// critPct is in percent (5 means 5%); attackTimeMs is one base attack (645 is 1.55 a second).
export interface WeaponBase { physMin: number; physMax: number; attackTimeMs: number; critPct: number; split?: Partial<Record<WeaponDmg, number>> }
export interface WeaponInput { quality: number; lines: string[] }
export const WEAPON_DMG = ['physical', 'fire', 'cold', 'lightning', 'chaos'] as const;
export type WeaponDmg = (typeof WEAPON_DMG)[number];
export interface WeaponRange { min: number; max: number; dps: number }
export interface UsedLine { rule: string; line: string }
// The numbers the maths used, so the working can be shown (O3).
export interface WeaponSums { physInc: number; speedInc: number; critFlat: number; critInc: number; quality: number; addMin: Record<WeaponDmg, number>; addMax: Record<WeaponDmg, number> }
export interface WeaponStats {
  damage: Partial<Record<WeaponDmg, WeaponRange>>;
  attackRate: number; critChance: number;
  physicalDps: number; elementalDps: number; chaosDps: number; totalDps: number;
  used: UsedLine[]; notCounted: string[]; ruleIds: string[]; confidence: Confidence; sums: WeaponSums;
}

const NUM = '(\\d+(?:\\.\\d+)?)';
const TYPES = 'Physical|Fire|Cold|Lightning|Chaos';
const PHYS_INC = new RegExp(`^${NUM}% (increased|reduced) Physical Damage$`, 'i');
const ADDED = new RegExp(`^Adds ${NUM}(?: to |-)${NUM} (${TYPES}) Damage$`, 'i');
const SPEED = new RegExp(`^${NUM}% (increased|reduced) Attack Speed$`, 'i');
const CRIT_FLAT = new RegExp(`^\\+${NUM}% to Critical Hit Chance$`, 'i');
const CRIT_INC = new RegExp(`^${NUM}% (increased|reduced) Critical Hit Chance$`, 'i');
const BONDED = /^Bonded:/i;
const LOOKS_LIKE = /damage|attack speed|critical/i;
const IDS = ['weapon.local_physical', 'weapon.quality', 'weapon.added_damage', 'weapon.attack_speed', 'weapon.crit', 'weapon.tooltip_dps'];

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const sign = (word: string): number => (word.toLowerCase() === 'reduced' ? -1 : 1);
// Path of Building's round: halves go up.
const round = (v: number, digits: number): number => Math.floor(v * 10 ** digits + 0.5) / 10 ** digits;
// P11b: the base's own share of each damage type (a hidden implicit can move part of it to an element or chaos), rounded down like Path of Building.
function baseOf(b: WeaponBase, t: WeaponDmg, k: 'physMin' | 'physMax'): number {
  const s = b.split ?? {};
  const share = t === 'physical' ? 100 - Object.values(s).reduce((a, v) => a + (v ?? 0), 0) : s[t] ?? 0;
  return Math.floor((b[k] * Math.max(0, share)) / 100);
}

// Null when the pack has no weapon rules or the base has no attack time: nothing is guessed.
export function weaponStats(w: WeaponInput, base: WeaponBase, pack: MechanicsPack, patch: string = pack.patch): WeaponStats | null {
  const r = IDS.map((id) => findRule(pack, id, patch));
  if (r.some((x) => !x) || !(base.attackTimeMs > 0)) return null;
  const [phys, qual, add, spd, crit] = r as Rule[];
  const used: UsedLine[] = [];
  const notCounted: string[] = [];
  let physInc = 0;
  let speedInc = 0;
  let critFlat = 0;
  let critInc = 0;
  const addMin: Record<WeaponDmg, number> = { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0 };
  const addMax: Record<WeaponDmg, number> = { ...addMin };
  const take = (rule: string, line: string) => used.push({ rule, line });
  for (const line of w.lines) {
    let m: RegExpExecArray | null;
    if (BONDED.test(line)) notCounted.push(line);
    else if ((m = PHYS_INC.exec(line))) { physInc += sign(m[2]) * Number(m[1]); take('weapon.local_physical', line); }
    else if ((m = ADDED.exec(line))) {
      const t = m[3].toLowerCase() as WeaponDmg;
      addMin[t] += Number(m[1]);
      addMax[t] += Number(m[2]);
      take('weapon.added_damage', line);
    }
    else if ((m = SPEED.exec(line))) { speedInc += sign(m[2]) * Number(m[1]); take('weapon.attack_speed', line); }
    else if ((m = CRIT_FLAT.exec(line))) { critFlat += Number(m[1]); take('weapon.crit', line); }
    else if ((m = CRIT_INC.exec(line))) { critInc += sign(m[2]) * Number(m[1]); take('weapon.crit', line); }
    else if (LOOKS_LIKE.test(line)) notCounted.push(line);
  }
  const quality = Math.max(0, num(w.quality, 0)) * num(qual.params.pctPerPoint, 1);
  const pd = num(phys.params.roundDigits, 0);
  const ad = num(add.params.roundDigits, 0);
  const attackRate = round((1000 / base.attackTimeMs) * (1 + speedInc / 100), num(spd.params.roundDigits, 2));
  const damage: Partial<Record<WeaponDmg, WeaponRange>> = {};
  for (const t of WEAPON_DMG) {
    const lo = baseOf(base, t, 'physMin') + addMin[t];
    const hi = baseOf(base, t, 'physMax') + addMax[t];
    const min = t === 'physical' ? round(lo * (1 + physInc / 100) * (1 + quality / 100), pd) : t === 'chaos' ? lo : round(lo, ad);
    const max = t === 'physical' ? round(hi * (1 + physInc / 100) * (1 + quality / 100), pd) : t === 'chaos' ? hi : round(hi, ad);
    if (min > 0 && max > 0) damage[t] = { min, max, dps: ((min + max) / 2) * attackRate };
  }
  const dps = (t: WeaponDmg): number => damage[t]?.dps ?? 0;
  const ruleIds = IDS.filter((id) => {
    if (id === 'weapon.quality') return quality > 0 && !!damage.physical;
    if (id === 'weapon.added_damage') return used.some((u) => u.rule === id);
    return true;
  });
  return {
    damage, attackRate, critChance: round((base.critPct + critFlat) * (1 + critInc / 100), num(crit.params.roundDigits, 2)),
    physicalDps: dps('physical'), elementalDps: dps('fire') + dps('cold') + dps('lightning'), chaosDps: dps('chaos'),
    totalDps: WEAPON_DMG.reduce((s, t) => s + dps(t), 0), used, notCounted, ruleIds, sums: { physInc, speedInc, critFlat, critInc, quality, addMin, addMax },
    confidence: rollup(ruleIds.map((id) => r[IDS.indexOf(id)]!.confidence)),
  };
}
