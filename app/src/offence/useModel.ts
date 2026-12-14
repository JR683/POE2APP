// O6c: the use model. One use of a skill (a cast or an attack) is a list of hit parts; each part reaches some enemies.
// Two scenarios are always worked out: one enemy, and a pack of N enemies in every area (default 3).
// Spells take their hit and cast time from the gem data; weapon attacks pass in the O5b weapon hit and attack rate, so those numbers stay.
import type { ActiveEntry, PerLevel } from '../gemDataLib';
import type { GemRule } from '../gemRulesLib';
import { HIT_TYPES, sumSupports, valueAt } from './supportMaths';
import type { Factor, HitType, NotCounted, SkillKind, SupportUse } from './supportMaths';
import type { PoolMods } from './modPool';
import type { EnemyChoice } from './enemy';
import { skillDot } from './ailment';
import { setLevel } from '../gemDataLib';
import { critOf } from './crit';
import type { CritFlat } from './crit';
import type { SkillDot } from './ailment';

export const DEFAULT_PACK = 3;
export type Reach = 'target' | 'area' | 'projectile' | 'others' | 'adjacent';
export interface HitPart { label: string; source: string; count: number; damageMult: number; reach: Reach }
export interface Assumptions { pack: number; allProjectilesHit: boolean; enemy?: EnemyChoice; critBase?: number } // DX2: enemy = what the numbers are shown against
export interface WeaponHit { byType: Partial<Record<HitType, number>>; rate: number; final?: boolean; conv?: Partial<Record<HitType, number>> } // HIT2: final = the rate already has the speed lines in it
export interface UseSetup { skill: ActiveEntry; level: number; supports: SupportUse[]; set?: string; weapon?: WeaponHit; pool?: PoolMods; gainAs?: Partial<Record<HitType, number>>; crit?: number; hitChance?: number } // O7b: pool = tree and gear mods
export interface Scenarios { one: number; pack: number }
export interface UseResult {
  skill: string; kind: SkillKind; baseHit: number; perHit: number; hitByType: Partial<Record<HitType, number>>;
  parts: HitPart[]; repeats: number; hitsPerUse: Scenarios; usesPerSecond: number; perUse: Scenarios; perSecond: Scenarios;
  factors: Factor[]; notCounted: NotCounted[]; notFitting: string[]; noCrit: boolean; ruleIds: string[]; confidence: GemRule['confidence'] | null; assumptions: Assumptions;
  pen?: Partial<Record<HitType, number>>; // HIT4: resistance penetration from supports
  crit?: CritFlat; // H2-2: a spell's critical hits, worked out when assumptions.critBase (the base crit bonus) is given
  dot?: SkillDot[]; // DX5a: the skill's own damage over time a second (Contagion), apart from hit DPS
}

const DMG = /^(?:spell|secondary)_(minimum|maximum)_base_(physical|fire|cold|lightning|chaos)_damage$/;
// The average hit of a skill's stat set at a gem level, by damage type, from its own base damage stats.
export function skillBaseHit(sk: ActiveEntry, level: number, set?: string): Partial<Record<HitType, number>> {
  const s = sk.sets.find((x) => x.label === set) ?? sk.sets[0];
  const out: Partial<Record<HitType, number>> = {};
  for (const st of s ? s.stats : []) {
    const m = DMG.exec(st.stat);
    if (m) out[m[2] as HitType] = (out[m[2] as HitType] ?? 0) + valueAt(st.values as PerLevel, level) / 2;
  }
  return out;
}
const statAt = (sk: ActiveEntry, set: string | undefined, stat: string, level: number): number => {
  const s = sk.sets.find((x) => x.label === set) ?? sk.sets[0];
  const v = s?.stats.find((x) => x.stat === stat)?.values;
  return v === undefined ? 0 : valueAt(v, level);
};

