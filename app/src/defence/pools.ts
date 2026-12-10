// Pools and max hit (design 3.3 stage 9 and 3.5). Energy Shield first (Chaos removes double, Bleed and Poison skip it),
// then Life down to 1, then Runic Ward, then the last point of Life. Every number comes from the pack.
import { findRule, rollup, rule } from './pack';
import { takeHit } from './pipeline';
import { DAMAGE_TYPES } from './types';
import type { Confidence, DamageEvent, DefenceProfile, DmgType, HitResult, MechanicsPack, TraceStep } from './types';

export interface Pools { life: number; energyShield: number; ward: number }
export interface PoolResult { lifeLeft: number; esLeft: number; wardLeft: number; survived: boolean; diesBy: number; margin: number; ruleIds: string[]; trace: TraceStep[] }
export interface Outcome { hit: HitResult; pools: PoolResult; confidence: Confidence; ruleIds: string[] }
export interface MaxHit { type: DmgType; hit: number; deflected: boolean; confidence: Confidence; ruleIds: string[]; assumptions: string[] }

const param = (pack: MechanicsPack, id: string, key: string, patch: string): number => {
  const v = rule(pack, id, patch).params[key];
  if (typeof v !== 'number') throw new Error(`Pack parameter ${id} ${key} is missing.`);
  return v;
};

export function routeDamage(taken: Record<DmgType, number>, pools: Pools, pack: MechanicsPack, opts: { bypassEs?: boolean } = {}, patch = pack.patch): PoolResult {
  const ids = new Set<string>();
  const trace: TraceStep[] = [];
  let es = Math.max(0, pools.energyShield);
  let life = pools.life;
  let toLife = 0;
  for (const t of DAMAGE_TYPES) {
    const d = taken[t];
    if (d <= 0) continue;
    if (opts.bypassEs) {
      ids.add('es.bypass');
      toLife += d;
      continue;
    }
    const mult = t === 'chaos' && es > 0 ? param(pack, 'es.chaos_double', 'esMultiplier', patch) : 1;
    if (mult !== 1) ids.add('es.chaos_double');
    const absorbed = Math.min(d, es / mult);
    es -= absorbed * mult;
    toLife += d - absorbed;
    if (absorbed > 0) trace.push({ stage: 9, layer: 'energy shield', type: t, before: d, after: d - absorbed, applies: true, ruleIds: mult !== 1 ? ['es.chaos_double'] : [], note: `Energy Shield lost ${absorbed * mult}` });
  }
  if (opts.bypassEs && toLife > 0) trace.push({ stage: 9, layer: 'energy shield', before: toLife, after: toLife, applies: false, ruleIds: ['es.bypass'], whyNot: 'Bleeding and Poison skip Energy Shield' });
  const wardRule = findRule(pack, 'ward.runic', patch);
  let ward = wardRule ? Math.max(0, pools.ward) : 0;
  const lifeBefore = life;
  if (toLife > 0 && ward > 0 && toLife >= life) {
    ids.add('ward.runic');
    let rest = toLife - Math.max(0, life - 1);
    life = Math.min(life, 1);
    const soaked = Math.min(rest, ward);
    ward -= soaked;
    rest -= soaked;
    life -= rest;
    trace.push({ stage: 9, layer: 'runic ward', before: toLife - (lifeBefore - 1), after: rest, applies: true, ruleIds: ['ward.runic'], note: `Runic Ward took ${soaked} at 1 Life` });
  } else life -= toLife;
  trace.push({ stage: 9, layer: 'life', before: lifeBefore, after: life, applies: toLife > 0, ruleIds: [] });
  const total = DAMAGE_TYPES.reduce((s, t) => s + taken[t], 0);
  return {
    lifeLeft: life, esLeft: es, wardLeft: ward, survived: life > 0, diesBy: life > 0 ? 0 : -life,
    margin: total > 0 ? (pools.life + pools.energyShield + (wardRule ? pools.ward : 0)) / total : Infinity, ruleIds: [...ids].sort(), trace,
  };
}

const poolsOf = (p: DefenceProfile): Pools => ({ life: p.life, energyShield: p.energyShield, ward: p.ward });

// One event from full pools, every avoidance roll failing (the worst case).
export function outcome(profile: DefenceProfile, ev: DamageEvent, pack: MechanicsPack, opts: { bypassEs?: boolean; scale?: number } = {}, patch = pack.patch): Outcome {
  const hit = takeHit(profile, ev, pack, patch);
  const taken = { ...hit.taken };
  if (opts.scale !== undefined) for (const t of DAMAGE_TYPES) taken[t] *= opts.scale;
  const pools = routeDamage(taken, poolsOf(profile), pack, opts, patch);
  const ruleIds = [...new Set([...hit.ruleIds, ...pools.ruleIds])].sort();
  return { hit, pools, ruleIds, confidence: rollup(ruleIds.map((id) => rule(pack, id, patch).confidence)) };
}

// The biggest single hit of one type the character survives from full Life and ES with no evade, deflect or block,
// found by bisection (taken(hit) never falls as the hit grows). deflected: the same hit after a successful Deflect.
export function maxHit(profile: DefenceProfile, type: DmgType, pack: MechanicsPack, opts: { deflected?: boolean; enemy?: DamageEvent['enemy'] } = {}, patch = pack.patch): MaxHit {
  const scale = opts.deflected ? 1 - param(pack, 'deflect.amount', 'lessPct', patch) / 100 : undefined;
  const run = (h: number) => outcome(profile, { kind: 'hit', damage: { [type]: h }, enemy: opts.enemy }, pack, { scale }, patch);
  const dies = (h: number) => !run(h).pools.survived;
  let lo = 0;
  let hi = Math.max(1, profile.life + profile.energyShield + profile.ward);
  for (let i = 0; i < 60 && !dies(hi); i++) {
    lo = hi;
    hi *= 2;
  }
  let best = dies(hi) ? lo : Infinity;
  if (best !== Infinity) {
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (dies(mid)) hi = mid;
      else lo = mid;
    }
    best = lo;
  }
  const at = run(Number.isFinite(best) && best > 0 ? best : 1);
  const ruleIds = opts.deflected ? [...new Set([...at.ruleIds, 'deflect.amount'])].sort() : at.ruleIds;
  return { type, hit: best, deflected: !!opts.deflected, ruleIds, confidence: rollup(ruleIds.map((id) => rule(pack, id, patch).confidence)), assumptions: at.hit.assumptions };
}
