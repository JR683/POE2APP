import { describe, expect, it } from 'vitest';
import { checkPack, comparePatch, confidenceOf, findRule, loadPack, rollup, rule } from './pack';
import packSrc from './pack.ts?raw';

const src = { ref: 'g', claim: 'patch notes' };
const mini = () => ({
  schema: 1, id: 'poe2-test', game: 'poe2', patch: '2.1.0', builtAt: '2026-12-09', verifiedAt: '2026-12-09',
  refs: { g: { title: 'Notes', url: 'https://example.org/notes', accessed: '2026-12-09' } },
  rules: [
    { id: 'armour.hit_dr', patchFrom: '1.0.0', patchTo: '2.0.0', stage: 4, formula: 'armour_dr', params: { k: 12 }, confidence: 'community-tested', sources: [src] },
    { id: 'armour.hit_dr', patchFrom: '2.0.0', stage: 4, formula: 'armour_dr', params: { k: 10 }, confidence: 'community-tested', sources: [src], vectors: [{ name: 'G1', in: { armour: 10000, hit: 1000 }, out: 50, source: 'x' }] },
    { id: 'block.cap', patchFrom: '1.0.0', patchTo: null, stage: 8, formula: 'cap', params: { maxPct: 50 }, confidence: 'confirmed', sources: [src], pob: { value: 75, at: 'Misc.lua' } },
    { id: 'res.floor', patchFrom: '1.0.0', formula: 'floor', params: { minPct: -200 }, confidence: 'unverified', sources: [src] },
  ],
});
const broken = (change: (p: ReturnType<typeof mini>) => void) => {
  const p = mini();
  change(p);
  return checkPack(p).join(' | ');
};

describe('mechanics pack check', () => {
  it('accepts a good pack and loads it', () => {
    expect(checkPack(mini())).toEqual([]);
    expect(loadPack(mini()).rules).toHaveLength(4);
  });
  it('only knows the three confidence levels', () => {
    expect(broken((p) => void (p.rules[2].confidence = 'strongly supported'))).toContain('confidence must be confirmed, community-tested or unverified');
  });
  it('needs a source from the refs list for every rule', () => {
    expect(broken((p) => void (p.rules[3].sources = []))).toContain('needs at least one source');
    expect(broken((p) => void (p.rules[3].sources = [{ ref: 'nope', claim: 'x' }]))).toContain('source nope is not in refs');
    expect(broken((p) => void (p.refs.g.url = 'http://example.org'))).toContain('https url');
  });
  it('refuses overlapping patch ranges, rules from a later patch and bad numbers', () => {
    expect(broken((p) => void (p.rules[0].patchTo = '2.0.1'))).toContain('two rules with this id cover the same patch');
    expect(broken((p) => void (p.rules[3].patchFrom = '3.0.0'))).toContain("starts after the pack's patch");
    expect(broken((p) => void (p.rules[2].stage = 11))).toContain('stage must be null or 1 to 10');
    expect(broken((p) => void (p.rules[2].params = { maxPct: Number.NaN }))).toContain('params must be');
    expect(broken((p) => void (p.schema = 2))).toContain('schema must be 1');
    expect(() => loadPack({})).toThrow('Mechanics pack is not valid');
  });
});

describe('rule lookup and confidence', () => {
  const pack = loadPack(mini());
  it('finds the rule for the pack patch or for an older patch', () => {
    expect(rule(pack, 'armour.hit_dr').params.k).toBe(10);
    expect(rule(pack, 'armour.hit_dr', '1.5.0').params.k).toBe(12);
    expect(findRule(pack, 'armour.hit_dr', '0.9.0')).toBeUndefined();
    expect(() => rule(pack, 'suppression')).toThrow('has no rule suppression');
    expect(comparePatch('0.10.0', '0.9.9')).toBeGreaterThan(0);
  });
  it('gives a result the lowest confidence of the rules it used', () => {
    expect(rollup(['confirmed', 'community-tested'])).toBe('community-tested');
    expect(rollup(['confirmed'])).toBe('confirmed');
    expect(rollup([])).toBe('unverified');
    expect(confidenceOf(pack, ['block.cap', 'armour.hit_dr'])).toBe('community-tested');
    expect(confidenceOf(pack, ['block.cap', 'res.floor'])).toBe('unverified');
  });
  it('keeps patch names and game numbers out of the code', () => {
    expect(packSrc).not.toMatch(/['"`]\d+\.\d+(\.\d+)?['"`]/);
    expect(packSrc).not.toMatch(/poe2-\d/);
  });
});
