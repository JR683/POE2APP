import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import cabrakankan from './__fixtures__/cabrakankan-shaman-80.json';
import cahon from './__fixtures__/cahon-invoker-72.json';
import rolow from './__fixtures__/rolow-titan-80.json';
import { loadPack, rule } from './pack';
import { armourReduction, takeHit } from './pipeline';
import { profileFromPob } from './profile';
import type { DamageEvent, DefenceProfile } from './types';

const one = loadPack(JSON.parse(raw10));
const ea = loadPack(JSON.parse(raw05));
const res = (total: number) => ({ total, max: 75, maxAssumed: false });
const prof = (p: Partial<DefenceProfile> = {}): DefenceProfile => ({
  life: 5000, energyShield: 0, mana: 0, ward: 0, armour: 0, evasion: 0, deflectionRating: 0, blockPct: 0,
  resist: { fire: res(0), cold: res(0), lightning: res(0), chaos: res(0) }, pdr: 0, armourAppliesTo: {}, shift: [],
  damageTakenInc: 0, damageTakenMore: [], provenance: 'manual', origin: {}, assumptions: [], ...p,
});
const hit = (damage: DamageEvent['damage'], extra: Partial<DamageEvent> = {}): DamageEvent => ({ kind: 'hit', damage, ...extra });

describe('golden cases G1 to G7 and G12 (DEFENSE-SYSTEM.md 5.1)', () => {
  it('G1, G2: Armour 10,000 and 20,000 against hits of different sizes (K from the pack)', () => {
    expect([500, 1000, 2000, 5000].map((h) => armourReduction(10000, h, one) * 100)).toEqual([66.67, 50, 33.33, 16.67].map((v) => expect.closeTo(v, 2)));
    expect(armourReduction(20000, 5000, one) * 100).toBeCloseTo(28.57, 2);
    expect(takeHit(prof({ armour: 10000 }), hit({ physical: 1000 }), one).total).toBeCloseTo(500, 6);
  });
  it('G3: 10,000 Armour plus 8% extra PDR against 1,000 takes 420', () => {
    expect(takeHit(prof({ armour: 10000, pdr: 8 }), hit({ physical: 1000 }), one).total).toBeCloseTo(420, 6);
  });
  it('G4: 100,000 Armour plus 20% PDR is capped at 90%, so 1,000 takes 100', () => {
    const r = takeHit(prof({ armour: 100000, pdr: 20 }), hit({ physical: 1000 }), one);
    expect(r.total).toBeCloseTo(100, 6);
    expect(r.ruleIds).toContain('pdr.cap');
  });
  it('G5: Bleed from a 1,000 hit ignores Armour but not extra PDR: 300 per second becomes 276 (0.5-ea: 150 becomes 138)', () => {
    for (const [pack, dps, out] of [[one, 300, 276], [ea, 150, 138]] as const) {
      const rate = rule(pack, 'bleed.rate').params.pctPerSec as number;
      expect((1000 * rate) / 100).toBe(dps);
      const r = takeHit(prof({ armour: 10000, pdr: 8 }), { kind: 'dot', damage: { physical: dps } }, pack);
      expect(r.total).toBeCloseTo(out, 6);
      expect(r.trace.find((s) => s.layer === 'armour')?.whyNot).toBe('Armour does not reduce damage over time');
    }
  });
  it('G6: all of the Armour also counts against fire: 1,000 fire at 75% resistance takes 125', () => {
    const r = takeHit(prof({ armour: 10000, armourAppliesTo: { fire: 100 }, resist: { ...prof().resist, fire: res(75) } }), hit({ fire: 1000 }), one);
    expect(r.total).toBeCloseTo(125, 6);
    expect(r.trace.map((s) => s.layer)).toEqual(['armour', 'resistance']);
  });
  it('G7: half of a 1,000 physical hit taken as fire: 166.7 physical plus 125 fire', () => {
    const r = takeHit(prof({ armour: 10000, shift: [{ from: 'physical', to: 'fire', pct: 50 }], resist: { ...prof().resist, fire: res(75) } }), hit({ physical: 1000 }), one);
    expect([r.shifted.physical, r.shifted.fire]).toEqual([500, 500]);
    expect([r.taken.physical, r.taken.fire, r.total]).toEqual([expect.closeTo(166.67, 2), expect.closeTo(125, 6), expect.closeTo(291.67, 2)]);
  });
  it('G12: the historical 0.1.0 Armour rule (K=12) gives 45.45%', () => {
    expect(armourReduction(10000, 1000, ea, '0.1.0') * 100).toBeCloseTo(45.45, 2);
    expect(takeHit(prof({ armour: 10000 }), hit({ physical: 1000 }), ea, '0.1.0').total).toBeCloseTo(545.45, 2);
  });
});