// DX3a: gain as: pct of the whole base hit is gained as one more type (a warcry's uptime is already in pct), then that type's mods apply.
const gained = (base: Partial<Record<HitType, number>>, pct = 0): number => (HIT_TYPES.reduce((n, t) => n + (base[t] ?? 0), 0) * pct) / 100;
// H1-1: tree and gear gains, the same way as the support gains (SUP10); a gain with from types takes only those parts of the base hit.
const poolGained = (base: Partial<Record<HitType, number>>, pool: PoolMods | undefined, to: HitType): number =>
  (pool?.gain ?? []).filter((g) => g.to === to).reduce((n, g) => n + ((g.from ?? HIT_TYPES).reduce((m, f) => m + (base[f] ?? 0), 0) * g.pct) / 100, 0);
// H1-2: flat added spell damage (the middle of each range) joins the spell's own base hit; a skill with no hit of its own gets none.
const withAdded = (base: Partial<Record<HitType, number>>, added: PoolMods['added']): Partial<Record<HitType, number>> => {
  if (!added || !HIT_TYPES.some((t) => (base[t] ?? 0) > 0)) return base;
  const out = { ...base };
  for (const t of HIT_TYPES) {
    const a = added[t];
    if (a) out[t] = (out[t] ?? 0) + (a.min + a.max) / 2;
  }
  return out;
};
// How many enemies one hit of a part reaches in each scenario.
export function enemiesHit(reach: Reach, count: number, a: Assumptions, one: boolean): number {
  const n = Math.max(1, Math.floor(a.pack));
  if (reach === 'target') return count;
  if (reach === 'area') return count * (one ? 1 : n);
  if (reach === 'adjacent') return one ? 0 : count * n;
  if (reach === 'others') return one ? 0 : Math.min(count, n - 1);
  return one ? (a.allProjectilesHit ? count : 1) : a.allProjectilesHit ? count * n : Math.min(count, n);
}

