import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { ailmentDamage } from './ailments';
import { avoidance, deflectChance, evadeChance, hitReport } from './avoidance';
import { loadPack, rule } from './pack';
import { takeHit } from './pipeline';
import { maxHit } from './pools';
import { DAMAGE_TYPES } from './types';
import type { DamageEvent, DefenceProfile, DmgType } from './types';

const one = loadPack(JSON.parse(raw10));
const ea = loadPack(JSON.parse(raw05));
const res = (total: number) => ({ total, max: 75, maxAssumed: false });
const prof = (p: Partial<DefenceProfile> = {}): DefenceProfile => ({
  life: 5000, energyShield: 0, mana: 0, ward: 0, armour: 0, evasion: 0, deflectionRating: 0, blockPct: 0,
  resist: { fire: res(0), cold: res(0), lightning: res(0), chaos: res(0) }, pdr: 0, armourAppliesTo: {}, shift: [],
  damageTakenInc: 0, damageTakenMore: [], provenance: 'manual', origin: {}, assumptions: [], ...p,
});

describe('avoidance: G10, G11 and expected vs worst case', () => {
  it('G10: Deflect against accuracy 2,114 with 5,000 Deflection is 33.16%; expected damage x0.867', () => {
    expect(deflectChance(5000, 2114, one)).toBeCloseTo(33.16, 2);
    const a = avoidance(prof({ deflectionRating: 5000 }), { kind: 'hit', damage: { physical: 1000 }, enemy: { accuracy: 2114 } }, one);
    expect(a.multiplier).toBeCloseTo(0.867, 3);
  });
  it('G11: a monster with 3,000 accuracy against 10,000 Evasion misses 43.18%; at most 95%', () => {
    expect(evadeChance(10000, 3000, one)).toBeCloseTo(43.18, 2);
    expect(evadeChance(1e6, 1, one)).toBeCloseTo(95, 2);
    expect(evadeChance(1e12, 0, one)).toBeLessThanOrEqual(95);
  });
  it('expected = worst x (1 - evade) x (1 - deflect x 40%) x (1 - block); red-flash hits skip evade and block', () => {
    const p = prof({ evasion: 10000, deflectionRating: 5000, blockPct: 30 });
    const ev: DamageEvent = { kind: 'hit', damage: { fire: 2000 }, enemy: { accuracy: 3000 } };
    const r = hitReport(p, ev, one);
    const d = deflectChance(5000, 3000, one) / 100;
    expect(r.worst.hit.total).toBe(2000);
    expect(r.expectedTotal).toBeCloseTo(2000 * (1 - 0.43182) * (1 - d * 0.4) * 0.7, 1);
    expect(r.worst.pools.lifeLeft).toBe(3000);
    const red = avoidance(p, { ...ev, evadable: false, blockable: false }, one);
    expect([red.evadePct, red.blockPct, red.notes]).toEqual([0, 0, ['This hit cannot be evaded', 'This hit cannot be blocked']]);
    expect(avoidance(prof({ evadePct: 25 }), { kind: 'hit', damage: { cold: 100 } }, one).notes[0]).toContain("Path of Building's number");
    expect(avoidance(p, { kind: 'dot', damage: { fire: 100 } }, one).multiplier).toBe(1);
  });
});

describe('Bleeding, Poison and Ignite: G5 and G13', () => {
  const p = prof({ armour: 10000, pdr: 8, energyShield: 2000 });
  it('G5 and G13: a 1,000 physical hit bleeds 300 per second for 5 s on a player (8 s is for monsters); 0.5-ea: 150 for 5 s', () => {
    const b = ailmentDamage(p, 'bleed', { physical: 1000 }, one);
    expect([b.perSecondRaw, b.perSecond, b.durationSec, b.total]).toEqual([300, expect.closeTo(276, 6), 5, expect.closeTo(1380, 6)]);
    expect(rule(one, 'bleed.duration').params.monsterSec).toBe(8);
    expect([b.pools.esLeft, b.pools.lifeLeft]).toEqual([2000, expect.closeTo(3620, 6)]);
    const old = ailmentDamage(p, 'bleed', { physical: 1000 }, ea);
    expect([old.perSecondRaw, old.durationSec]).toEqual([150, 5]);
  });
  it('moving does not double Bleeding on a player; aggravated does', () => {
    expect(ailmentDamage(prof(), 'bleed', { physical: 1000 }, one, { moving: true }).perSecondRaw).toBe(300);
    expect(ailmentDamage(prof(), 'bleed', { physical: 1000 }, one, { aggravated: true }).perSecondRaw).toBe(600);
  });
  it('Poison scales from physical and chaos, skips ES and lasts 4 s (0.5-ea: 2 s); Ignite uses fire resistance, hits ES and lasts 5 s (0.5-ea: 4 s)', () => {
    const q = prof({ energyShield: 1000, resist: { ...prof().resist, fire: res(75), chaos: res(20) } });
    const po = ailmentDamage(q, 'poison', { physical: 500, chaos: 500 }, one);
    expect([po.perSecondRaw, po.perSecond, po.durationSec, po.pools.esLeft, po.confidence]).toEqual([200, expect.closeTo(160, 6), 4, 1000, 'unverified']);
    expect(ailmentDamage(q, 'poison', { physical: 500, chaos: 500 }, ea).durationSec).toBe(2);
    const ig = ailmentDamage(q, 'ignite', { fire: 2000 }, one);
    expect([ig.perSecondRaw, ig.perSecond, ig.durationSec, ig.total, ig.pools.esLeft]).toEqual([400, expect.closeTo(100, 6), 5, expect.closeTo(500, 6), 500]);
    expect(ailmentDamage(q, 'ignite', { fire: 2000 }, ea).durationSec).toBe(4);
    expect(ailmentDamage(q, 'ignite', { fire: 2000 }, one, { deflected: true }).perSecondRaw).toBeCloseTo(240, 6);
  });
});