describe('resistance, overwhelm and damage taken', () => {
  const fire = (total: number, max = 75) => prof({ resist: { ...prof().resist, fire: { total, max, maxAssumed: false } } });
  it('takes Exposure from the pack: -30% in 1.0, -20% in 0.5-ea, and marks the result unverified (order not documented)', () => {
    const r1 = takeHit(fire(75), hit({ fire: 1000 }, { enemy: { exposed: ['fire'] } }), one);
    expect([r1.total, takeHit(fire(75), hit({ fire: 1000 }, { enemy: { exposed: ['fire'] } }), ea).total]).toEqual([expect.closeTo(550, 6), expect.closeTo(450, 6)]);
    expect(r1.confidence).toBe('unverified');
  });
  it('caps at the maximum, floors at the pack floor, and penetration never goes below 0', () => {
    expect(takeHit(fire(120), hit({ fire: 1000 }), one).total).toBeCloseTo(250, 6);
    expect(takeHit(fire(75), hit({ fire: 1000 }, { enemy: { pen: { fire: 10 } } }), one).total).toBeCloseTo(350, 6);
    expect(takeHit(fire(5), hit({ fire: 1000 }, { enemy: { pen: { fire: 20 } } }), one).total).toBeCloseTo(1000, 6);
    expect(takeHit(fire(-10), hit({ fire: 1000 }, { enemy: { pen: { fire: 20 } } }), one).total).toBeCloseTo(1100, 6);
    const floored = takeHit(fire(-250), hit({ fire: 1000 }), one);
    expect([floored.total, floored.confidence]).toEqual([expect.closeTo(3000, 6), 'unverified']);
  });
  it('Overwhelm removes PDR; damage-taken modifiers add up, then multiply; Shock and Withered come from the pack', () => {
    expect(takeHit(prof({ armour: 10000, pdr: 8 }), hit({ physical: 1000 }, { enemy: { overwhelm: 8 } }), one).total).toBeCloseTo(500, 6);
    expect(takeHit(prof({ damageTakenInc: 10 }), hit({ chaos: 1000 }, { takenInc: 10, takenMore: [-10] }), one).total).toBeCloseTo(1080, 6);
    expect(takeHit(prof(), hit({ cold: 1000 }, { state: { shocked: true } }), one).total).toBeCloseTo(1200, 6);
    expect(takeHit(prof(), { kind: 'dot', damage: { chaos: 100 }, state: { witheredStacks: 12 } }, one).total).toBeCloseTo(150, 6);
    expect(takeHit(prof(), hit({ chaos: 100 }, { state: { witheredStacks: 12 } }), one).total).toBeCloseTo(100, 6);
    const w05 = takeHit(prof(), hit({ chaos: 100 }, { state: { witheredStacks: 3 } }), ea);
    expect([w05.total, w05.confidence]).toEqual([expect.closeTo(115, 6), 'unverified']);
  });
  it('is deterministic, never makes a bigger hit hurt less, and a 1-damage floor applies after Armour', () => {
    const p = prof({ armour: 5000, pdr: 10 });
    expect(takeHit(p, hit({ physical: 777 }), one)).toEqual(takeHit(p, hit({ physical: 777 }), one));
    let last = 0;
    for (let h = 100; h <= 20000; h += 700) {
      const t = takeHit(p, hit({ physical: h }), one).total;
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
    expect(takeHit(prof({ armour: 1e9 }), hit({ physical: 2 }), one).total).toBeCloseTo(1, 6);
  });
});

describe("Jerry's three builds (PoB2 fixtures)", () => {
  const POB_ENEMY_HIT = 965; // the enemyPhysicalDamage default PoB used for PhysicalDamageReduction in these exports
  it('reads defences from PoB, assumes max resistance 75 only when PoB did not show it, and says so', () => {
    const p = profileFromPob(rolow.defence, one);
    expect([p.life, p.energyShield, p.armour, p.resist.cold, p.resist.fire]).toEqual([1889, 1339, 16977, { total: 124, max: 75, maxAssumed: false }, { total: 67, max: 75, maxAssumed: true }]);
    const r = takeHit(p, hit({ fire: 1000 }), one);
    expect(r.total).toBeCloseTo(330, 6);
    expect(r.assumptions).toContain('Maximum fire resistance assumed 75% (Path of Building did not export it)');
    expect(r.trace.find((s) => s.layer === 'resistance')?.note).toBe('67% (max assumed)');
    expect(r.ruleIds).toContain('res.cap_default');
    expect(takeHit(p, hit({ cold: 1000 }), one).assumptions.some((a) => a.startsWith('Maximum cold'))).toBe(false);
  });
  it("matches PoB's physical damage reduction from Armour (prints the gap for extra PDR the export does not show)", () => {
    for (const f of [cahon, rolow, cabrakankan]) {
      const p = profileFromPob(f.defence, one);
      const ours = Math.floor(armourReduction(p.armour, POB_ENEMY_HIT, one) * 100);
      const gap = f.defence.PhysicalDamageReduction - ours;
      if (gap !== 0) console.info(`${f.name}: PoB PDR ${f.defence.PhysicalDamageReduction}%, Armour alone ${ours}%, gap ${gap}% (extra PDR not exported)`);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(10);
    }
    expect(Math.floor(armourReduction(rolow.defence.Armour, POB_ENEMY_HIT, one) * 100)).toBe(rolow.defence.PhysicalDamageReduction);
    expect(Math.floor(armourReduction(cahon.defence.Armour, POB_ENEMY_HIT, one) * 100)).toBe(cahon.defence.PhysicalDamageReduction);
  });
});