export function evaluate(setup: UseSetup, assumptions: Assumptions = { pack: DEFAULT_PACK, allProjectilesHit: false }, rules: GemRule[] = []): UseResult {
  const { skill, set, weapon, pool, gainAs } = setup;
  const level = setup.level + (pool?.level ?? 0); // H1-2: gem level lines on the tree and gear
  const kind: SkillKind = weapon || skill.types.includes('Attack') ? 'attack' : 'spell';
  const sum = sumSupports(setup.supports, skill.types, kind, rules);
  const base = weapon ? weapon.byType : withAdded(skillBaseHit(skill, level, set), kind === 'spell' ? pool?.added : undefined); // H1-2
  const hitByType: Partial<Record<HitType, number>> = {};
  let baseHit = 0;
  let perHit = 0;
  const cb = kind === 'spell' && !weapon && !setup.crit ? assumptions.critBase : undefined; // H2-2: the spell's own base crit chance
  const cbase = valueAt(setLevel(skill, skill.sets.find((x) => x.label === set) ?? skill.sets[0], 'critChance') ?? 0, level);
  const crit = cb === undefined || !(cbase > 0) ? undefined : critOf(cbase, pool?.critInc ?? 0, cb + (pool?.critAdd ?? 0), pool?.critBonus ?? 0, sum.noCrit, 0, sum);
  const ce = setup.crit && !sum.noCrit ? setup.crit : crit ? crit.effect : 1; // HIT3: 1 + crit chance x crit bonus
  // O8d: physical turned into another type scales with the increased and more of both types, as Path of Building does.
  const cv = weapon?.conv ?? {};
  const cvRaw = HIT_TYPES.reduce((n, t) => n + (t === 'physical' ? 0 : (cv[t] ?? 0)), 0);
  const cvK = cvRaw > 100 ? 100 / cvRaw : 1;
  const phys = base.physical ?? 0;
  const mulOf = (t: HitType): number => sum.more[t] * (pool ? pool.more[t] : 1);
  const incOf = (t: HitType): number => sum.inc[t] + (pool ? pool.inc[t] : 0);
  for (const t of HIT_TYPES) {
    const own = t === 'physical' ? phys * (1 - (cvRaw * cvK) / 100) : (base[t] ?? 0);
    const moved = t === 'physical' ? 0 : (phys * (cv[t] ?? 0) * cvK) / 100;
    const b = own + gained(base, gainAs?.[t]);
    const bs = b + gained(base, sum.gain[t]) + poolGained(base, pool, t); // SUP10: damage the supports gain as this type; H1-1: and the tree and gear
    if (!bs && !moved) continue;
    baseHit += b + moved;
    const plus = moved ? moved * mulOf(t) * mulOf('physical') * Math.max(0, 1 + (incOf(t) + incOf('physical')) / 100) : 0;
    hitByType[t] = (bs * sum.more[t] * (pool ? pool.more[t] : 1) * Math.max(0, 1 + incOf(t) / 100) + plus) * ce;
    perHit += hitByType[t] ?? 0;
  }
  const s = skill.sets.find((x) => x.label === set) ?? skill.sets[0];
  const flags = s ? s.flags : [];
  const isProj = flags.includes('projectile') || flags.includes('base_is_projectile');
  const projectiles = isProj ? Math.max(1, statAt(skill, set, 'base_number_of_projectiles', level)) + sum.projectiles : 1;
  const mainReach: Reach = isProj ? 'projectile' : flags.includes('area') || flags.includes('is_area_damage') ? 'area' : 'target';
  const parts: HitPart[] = [{ label: skill.name, source: skill.name, count: projectiles, damageMult: 1, reach: mainReach }];
  const chains = statAt(skill, set, 'number_of_chains', level) + sum.chains;
  if (isProj && chains > 0) parts.push({ label: 'Chains', source: 'chains', count: chains, damageMult: sum.chainMult, reach: 'others' });
  if (sum.extraAreas > 0) parts.push({ label: 'Extra areas', source: 'supports', count: sum.extraAreas, damageMult: 1, reach: 'adjacent' });
  const repeats = 1 + sum.extraUses;
  const hits = (one: boolean): number => repeats * parts.reduce((t, p) => t + enemiesHit(p.reach, p.count, assumptions, one) * p.damageMult, 0);
  const hitsPerUse = { one: hits(true), pack: hits(false) };
  const baseRate = weapon ? weapon.rate : skill.castTime && skill.castTime > 0 ? 1 / skill.castTime : 0;
  const usesPerSecond = Math.max(0, weapon?.final ? baseRate : baseRate * sum.speedMore * (1 + (sum.speedInc + (pool ? pool.speedInc : 0)) / 100));
  const hk = setup.hitChance !== undefined ? setup.hitChance / 100 : 1; // H4: attacks that miss do no damage; perHit stays the hit that lands
  const perUse = { one: perHit * hitsPerUse.one * hk, pack: perHit * hitsPerUse.pack * hk };
  const dot = weapon ? [] : skillDot(skill, level, rules, set);
  const pen: Partial<Record<HitType, number>> = { ...sum.pen };
  for (const t of HIT_TYPES) if (pool?.pen?.[t]) pen[t] = (pen[t] ?? 0) + (pool.pen[t] ?? 0); // H1-1: tree and gear penetration
  return {
    skill: skill.name, kind, baseHit, perHit, hitByType, parts, repeats, hitsPerUse, usesPerSecond, perUse,
    perSecond: { one: perUse.one * usesPerSecond, pack: perUse.pack * usesPerSecond },
    factors: sum.factors, notCounted: sum.notCounted, notFitting: sum.notFitting, noCrit: sum.noCrit, ruleIds: sum.ruleIds, confidence: sum.confidence, assumptions,
    ...(crit ? { crit } : {}),
    ...(dot.length ? { dot } : {}),
    ...(Object.keys(pen).length ? { pen } : {}),
  };
}
