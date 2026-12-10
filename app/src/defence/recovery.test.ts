import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import rolow from './__fixtures__/rolow-titan-80.json';
import { ailmentDamage } from './ailments';
import { classifyMods, cleanModLines, isDefenceModLine } from './mods';
import type { ModLine } from './mods';
import { checkPack, findRule, loadPack } from './pack';
import { profileFromPob } from './profile';
import { esBackToFull, recoupAfterHit, recoveryRates } from './recovery';
import type { DmgType } from './types';

const one = loadPack(JSON.parse(raw10));
const L = (slot: string, item: string, line: string): ModLine => ({ slot, item, line });
const MODS = [L('Weapon 2 Swap, weapon set 2', 'N', '20% of Fire damage taken as Cold damage'), L('Body Armour', 'M', '20% of Damage taken Recouped as Life')];
const fx = rolow as unknown as { defence: Record<string, number>; config: Record<string, boolean | number> };
const build = (mods: ModLine[] = MODS) => {
  const p = profileFromPob(fx.defence, one, fx.config);
  const m = classifyMods(mods, one);
  p.shift = m.shift;
  p.recovery = { ...p.recovery!, recoup: m.recoup };
  return p;
};
const run = (a: 'bleed' | 'poison' | 'ignite', recover = true, p = build()) => ailmentDamage(p, a, a === 'ignite' ? { fire: 945 } : { physical: 945 }, one, { recover });
const none: Record<DmgType, number> = { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0 };

describe('D6a recovery rules', () => {
  it('both packs pass the check and carry the rules, with the sources pinned to one commit', () => {
    for (const raw of [raw10, raw05]) {
      expect(checkPack(JSON.parse(raw))).toEqual([]);
      const pk = loadPack(JSON.parse(raw));
      expect(findRule(pk, 'es.recharge')?.params).toMatchObject({ pctPerSec: 12.5, delaySec: 4, resetOnLoss: true });
      expect(findRule(pk, 'recoup.default')?.params).toMatchObject({ durationSec: 8, life: true, hitsOnly: true });
      expect(findRule(pk, 'recovery.life_regen')?.confidence).toBe('community-tested');
    }
    const refs = JSON.parse(raw10).refs;
    for (const k of ['pob2-calcdefence', 'pob2-data']) expect(refs[k].url).toContain('0ed218c5477844352ee8b1465ae895a64245a6e1');
  });
});

describe('D6a recovery numbers', () => {
  it('rolow: Life regeneration 75.8 a second, Energy Shield recharge 12.5 percent a second after 4 s, Recoup 20 percent over 8 s', () => {
    const p = build();
    const r = recoveryRates(p, one);
    expect(r.lifeRegen).toBeCloseTo(75.8, 1);
    expect(r.esPerSec).toBeCloseTo(p.energyShield * 0.125, 6);
    expect([r.esDelaySec, r.resetOnLoss]).toEqual([4, true]);
    expect(esBackToFull(p, 337.9, one)).toBeCloseTo(4 + 337.9 / r.esPerSec, 6);
    expect(esBackToFull(p, 0, one)).toBe(0);
    const c = recoupAfterHit(p, { ...none, physical: 200, fire: 138 }, one)!;
    expect([c.life, c.overSec, c.perSec]).toEqual([67.6, 8, 8.45]);
    expect(recoupAfterHit(build([]), { ...none, physical: 200 }, one)).toBeNull();
  });
  it('without the recover switch nothing is taken off, as before', () => {
    const b = run('bleed', false);
    expect([b.regen.cut, b.net, b.total.toFixed(1), b.pools.lifeLeft.toFixed(1)]).toEqual([0, b.total, '1417.5', '471.5']);
  });
  it('Bleed and Poison skip Energy Shield, so regeneration is taken off the whole duration', () => {
    const p = build();
    const rg = p.recovery!.lifeRegen;
    const b = run('bleed');
    expect([b.regen.windowSec, b.regen.cut]).toEqual([5, rg * 5]);
    expect(b.pools.lifeLeft).toBeCloseTo(p.life - (b.total - rg * 5), 4);
    expect(b.pools.esLeft).toBe(p.energyShield);
    expect(b.ruleIds).toContain('recovery.life_regen');
    const q = run('poison');
    expect(q.net).toBeCloseTo(q.total - rg * 4, 6);
    expect(q.pools.lifeLeft).toBeCloseTo(p.life - q.net, 4);
  });
  it('Ignite hits Energy Shield first: regeneration counts only once it is gone, and the shield cannot recharge meanwhile', () => {
    const p = build();
    const i = run('ignite');
    expect([i.regen.windowSec, i.regen.cut, i.pools.lifeLeft]).toEqual([0, 0, p.life]);
    expect([i.ruleIds.includes('es.recharge'), i.notes.length]).toEqual([true, 2]);
    const j = run('ignite', true, { ...p, energyShield: 100 });
    expect(j.regen.windowSec).toBeCloseTo(5 - 100 / j.perSecond, 6);
    expect(j.pools.lifeLeft).toBeCloseTo(p.life - (j.total - 100 - j.regen.cut), 4);
  });
  it('regeneration cannot heal more than the damage', () => {
    const b = run('bleed', true, { ...build(), recovery: { lifeRegen: 100000, wardRegen: 0, recoup: {} } });
    expect([b.pools.lifeLeft, b.regen.cut]).toEqual([build().life, b.total]);
  });
  it('damage taken as: the Ignite shield left is the shield minus the whole total', () => {
    const p = build();
    const i = run('ignite', false);
    expect(i.tick.taken.cold).toBeGreaterThan(0);
    expect(i.pools.esLeft).toBeCloseTo(p.energyShield - i.total, 6);
  });
});

describe('D6a Recoup lines', () => {
  it('reads the Life wording for all types, one type and Elemental; skips Mana, Energy Shield and flasks', () => {
    const m = classifyMods([
      L('Body Armour', 'A', '20% of Damage taken Recouped as Life'), L('Helmet', 'B', '10% of Fire Damage taken Recouped as Life'),
      L('Gloves', 'C', '5% of Elemental Damage taken Recouped as Life'), L('Boots', 'D', '9% of Damage taken Recouped as Mana'),
      L('Ring 1', 'E', '9% of Damage taken Recouped as Energy Shield'), L('Flask 1', 'F', '50% of Damage taken Recouped as Life'),
    ], one);
    expect(m.recoup).toEqual({ physical: 20, fire: 35, cold: 25, lightning: 25, chaos: 20 });
    expect([m.recoupFound.map((x) => x.item), m.found, m.skipped.map((x) => x.item)]).toEqual([['A', 'B', 'C'], [], ['D', 'E', 'F']]);
  });
  it('the import keeps the Recoup Life line and drops Mana and other lines', () => {
    expect(isDefenceModLine('20% of Damage taken Recouped as Mana')).toBe(false);
    const keep = L('Body Armour', 'M', '20% of Damage taken Recouped as Life');
    expect(cleanModLines([keep, L('Ring 1', 'x', '+5 to Strength')])).toEqual([keep]);
  });
});
