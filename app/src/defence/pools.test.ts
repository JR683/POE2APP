import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import cabrakankan from './__fixtures__/cabrakankan-shaman-80.json';
import cahon from './__fixtures__/cahon-invoker-72.json';
import rolow from './__fixtures__/rolow-titan-80.json';
import { loadPack, rule } from './pack';
import { takeHit } from './pipeline';
import { maxHit, outcome, routeDamage } from './pools';
import { profileFromPob } from './profile';
import { DAMAGE_TYPES } from './types';
import type { DefenceProfile } from './types';

const one = loadPack(JSON.parse(raw10));
const ea = loadPack(JSON.parse(raw05));
const res = (total: number) => ({ total, max: 75, maxAssumed: false });
const prof = (p: Partial<DefenceProfile> = {}): DefenceProfile => ({
  life: 5000, energyShield: 0, mana: 0, ward: 0, armour: 0, evasion: 0, deflectionRating: 0, blockPct: 0,
  resist: { fire: res(0), cold: res(0), lightning: res(0), chaos: res(0) }, pdr: 0, armourAppliesTo: {}, shift: [],
  damageTakenInc: 0, damageTakenMore: [], provenance: 'manual', origin: {}, assumptions: [], ...p,
});
const only = (t: string, v: number) => ({ physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0, [t]: v });

describe('G8: max hit by bisection', () => {
  it('Life 5,000 and Armour 10,000 (K from the pack): bisection equals the closed form 5,854.1', () => {
    const k = rule(one, 'armour.hit_dr').params.k as number;
    const [L, A] = [5000, 10000];
    const closed = (L * k + Math.sqrt((L * k) ** 2 + 4 * k * L * A)) / (2 * k);
    expect(closed).toBeCloseTo(5854.1, 1);
    expect(Math.abs(maxHit(prof({ armour: A }), 'physical', one).hit - closed)).toBeLessThan(0.01);
  });
  it('with 8% extra PDR it is 6,374.3; Life 1,000 with PDR capped at 90% survives a 10,000 hit', () => {
    expect(maxHit(prof({ armour: 10000, pdr: 8 }), 'physical', one).hit).toBeCloseTo(6374.3, 1);
    expect(maxHit(prof({ life: 1000, pdr: 95 }), 'physical', one).hit).toBeCloseTo(10000, 3);
  });
  it('a deflected hit is 40% smaller, so the deflected max hit is bigger; Runic Ward adds to the pool only from 0.5.0 on', () => {
    expect(maxHit(prof(), 'fire', one, { deflected: true }).hit).toBeCloseTo(5000 / 0.6, 3);
    expect(maxHit(prof({ ward: 500 }), 'fire', one).hit).toBeCloseTo(5500, 3);
    expect(maxHit(prof({ ward: 500 }), 'fire', ea, {}, '0.1.0').hit).toBeCloseTo(5000, 3);
  });
});

describe('G9: Energy Shield, Life and Runic Ward', () => {
  const pools = { life: 2000, energyShield: 3000, ward: 0 };
  it('4,000 chaos uses all 3,000 ES to stop 1,500, then Life takes 2,500 and the character dies by 500', () => {
    const r = routeDamage(only('chaos', 4000), pools, one);
    expect([r.esLeft, r.lifeLeft, r.survived, r.diesBy]).toEqual([0, -500, false, 500]);
    expect(r.ruleIds).toEqual(['es.chaos_double']);
  });
  it('the same damage from Bleeding or Poison skips ES: Life takes all of it', () => {
    const r = routeDamage(only('chaos', 4000), pools, one, { bypassEs: true });
    expect([r.esLeft, r.lifeLeft, r.ruleIds]).toEqual([3000, -2000, ['es.bypass']]);
  });
  it('Runic Ward takes over at 1 Life, then the last point of Life goes', () => {
    const w = { life: 1000, energyShield: 0, ward: 300 };
    expect([routeDamage(only('fire', 1200), w, one).lifeLeft, routeDamage(only('fire', 1200), w, one).wardLeft]).toEqual([1, 99]);
    expect(routeDamage(only('fire', 1300), w, one).survived).toBe(false);
    expect(routeDamage(only('fire', 500), w, one).wardLeft).toBe(300);
  });
  it('a worst-case outcome joins the hit and the pools and keeps the lowest confidence', () => {
    const o = outcome(prof({ energyShield: 1000 }), { kind: 'hit', damage: { chaos: 1000 } }, one);
    expect([o.pools.esLeft, o.pools.lifeLeft, o.confidence]).toEqual([0, 4500, 'community-tested']);
  });
});

describe("Jerry's builds: extra PDR and max hit against Path of Building", () => {
  const builds = [rolow, cabrakankan, cahon].map((f) => ({ f, p: profileFromPob(f.defence, one, f.config) }));
  it("derives extra PDR from PoB's total, so all three match PoB's physical damage reduction", () => {
    for (const { f, p } of builds) {
      const hit = f.config.enemyPhysicalDamage as number;
      const r = takeHit(p, { kind: 'hit', damage: { physical: hit } }, one);
      expect(Math.floor((1 - r.taken.physical / hit) * 100 + 1e-9)).toBe(f.defence.PhysicalDamageReduction);
    }
    const cab = builds[1].p;
    expect([cab.pdr, cab.origin.pdr]).toEqual([expect.closeTo(3.83, 2), "derived from Path of Building's total"]);
    expect(takeHit(cab, { kind: 'hit', damage: { physical: 1000 } }, one).trace.find((s) => s.layer === 'extra PDR')?.note).toBe("derived from Path of Building's total");
    expect([builds[0].p.pdr, builds[2].p.pdr]).toEqual([0, 0]);
  });
  it("max hit per type against PoB's default enemy (its 3% penetration); differences are printed, not failed", () => {
    const name = (t: string) => `${t[0].toUpperCase()}${t.slice(1)}MaximumHitTaken`;
    const ours = (f: typeof rolow, p: DefenceProfile, t: (typeof DAMAGE_TYPES)[number]) => {
      const c = f.config as Record<string, number>;
      return maxHit(p, t, one, { enemy: { pen: { fire: c.enemyFirePen, cold: c.enemyColdPen, lightning: c.enemyLightningPen } } }).hit;
    };
    for (const { f, p } of builds) console.info(`${f.name} max hit ours/PoB: ${DAMAGE_TYPES.map((t) => `${t} ${Math.round(ours(f, p, t))}/${(f.defence as Record<string, number>)[name(t)]}`).join(', ')}`);
    for (const t of DAMAGE_TYPES) expect(ours(cahon, builds[2].p, t) / (cahon.defence as Record<string, number>)[name(t)]).toBeCloseTo(1, 2);
    expect(ours(rolow, builds[0].p, 'physical') / rolow.defence.PhysicalMaximumHitTaken).toBeCloseTo(1, 2);
    expect(ours(cabrakankan, builds[1].p, 'chaos') / cabrakankan.defence.ChaosMaximumHitTaken).toBeCloseTo(1, 2);
  });
});
