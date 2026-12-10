// The hit core (design section 3.3, stages 3 to 5): damage taken as, then Armour, extra PDR and resistances per damage type,
// then damage-taken modifiers. Worst case: no evade, deflect or block (those come with D2). Every number comes from the pack.
import { findRule, rollup, rule } from './pack';
import { DAMAGE_TYPES } from './types';
import type { DamageEvent, DefenceProfile, DmgType, HitResult, MechanicsPack, ResType, TraceStep } from './types';

const zero = (): Record<DmgType, number> => ({ physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0 });
const num = (v: unknown, name: string): number => {
  if (typeof v !== 'number') throw new Error(`Pack parameter ${name} is missing.`);
  return v;
};

// Armour against one hit of size hit: A / (A + K x hit). K comes from the pack.
export function armourReduction(armour: number, hit: number, pack: MechanicsPack, patch = pack.patch): number {
  if (armour <= 0 || hit <= 0) return 0;
  const k = num(rule(pack, 'armour.hit_dr', patch).params.k, 'armour.hit_dr k');
  return armour / (armour + k * hit);
}

export function takeHit(profile: DefenceProfile, ev: DamageEvent, pack: MechanicsPack, patch = pack.patch): HitResult {
  const used = new Set<string>(['order.stages']);
  const trace: TraceStep[] = [];
  const assumptions: string[] = [];
  const p = (id: string) => {
    used.add(id);
    return rule(pack, id, patch).params;
  };
  rule(pack, 'order.stages', patch);
  const hit = ev.kind === 'hit';

  // Stage 3: damage taken as. Every shift reads the original amount; a type cannot shift more than 100%.
  const raw = zero();
  for (const t of DAMAGE_TYPES) raw[t] = Math.max(0, ev.damage[t] ?? 0);
  const shifted = { ...raw };
  const left = { ...raw };
  for (const s of profile.shift) {
    if (s.pct <= 0 || s.from === s.to || raw[s.from] <= 0) continue;
    p('shift.taken_as');
    const amount = Math.min(left[s.from], (raw[s.from] * s.pct) / 100);
    left[s.from] -= amount;
    shifted[s.from] -= amount;
    shifted[s.to] += amount;
    trace.push({ stage: 3, layer: 'taken as', type: s.to, before: raw[s.from], after: amount, applies: true, ruleIds: ['shift.taken_as'], note: `${s.pct}% of ${s.from} taken as ${s.to}` });
  }

  const taken = zero();
  for (const t of DAMAGE_TYPES) {
    let d = shifted[t];
    if (d <= 0) continue;
    // Stage 4a: Armour (hits only), plus extra PDR, capped, minus Overwhelm, for physical.
    const share = t === 'physical' ? 100 : profile.armourAppliesTo[t] ?? 0;
    let dr = 0;
    if (share > 0 && profile.armour > 0) {
      if (!hit) {
        p('armour.not_dot');
        trace.push({ stage: 4, layer: 'armour', type: t, before: d, after: d, applies: false, ruleIds: ['armour.not_dot'], whyNot: 'Armour does not reduce damage over time' });
      } else {
        dr = armourReduction((profile.armour * share) / 100, d, pack, patch);
        used.add('armour.hit_dr');
        if (t !== 'physical') p('armour.applies_to_other_types');
      }
    }
    if (t === 'physical') {
      const ids = hit ? ['armour.hit_dr'] : [];
      if (profile.pdr > 0) {
        p('pdr.additive');
        if (!hit) p('pdr.applies_to_dot');
        ids.push('pdr.additive');
      }
      let total = dr * 100 + profile.pdr;
      const cap = num(rule(pack, 'pdr.cap', patch).params.maxPct, 'pdr.cap maxPct');
      if (total > cap) {
        p('pdr.cap');
        ids.push('pdr.cap');
        total = cap;
      }
      const ow = ev.enemy?.overwhelm ?? 0;
      if (ow > 0) {
        p('pdr.overwhelm');
        ids.push('pdr.overwhelm');
        total = Math.max(0, total - ow);
      }
      dr = total / 100;
      if (profile.pdr > 0 && profile.origin.pdr) trace.push({ stage: 4, layer: 'extra PDR', type: t, before: profile.pdr, after: profile.pdr, applies: true, ruleIds: ['pdr.additive'], note: profile.origin.pdr });
      if (dr > 0 || ids.length) trace.push({ stage: 4, layer: 'damage reduction', type: t, before: d, after: d * (1 - dr), applies: dr > 0, ruleIds: ids, note: `${(dr * 100).toFixed(2)}% less` });
    } else if (dr > 0) {
      trace.push({ stage: 4, layer: 'armour', type: t, before: d, after: d * (1 - dr), applies: true, ruleIds: ['armour.hit_dr', 'armour.applies_to_other_types'], note: `${share}% of Armour applies` });
    }
    const afterDr = d * (1 - dr);
    if (hit && dr > 0) {
      const min = findRule(pack, 'armour.min_damage', patch);
      d = min ? Math.max(afterDr, Math.min(d, num(min.params.minDamage, 'minDamage'))) : afterDr;
      if (min) used.add('armour.min_damage');
    } else d = afterDr;

    // Stage 4b: resistance = total, then Exposure, then floor and cap; Penetration after, never below 0.
    if (t !== 'physical') {
      const res = profile.resist[t as ResType];
      const ids: string[] = [];
      let r = res.total;
      if (ev.enemy?.exposed?.includes(t as ResType) && t !== 'chaos') {
        r += num(p('res.exposure').pct, 'res.exposure pct');
        p('res.exposure_order');
        ids.push('res.exposure', 'res.exposure_order');
      }
      const floor = num(rule(pack, 'res.floor', patch).params.minPct, 'res.floor minPct');
      if (r < floor) {
        r = floor;
        p('res.floor');
        ids.push('res.floor');
      }
      if (r > res.max) {
        r = res.max;
        ids.push('res.cap_default');
        used.add('res.cap_default');
      }
      if (res.maxAssumed) {
        p('res.cap_default');
        const why = `Maximum ${t} resistance assumed ${res.max}% (Path of Building did not export it)`;
        if (!assumptions.includes(why)) assumptions.push(why);
      }
      const pen = ev.enemy?.pen?.[t as ResType] ?? 0;
      if (pen > 0 && r > 0) {
        r = Math.max(num(p('res.penetration').floorPct, 'res.penetration floorPct'), r - pen);
        ids.push('res.penetration');
      }
      trace.push({ stage: 4, layer: 'resistance', type: t, before: d, after: d * (1 - r / 100), applies: r !== 0, ruleIds: ids, note: `${r}%${res.maxAssumed ? ' (max assumed)' : ''}` });
      d *= 1 - r / 100;
    }

    // Stage 5: damage taken modifiers: summed increased/reduced, then each more/less.
    let inc = profile.damageTakenInc + (ev.takenInc ?? 0);
    const more = [...profile.damageTakenMore, ...(ev.takenMore ?? [])];
    if (ev.state?.shocked) inc += num(p('shock.chance').takenIncPct, 'shock takenIncPct');
    const stacks = ev.state?.witheredStacks ?? 0;
    if (stacks > 0) {
      const w = rule(pack, 'withered', patch).params;
      const cap = typeof w.stacks === 'number' ? Math.min(stacks, w.stacks) : stacks;
      const per = !hit && typeof w.dotTakenIncPctPerStack === 'number' ? w.dotTakenIncPctPerStack : t === 'chaos' && typeof w.chaosTakenIncPctPerStack === 'number' ? w.chaosTakenIncPctPerStack : 0;
      if (per) {
        used.add('withered');
        inc += cap * per;
      }
    }
    if (inc !== 0 || more.length) {
      used.add('dmgtaken.order');
      rule(pack, 'dmgtaken.order', patch);
      const after = d * Math.max(0, 1 + inc / 100) * more.reduce((m, x) => m * Math.max(0, 1 + x / 100), 1);
      trace.push({ stage: 5, layer: 'damage taken', type: t, before: d, after, applies: true, ruleIds: ['dmgtaken.order'], note: `${inc}% increased, more ${more.join(', ') || 'none'}` });
      d = after;
    }
    taken[t] = d;
  }
  const ruleIds = [...used].sort();
  const total = DAMAGE_TYPES.reduce((s, t) => s + taken[t], 0);
  return {
    packId: pack.id, patch, kind: ev.kind, raw, shifted, taken, total,
    confidence: rollup(ruleIds.map((id) => rule(pack, id, patch).confidence)),
    ruleIds, assumptions: [...profile.assumptions, ...assumptions], trace,
  };
}
