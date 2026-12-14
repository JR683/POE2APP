// O6c: what the support gems of one skill do, read through the gem rules (data/gems/gem-rules.json). Every stat a rule does not cover
// is listed in notCounted with its support, never silently zero. Pure: plain data in, plain data out.
import { supportFits } from '../gemDataLib';
import type { PerLevel, SupportEntry } from '../gemDataLib';
import { classifyStat, CONFIDENCE } from '../gemRulesLib';
import type { GemRule } from '../gemRulesLib';

export type HitType = 'physical' | 'fire' | 'cold' | 'lightning' | 'chaos';
export const HIT_TYPES: HitType[] = ['physical', 'fire', 'cold', 'lightning', 'chaos'];
export type SkillKind = 'spell' | 'attack';
export type FactorKind = 'perHit' | 'hits' | 'rate' | 'later' | 'gain' | 'crit'; // H2-1: crit = crit chance or bonus from a support
export interface Factor { name: string; source: string; kind: FactorKind; ruleId: string; value: number }
export interface NotCounted { source: string; stat: string; reason: string }
export interface SupportUse { support: SupportEntry; level: number }
export interface SupportSum {
  more: Record<HitType, number>; inc: Record<HitType, number>; speedMore: number; speedInc: number;
  projectiles: number; chains: number; chainMult: number; gain: Partial<Record<HitType, number>>; extraAreas: number; extraUses: number; noCrit: boolean; pen: Partial<Record<HitType, number>>; aftershock: number; critMore: number; bonusMore: number; bonusAdd: number;
  factors: Factor[]; notCounted: NotCounted[]; notFitting: string[]; ruleIds: string[]; confidence: GemRule['confidence'] | null; // null: no rule was used
}

export const valueAt = (v: PerLevel, level: number): number => (Array.isArray(v) ? v[Math.min(Math.max(Math.floor(level), 1), v.length) - 1] ?? 0 : v);
const typesOf = (r: GemRule): HitType[] => (typeof r.params?.types === 'string' ? (r.params.types.split(',') as HitType[]) : HIT_TYPES);
const each = (n: number): Record<HitType, number> => ({ physical: n, fire: n, cold: n, lightning: n, chaos: n });
// The weakest confidence of the rules used (confirmed is the strongest).
export const weakest = (list: GemRule['confidence'][]): GemRule['confidence'] => list.reduce((a, b) => (CONFIDENCE.indexOf(b) > CONFIDENCE.indexOf(a) ? b : a), 'confirmed' as GemRule['confidence']);

// Adds up the supports that fit the skill (skill types from the gem data). A support that does not fit is listed and not used.
export function sumSupports(list: SupportUse[], skillTypes: string[], kind: SkillKind, rules: GemRule[]): SupportSum {
  const s: SupportSum = { more: each(1), inc: each(0), speedMore: 1, speedInc: 0, projectiles: 0, chains: 0, chainMult: 1, gain: {}, extraAreas: 0, extraUses: 0, noCrit: false, pen: {}, aftershock: 0, critMore: 1, bonusMore: 1, bonusAdd: 0, factors: [], notCounted: [], notFitting: [], ruleIds: [], confidence: null };
  const used: GemRule['confidence'][] = [];
  for (const { support, level } of list) {
    if (!supportFits(support, skillTypes)) {
      s.notFitting.push(support.name);
      continue;
    }
    const items = [...support.stats.map((x) => ({ stat: x.stat, value: valueAt(x.values, level) })), ...support.flags.map((f) => ({ stat: f, value: 1 }))];
    for (const { stat, value } of items) {
      const r = classifyStat(rules, stat);
      if (!r) {
        s.notCounted.push({ source: support.name, stat, reason: 'no gem rule for this stat yet' });
        continue;
      }
      if (r.effect === 'ignore' || r.effect === 'cooldownInc') continue;
      if (r.effect === 'later') {
        s.notCounted.push({ source: support.name, stat, reason: r.note ?? 'not worked out yet' }); // HIT4
        continue;
      }
      const use = r.params?.use;
      const to = r.params?.type;
      if (typeof use === 'string' && use !== kind) continue;
      const f = (k: FactorKind): void => void s.factors.push({ name: stat, source: support.name, kind: k, ruleId: r.id, value });
      if (r.effect === 'more') for (const t of typesOf(r)) s.more[t] *= 1 + value / 100;
      else if (r.effect === 'inc') for (const t of typesOf(r)) s.inc[t] += value;
      else if (r.effect === 'speedMore') s.speedMore *= 1 + value / 100;
      else if (r.effect === 'speedInc') s.speedInc += value;
      else if (r.effect === 'projectiles') s.projectiles += value;
      else if (r.effect === 'chains') s.chains += value;
      else if (r.effect === 'chainMore') s.chainMult *= 1 + value / 100; // SUP10: less damage on the hits after chaining
      else if (r.effect === 'gainAs' && typeof to === 'string' && !r.params?.needs) s.gain[to as HitType] = (s.gain[to as HitType] ?? 0) + value; // SUP10: Attunements, Extraction
      else if (r.effect === 'extraArea') s.extraAreas += 2 * value;
      else if (r.effect === 'extraUse') s.extraUses += value;
      else if (r.effect === 'noCrit') s.noCrit = true;
      else if (r.effect === 'noDamage') for (const t of typesOf(r)) s.more[t] = 0; // HIT4: Brutality
      else if (r.effect === 'penetrate') for (const t of typesOf(r)) s.pen[t] = (s.pen[t] ?? 0) + value;
      else if (r.effect === 'aftershockChance') s.aftershock += value; // HIT5: Aftershock II, counted only when ticked
      else if (r.effect === 'critChanceMore') s.critMore *= 1 + value / 100; // H2-1: crit supports, counted in the crit chance and bonus
      else if (r.effect === 'critMultiMore') s.bonusMore *= 1 + value / 100;
      else if (r.effect === 'critMultiAdd') s.bonusAdd += value;
      else {
        f('later');
        s.notCounted.push({ source: support.name, stat, reason: 'critical hits are not in the average hit yet' });
        continue;
      }
      f(r.effect === 'critChanceMore' || r.effect === 'critMultiMore' || r.effect === 'critMultiAdd' ? 'crit' : r.effect === 'more' || r.effect === 'inc' ? 'perHit' : r.effect === 'gainAs' ? 'gain' : r.effect === 'speedMore' || r.effect === 'speedInc' ? 'rate' : r.effect === 'noCrit' ? 'later' : 'hits');
      if (!s.ruleIds.includes(r.id)) s.ruleIds.push(r.id);
      used.push(r.confidence);
    }
  }
  s.confidence = used.length ? weakest(used) : null;
  return s;
}