describe('invariants (design 5.2), fixed seed', () => {
  let seed = 20261209;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const randomProfile = () => prof({
    life: 500 + rnd() * 5000, energyShield: rnd() * 3000, ward: rnd() < 0.3 ? rnd() * 500 : 0, armour: rnd() * 30000, pdr: rnd() * 30,
    resist: { fire: res(rnd() * 110 - 30), cold: res(rnd() * 80), lightning: res(rnd() * 80), chaos: res(rnd() * 75 - 20) },
    armourAppliesTo: { fire: rnd() < 0.5 ? rnd() * 50 : 0 }, shift: rnd() < 0.5 ? [{ from: 'physical', to: 'cold', pct: rnd() * 60 }] : [],
  });
  const cases = Array.from({ length: 25 }, randomProfile);
  const hit = (t: DmgType, h: number): DamageEvent => ({ kind: 'hit', damage: { [t]: h } });
  it('more damage never hurts less; shifting keeps the total; every rule used exists with a source', () => {
    for (const p of cases) for (const t of DAMAGE_TYPES) {
      let last = 0;
      for (const h of [10, 100, 1000, 5000, 20000]) {
        const r = takeHit(p, hit(t, h), one);
        expect(r.total).toBeGreaterThanOrEqual(last - 1e-9);
        last = r.total;
        expect(DAMAGE_TYPES.reduce((s, x) => s + r.shifted[x], 0)).toBeCloseTo(h, 6);
        for (const id of [...r.ruleIds, ...r.trace.flatMap((s) => s.ruleIds)]) expect(rule(one, id).sources.length).toBeGreaterThan(0);
      }
    }
  });
  it('physical reduction stays under the cap; adding a layer never adds damage; max hit grows with Life, Armour, PDR and resistance', () => {
    const cap = rule(one, 'pdr.cap').params.maxPct as number;
    for (const p of cases.slice(0, 8)) {
      const r = takeHit({ ...p, shift: [] }, hit('physical', 1000), one);
      expect(1 - r.taken.physical / 1000).toBeLessThanOrEqual(cap / 100 + 1e-9);
      const base = takeHit(p, hit('fire', 3000), one).total;
      expect(takeHit({ ...p, damageTakenMore: [-10] }, hit('fire', 3000), one).total).toBeLessThanOrEqual(base);
      const m = (q: DefenceProfile, t: DmgType) => maxHit(q, t, one).hit;
      expect(m({ ...p, life: p.life + 500 }, 'physical')).toBeGreaterThan(m(p, 'physical'));
      expect(m({ ...p, armour: p.armour + 5000 }, 'physical')).toBeGreaterThanOrEqual(m(p, 'physical'));
      expect(m({ ...p, pdr: p.pdr + 5 }, 'physical')).toBeGreaterThanOrEqual(m(p, 'physical'));
      expect(m({ ...p, resist: { ...p.resist, cold: res(p.resist.cold.total + 10) } }, 'cold')).toBeGreaterThanOrEqual(m(p, 'cold'));
    }
  });
  it('same input and pack give the same result and trace; an unverified rule makes the result unverified', () => {
    for (const p of cases.slice(0, 5)) expect(JSON.stringify(takeHit(p, hit('cold', 1234), one))).toBe(JSON.stringify(takeHit(p, hit('cold', 1234), one)));
    expect(takeHit(prof(), hit('fire', 100), one, undefined).confidence).toBe('community-tested');
    expect(takeHit(prof({ resist: { ...prof().resist, fire: res(-300) } }), hit('fire', 100), one).confidence).toBe('unverified');
  });
});
