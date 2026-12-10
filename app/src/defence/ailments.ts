// Bleeding, Poison and Ignite on the player after a hit (design 3.6 scenarios 5 and 6). Rates, durations and
// multipliers come from the pack, so the 1.0 and 0.5 rules both work. Avoidance does not apply to damage over time.
import { rollup, rule } from './pack';
import { routeDamage } from './pools';
import type { PoolResult } from './pools';
import { takeHit } from './pipeline';
import { ailmentRegen, noRegen, regenNotes } from './recovery';
import type { Regen } from './recovery';
import { DAMAGE_TYPES } from './types';
import type { Confidence, DefenceProfile, DmgType, HitResult, MechanicsPack } from './types';

export type Ailment = 'bleed' | 'poison' | 'ignite';
export interface AilmentResult {
  ailment: Ailment; type: DmgType; perSecondRaw: number; perSecond: number; durationSec: number; total: number;
  tick: HitResult; pools: PoolResult; confidence: Confidence; ruleIds: string[]; notes: string[];
  regen: Regen; net: number; // total stays whole-duration; net = total minus regen.cut
}

export function ailmentDamage(
  profile: DefenceProfile, ailment: Ailment, hit: Partial<Record<DmgType, number>>, pack: MechanicsPack,
  opts: { aggravated?: boolean; moving?: boolean; deflected?: boolean; witheredStacks?: number; recover?: boolean } = {}, patch = pack.patch,
): AilmentResult {
  const ids: string[] = [];
  const notes: string[] = [];
  const p = (id: string) => {
    ids.push(id);
    return rule(pack, id, patch).params;
  };
  const v = (x: unknown) => (typeof x === 'number' ? x : 0);
  const h = (t: DmgType) => Math.max(0, hit[t] ?? 0);
  let base: number;
  let type: DmgType;
  let durationSec: number;
  if (ailment === 'bleed') {
    type = 'physical';
    base = (h('physical') * v(p('bleed.rate').pctPerSec)) / 100;
    durationSec = v(p('bleed.duration').playerSec);
    const m = p('bleed.moving_player');
    if (opts.aggravated) base *= v(m.aggravatedMultiplier);
    else if (opts.moving) {
      base *= v(m.movingMultiplierOnPlayer);
      notes.push(`Moving multiplies Bleeding on you by ${v(m.movingMultiplierOnPlayer)}`);
    }
  } else if (ailment === 'poison') {
    type = 'chaos';
    base = ((h('physical') + h('chaos')) * v(p('poison.rate').pctPerSec)) / 100;
    durationSec = v(p('poison.duration').sec);
  } else {
    type = 'fire';
    base = (h('fire') * v(p('ignite.rate').pctPerSec)) / 100;
    durationSec = v(p('ignite.duration').sec);
  }
  if (opts.deflected) {
    base *= 1 - v(p('deflect.amount').lessPct) / 100;
    notes.push('The hit was deflected, so its ailment is smaller too');
  }
  const tick = takeHit(profile, { kind: 'dot', damage: { [type]: base }, state: { witheredStacks: opts.witheredStacks } }, pack, patch);
  const bypass = ailment !== 'ignite' && p('es.bypass')[ailment] === true;
  const total = tick.total * durationSec;
  const regen = opts.recover ? ailmentRegen(profile, tick.taken, tick.total, durationSec, bypass, pack, patch) : noRegen();
  ids.push(...regen.ruleIds);
  // every type is scaled to the whole duration, less the regeneration
  const keep = total > 0 ? (total - regen.cut) / total : 1;
  const scaled = Object.fromEntries(DAMAGE_TYPES.map((t) => [t, tick.taken[t] * durationSec * keep])) as Record<DmgType, number>;
  const pools = routeDamage(scaled, { life: profile.life, energyShield: profile.energyShield, ward: profile.ward }, pack, { bypassEs: bypass }, patch);
  notes.push(...regenNotes(opts.recover === true, regen, bypass, profile.energyShield > 0));
  const ruleIds = [...new Set([...ids, ...tick.ruleIds, ...pools.ruleIds])].sort();
  return {
    ailment, type, perSecondRaw: base, perSecond: tick.total, durationSec, total, tick, pools, notes, ruleIds, regen, net: total - regen.cut,
    confidence: rollup(ruleIds.map((id) => rule(pack, id, patch).confidence)),
  };
}
