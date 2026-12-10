import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import cabra from './__fixtures__/cabrakankan-shaman-80.json';
import cahon from './__fixtures__/cahon-invoker-72.json';
import rolow from './__fixtures__/rolow-titan-80.json';
import { loadPack } from './pack';
import { buildDefenceView, defaultInput } from './view';
import type { CharacterLike, DefenceView } from './view';

const one = loadPack(JSON.parse(raw10));
const ea = loadPack(JSON.parse(raw05));
const ch = (f: typeof rolow) => f as unknown as CharacterLike;
const view = (f: typeof rolow, patch: Partial<ReturnType<typeof defaultInput>> = {}, pack = one): DefenceView => {
  const r = buildDefenceView(ch(f), pack, { ...defaultInput(ch(f), pack), ...patch });
  if (!r.ok) throw new Error(r.reason);
  return r.view;
};

describe('defence view of the test builds', () => {
  it('uses the level for the accuracy unless one is typed, and starts at the build level and half its Life', () => {
    const lv = view(rolow, { level: 82 });
    expect([lv.accuracy.used, lv.accuracy.source, lv.accuracy.badge]).toEqual([2114, 'level', 'Derived from Path of Building']);
    const typed = view(rolow, { level: 82, accuracy: 3000 });
    expect([typed.accuracy.used, typed.accuracy.source, typed.input.accuracy]).toEqual([3000, 'typed', 3000]);
    expect(typed.avoid.evadePct).toBeLessThan(lv.avoid.evadePct);
    expect(view(rolow, { level: null }).accuracy.source).toBe('none');
    expect(defaultInput(ch(rolow), one)).toEqual({ type: 'physical', size: 945, accuracy: null, level: 80 });
    expect(defaultInput({ level: 100 }, one).level).toBe(85);
  });
  it('rolow: pools, max hits against Path of Building, resists and Armour', () => {
    const v = view(rolow, { level: 82 });
    expect([v.packId, v.patch]).toEqual([one.id, one.patch]);
    expect(v.pools).toMatchObject({ life: 1889, energyShield: 1339, ward: 248, mana: 890, total: 3476 });
    expect(v.pools.rules.map((r) => r.id)).toEqual(['es.chaos_double', 'ward.runic']);
    const phys = v.maxHits.find((m) => m.type === 'physical')!;
    expect(phys.hit).toBeCloseTo(4724.9, 0);
    expect([phys.pob, phys.maxAssumed, phys.weakest]).toEqual([4724, false, false]);
    expect(phys.diffPct).toBeCloseTo(0, 1);
    expect(v.weakest).toBe('chaos');
    expect(v.maxHits.every((m) => m.deflectedHit > m.hit && m.confidence === 'community-tested')).toBe(true);
    expect(v.maxHits.map((m) => m.maxAssumed)).toEqual([false, true, false, true, true]);
    const cold = v.resists.find((r) => r.type === 'cold')!;
    expect([cold.shown, cold.max, cold.over, cold.maxAssumed, cold.penetration]).toEqual([75, 75, 49, false, 3]);
    expect(v.resists.find((r) => r.type === 'chaos')!.penetration).toBeNull();
    expect([v.armour.armour, v.armour.k, v.armour.capPct, v.armour.pobTotal, v.armour.pobEnemyHit]).toEqual([16977, 10, 90, 63, 965]);
    expect(v.armour.reductionPct).toBeCloseTo(64.24, 2);
    expect(v.armour.pobArmourPct).toBeCloseTo(63.76, 2);
    expect([v.armour.extraPdr, v.armour.derived, v.armour.extraOrigin]).toEqual([0, true, "derived from Path of Building's total"]);
    expect(v.armour.curve).toHaveLength(10);
    expect(v.armour.curve.every((c, i) => i === 0 || c.reductionPct < v.armour.curve[i - 1].reductionPct)).toBe(true);
  });
  it('rolow: avoidance, the example hit and the ailments', () => {
    const v = view(rolow, { level: 82 });
    expect([v.avoid.evadePct, v.avoid.blockPct, v.avoid.deflectPct, v.avoid.deflectionRating]).toEqual([expect.closeTo(19.12, 2), 28, 0, 0]);
    expect([v.avoid.worst, v.avoid.expected]).toEqual([expect.closeTo(337.92, 2), expect.closeTo(196.78, 2)]);
    expect(v.avoid.landsPct).toBeCloseTo(58.23, 2);
    expect(v.example).toMatchObject({ type: 'physical', size: 945, survived: true, wardLeft: 248 });
    expect(v.example.esLeft).toBeCloseTo(1001.08, 2);
    expect(v.ailments.map((a) => [a.ailment, a.durationSec, a.confidence])).toEqual([['bleed', 5, 'community-tested'], ['poison', 4, 'unverified'], ['ignite', 5, 'unverified']]);
    expect(v.ailments[0].total).toBeCloseTo(1417.5, 1);
    expect(v.ailments[1].esLeft).toBe(1339);
    const old = view(rolow, { level: 82 }, ea);
    expect(old.ailments[0].perSecond / v.ailments[0].perSecond).toBeCloseTo(0.5, 6);
    expect(old.ailments.map((a) => a.durationSec)).toEqual([5, 2, 4]);
    expect(old.packId).toBe(ea.id);
  });
  it('cabrakankan shows the extra reduction derived from Path of Building; cahon matches its max hits', () => {
    const c = view(cabra, { level: 80 });
    expect(c.armour.extraPdr).toBeCloseTo(3.83, 2);
    expect(c.armour.derived).toBe(true);
    expect(c.trace.find((t) => t.layer === 'Extra physical reduction')).toMatchObject({ applies: true, why: "derived from Path of Building's total" });
    const h = view(cahon, { level: 72 });
    for (const m of h.maxHits) expect(m.diffPct!).toBeCloseTo(0, 1);
  });
  it('the trace lists every layer in stage order with its rules and sources', () => {
    const v = view(rolow, { level: 82 });
    const stages = v.trace.map((t) => t.stage);
    expect(stages).toEqual([...stages].sort((a, b) => a - b));
    expect(v.trace.map((t) => t.layer)).toEqual(['Evade', 'Damage taken as', 'Armour', 'Deflect', 'Block', 'Energy Shield', 'Life']);
    expect(v.trace.find((t) => t.layer === 'Armour')).toMatchObject({ change: '945 to 338', applies: true, why: '64.24% less' });
    expect(v.trace.find((t) => t.layer === 'Deflect')).toMatchObject({ applies: false, change: '0.0%' });
    for (const t of v.trace) for (const r of t.rules) expect(r.claim).not.toBe('');
    const fire = view(rolow, { type: 'fire', size: 1500, level: 82 });
    expect(fire.trace.find((t) => t.layer === 'Resistance')).toMatchObject({ applies: true });
    expect(fire.example.taken).toBeCloseTo(495, 6);
    expect(v.notCalculated).toHaveLength(3);
  });
  it('is repeatable, grows with the hit, falls back safely and refuses a build with no defence numbers', () => {
    expect(JSON.stringify(view(rolow, { level: 82 }))).toBe(JSON.stringify(view(rolow, { level: 82 })));
    let last = 0;
    for (const size of [50, 500, 2000, 8000, 30000]) {
      const e = view(rolow, { size, level: 82 }).example;
      expect(e.taken).toBeGreaterThanOrEqual(last);
      last = e.taken;
    }
    expect(view(rolow, { size: NaN, level: 82 }).input.size).toBe(945);
    expect(view(rolow, { type: 'nope' as 'fire', level: 82 }).input.type).toBe('physical');
    expect(view(rolow, { size: 90000, level: 82 }).example.survived).toBe(false);
    const bad = buildDefenceView({ level: 80 }, one, defaultInput({ level: 80 }, one));
    expect(bad).toEqual({ ok: false, reason: 'This character was saved without defence numbers. Import the Path of Building 2 code again.' });
  });
});
