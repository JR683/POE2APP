import { describe, expect, it } from 'vitest';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import verifiedRaw from '../../data/gems/verified.json?raw';
import { checkGemRules, classifyStat, comparePatch, coverage, effectMath, ledgerState, parseVerified, ruleApplies, rulesFor, vanishedStats } from './gemRulesLib';
import type { GemRule, GemRules } from './gemRulesLib';

const REAL = JSON.parse(rulesRaw) as GemRules;
const rule = (id: string, stats: string[], more: Partial<GemRule> = {}): GemRule => ({ id, effect: 'more', stats, patchFrom: '0.1.0', confidence: 'unverified', ...more });
const file = (rules: unknown[]): Record<string, unknown> => ({ ...REAL, rules });
const sup = (name: string, stats: string[], flags: string[] = []) => ({ effect: name + 'Player', name, stats: stats.map((stat) => ({ stat, values: 1 })), flags });
const MINI = { dataPatch: '0.5.5.10', gems: [{ id: 'G/A', name: 'Alpha' }, { id: 'G/B', name: 'Beta' }, { id: 'G/C', name: 'Gamma' }], prints: { 'G/A': 'a1', 'G/B': 'b1', 'G/C': 'c1' },
  supports: [sup('Cascade', ['dmg_more', 'area_x']), sup('Mixed', ['dmg_more', 'odd_stat']), sup('Odd', ['odd_stat', 'odder']), sup('Areas', ['area_x']), sup('Flag', [], ['no_crit'])] };
const RULES = [rule('more.a', ['dmg_more']), rule('ignore.a', ['area_x'], { effect: 'ignore' }), rule('crit.none', ['no_crit'], { effect: 'noCrit' })];

describe('gem-rules.json (O6b)', () => {
  it('the shipped registry passes its own check', () => {
    expect(checkGemRules(REAL)).toEqual([]);
    expect(REAL.rules.length).toBeGreaterThan(15);
    expect(REAL.rules.every((r) => r.confidence === 'unverified' && r.patchFrom === '0.1.0' && (!r.patchTo || r.patchTo === '1.0.0'))).toBe(true); // RULES10: the 0.5-only rules end at 1.0.0
  });
  it('the ledger starts empty and parses', () => {
    expect(parseVerified(JSON.parse(verifiedRaw))).toEqual([]);
    expect(parseVerified({ schema: 2, entries: [] })).toBeNull();
  });
  it('catches broken rules', () => {
    const errs = (r: unknown): string => checkGemRules(file([r])).join(' | ');
    expect(errs(rule('Bad id', ['x']))).toContain('group.name');
    expect(errs(rule('more.x', ['x'], { effect: 'triple' as GemRule['effect'] }))).toContain('unknown effect');
    expect(errs(rule('more.x', []))).toContain('non-empty list of stat ids');
    expect(errs(rule('more.x', ['x'], { patchTo: '0.1.0' }))).toContain('later patch');
    expect(errs(rule('more.x', ['x'], { confidence: 'sure' as GemRule['confidence'] }))).toContain('confidence');
    expect(errs(rule('more.x', ['x'], { sources: [{ ref: 'nope', claim: 'c' }] }))).toContain('known ref');
    expect(errs(rule('more.x', ['x'], { vectors: [{ name: 'V', in: { value: -30, base: 100 }, out: 60, source: 'math' }] }))).toContain('gives 70, not 60');
    expect(checkGemRules(file([rule('more.x', ['x']), rule('more.y', ['x'])])).join()).toContain('already in a rule');
    expect(checkGemRules(file([rule('more.x', ['x'], { patchTo: '1.0.0' }), rule('more.y', ['x'], { patchFrom: '1.0.0' })]))).toEqual([]);
    expect(checkGemRules({ ...REAL, refs: { r: { title: 't', url: 'http://x', accessed: '2026-12-10' } } }).join()).toContain('https url');
    expect(checkGemRules(null)).toEqual(['not an object']);
  });
});

describe('effect maths and patches (O6b)', () => {
  it('turns one stat value into a number', () => {
    expect(effectMath('more', -30, 100)).toBeCloseTo(70);
    expect(effectMath('speedInc', 15, 1)).toBeCloseTo(1.15);
    expect(effectMath('projectiles', 2, 1)).toBe(3);
    expect(effectMath('extraArea', 1, 1)).toBe(3);
    expect(effectMath('extraUse', 1, 1)).toBe(2);
    expect(effectMath('critMultiAdd', 100, 100)).toBe(200);
    expect(effectMath('ignore', 50, 7)).toBe(7);
  });
  it('picks the rules for a patch', () => {
    expect(comparePatch('0.5.5.10', '0.5.5')).toBe(0);
    expect(comparePatch('1.0.0', '0.5.5')).toBe(1);
    const old = rule('more.old', ['x'], { patchTo: '1.0.0' });
    const neu = rule('more.new', ['x'], { patchFrom: '1.0.0' });
    const data = { ...REAL, rules: [old, neu] };
    expect(rulesFor(data, '0.5.5.10').map((r) => r.id)).toEqual(['more.old']);
    expect(rulesFor(data, '1.0.0').map((r) => r.id)).toEqual(['more.new']);
    expect(rulesFor(data, null).map((r) => r.id)).toEqual(['more.new']);
    expect(ruleApplies(old, '0.1.0')).toBe(true);
    expect(classifyStat(rulesFor(data, '1.0.0'), 'x')?.id).toBe('more.new');
    expect(classifyStat([old], 'y')).toBeNull();
  });
});

describe('coverage, vanished stats and the ledger (O6b)', () => {
  it('sorts supports by how much the rules understand', () => {
    const c = coverage(MINI, RULES);
    expect(c.counted).toEqual(['Cascade', 'Flag']);
    expect(c.partial).toEqual(['Mixed']);
    expect(c.none).toEqual(['Odd']);
    expect(c.noDamage).toEqual(['Areas']);
    expect(c.unknown).toEqual([{ stat: 'odd_stat', supports: 2 }, { stat: 'odder', supports: 1 }]);
  });
  it('lists rule stats no support uses any more', () => {
    expect(vanishedStats(MINI, RULES)).toEqual([]);
    expect(vanishedStats(MINI, [...RULES, rule('more.z', ['renamed_stat'])])).toEqual(['renamed_stat']);
  });
  it('marks checked gems as changed when their fingerprint moves', () => {
    const e = { gem: 'G/A', fingerprint: 'a1', how: 'PoB 2 side by side', checkedAt: '2026-12-10', patch: '0.5.5.10' };
    expect(ledgerState(e, MINI)).toBe('checked');
    expect(ledgerState({ ...e, fingerprint: 'old' }, MINI)).toBe('changed');
    expect(ledgerState({ ...e, gem: 'G/Z' }, MINI)).toBe('gone');
  });
});
