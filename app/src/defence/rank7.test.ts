// D7: the defence ranking, from the real defence view of the rolow Titan fixture and from a forced weak Chaos hit.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { KNOWN_ISSUES } from '../knownIssues';
import { DefenceBody } from '../DefenceView';
import { DEFAULT_DEFENCE } from '../defenceUi';
import rolow from './__fixtures__/rolow-titan-80.json';
import { loadPack } from './pack';
import type { PackSet } from './packLoader';
import { SIMILAR_PCT, buildDefenceRank } from './rank';
import { buildDefenceView, defaultInput } from './view';
import type { CharacterLike } from './view';

const pack = loadPack(JSON.parse(raw10));
const ch = rolow as unknown as CharacterLike;
const r = buildDefenceView(ch, pack, defaultInput(ch, pack));
if (!r.ok) throw new Error(r.reason);
const v = r.view;
const set: PackSet = { packs: [{ id: pack.id, file: pack.id + '.json', label: '1.0 (current)', isDefault: true, patch: pack.patch, pack }], errors: [] };

describe('D7 defence ranking', () => {
  it('ranks the five hit types weakest first, from the real max hits', () => {
    const k = buildDefenceRank(v);
    expect(k.types).toHaveLength(5);
    expect(k.types[0].type).toBe(v.weakest);
    expect(k.types[0].weakest).toBe(true);
    expect(k.types.map((x) => x.hit)).toEqual([...k.types.map((x) => x.hit)].sort((a, b) => a - b));
    expect(k.types[4].pctOfBest).toBeCloseTo(100);
  });
  it('ranks the layers from most to least and the pool shares add up', () => {
    const k = buildDefenceRank(v);
    expect(k.layers.map((x) => x.pct)).toEqual([...k.layers.map((x) => x.pct)].sort((a, b) => b - a));
    expect(k.layers.map((x) => x.id)).toEqual(expect.arrayContaining(['armour', 'evade', 'deflect', 'block']));
    expect(k.pools.reduce((s, p) => s + p.pct, 0)).toBeCloseTo(100);
    expect(buildDefenceRank(v, { stun: 1234, ailment: 4321 }).extras.map((x) => x.value)).toEqual(expect.arrayContaining(['1,234', '4,321']));
  });
  it('names the weakest hit and why, or says no type stands out', () => {
    const weak = buildDefenceRank({ ...v, maxHits: v.maxHits.map((m) => ({ ...m, hit: m.type === 'chaos' ? 500 : 1000 })) });
    expect(weak.fixFirst).toContain('Chaos is your weakest hit: 500, 50% of your best (');
    expect(weak.fixFirst).toContain('Resistance ');
    const even = buildDefenceRank({ ...v, maxHits: v.maxHits.map((m) => ({ ...m, hit: 1000 })) });
    expect(even.fixFirst).toBe('Your five max hits are within ' + (100 - SIMILAR_PCT) + '% of each other, so no single type stands out.');
  });
  it('shows the ranking card on the Defence tab and drops the fixed known issue', () => {
    const h = renderToStaticMarkup(createElement(DefenceBody, { character: ch, set, settings: DEFAULT_DEFENCE, onChange: () => undefined }));
    for (const s of ['Defence ranking', 'Fix first:', 'Hits you survive, weakest first', 'Also counted']) expect(h).toContain(s);
    expect(h.indexOf('Defence ranking')).toBeLessThan(h.indexOf('Armour'));
    expect(KNOWN_ISSUES.some((k) => k.id === 'def-rank')).toBe(false);
    expect(KNOWN_ISSUES.some((k) => k.id === 'stun-tree')).toBe(false);
  });
});
