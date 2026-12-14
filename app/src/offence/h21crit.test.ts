// H2-1: crit supports (Pinpoint Critical, Overextend, Supercritical ...) counted in the crit chance and bonus of the attack card.
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import type { SupportEntry } from '../gemDataLib';
import type { GemRule } from '../gemRulesLib';
import { attackView } from './attackView';
import { critOf } from './crit';
import { makeBasis } from './enemyPick';
import { damageUse } from './skillMaths';
import { sumSupports } from './supportMaths';
import type { SupportUse } from './supportMaths';
import { fxOf } from './supportsView';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const RULES = (JSON.parse(rulesRaw) as { rules: GemRule[] }).rules;
const sup = (name: string, stats: Record<string, number>): SupportUse => ({
  support: { effect: name, name, family: name, requires: [], excludes: [], adds: [], flags: [], stats: Object.entries(stats).map(([stat, values]) => ({ stat, values })) } as SupportEntry,
  level: 1,
});
const PIN = sup('Pin', { 'support_pinpoint_critical_strike_chance_+%_final': 50 });
const OVER = sup('Over', { 'support_overextend_critical_strike_multiplier_+%_final': 20 });
const SUPER = sup('Super', { 'base_critical_strike_multiplier_+': 30 });
const use = damageUse(OFFENCE, SET).use;
const view = (extra: SupportUse[]) => {
  const b = makeBasis({ o: OFFENCE, set: { ...SET, rules: [...SET.rules, ...RULES] }, pool: POOL, pick: { enemy: 'boss', ticks: [] }, level: 80, weapon: WS?.damage });
  return attackView({ ...use, supports: [...use.supports, ...extra] }, b, { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace', critBonus: 100 }, 'one')!;
};

describe('H2-1: crit supports', () => {
  it('adds them up as more crit chance, more bonus and added bonus', () => {
    const s = sumSupports([PIN, OVER, SUPER], ['Attack'], 'attack', RULES);
    expect([s.critMore, s.bonusMore, s.bonusAdd]).toEqual([1.5, 1.2, 30]);
    expect(s.factors.map((f) => f.kind)).toEqual(['crit', 'crit', 'crit']);
    expect(s.notCounted).toEqual([]);
  });
  it('critOf scales the chance and the bonus with them', () => {
    const c = critOf(5, 100, 100, 50, false, 0, { critMore: 1.5, bonusMore: 1.2, bonusAdd: 30 });
    expect([c.chance, Number(c.bonus.toFixed(6)), Number(c.effect.toFixed(4))]).toEqual([15, 234, 1.351]);
    expect([critOf(5, 100, 100, 50).chance, critOf(5, 100, 100, 50).bonus, critOf(5, 100, 100, 50).sup]).toEqual([10, 150, undefined]);
    expect(critOf(60, 0, 100, 0, false, 0, { critMore: 2, bonusMore: 1, bonusAdd: 0 }).chance).toBe(100);
    expect(critOf(5, 0, 100, 0, true, 0, { critMore: 2, bonusMore: 1, bonusAdd: 0 }).effect).toBe(1);
  });
  it('the support card names what they do', () => {
    const r = (id: string) => RULES.find((x) => x.id === id)!;
    expect(fxOf(r('crit.chance_more'), 50, 'attack').text).toBe('+50% more critical hit chance');
    expect(fxOf(r('crit.multi_more'), 20, 'attack').text).toBe('+20% more critical damage bonus');
    expect(fxOf(r('crit.multi_add'), 30, 'attack').text).toBe('+30% to critical damage bonus');
  });
  it('the attack card counts them in its Critical hits row and maths', () => {
    const base = view([]);
    const more = view([PIN, SUPER]);
    expect([base.crit!.chance, more.crit!.chance, more.crit!.bonus]).toEqual([10.48, 15.72, 130]);
    expect(more.rows.find((r) => r.gem === 'Critical hits')!.sub).toContain('crit supports counted');
    expect(more.maths.some((m) => m.includes('10.48% x 1.5 (supports) = 15.72%'))).toBe(true);
    expect(more.result.perHit / base.result.perHit).toBeCloseTo((1 + 0.1572 * 1.3) / (1 + 0.1048), 6);
  });
});
