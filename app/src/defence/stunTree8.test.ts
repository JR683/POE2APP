// D8: passive tree and socketed jewel bonuses to Stun Threshold and Ailment Threshold, from the real bundled 1.0 tree.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import treeRaw from '../../../data/game/tree.json?raw';
import rolow from './__fixtures__/rolow-titan-80.json';
import { loadPack } from './pack';
import type { PackSet } from './packLoader';
import type { CharacterLike } from './view';
import { gearThresholdMods, thresholdLine, thresholds } from './stunDefence';
import { characterThresholds, treeThresholdMods } from './treeThreshold';
import type { ThresholdCharacter } from './treeThreshold';
import { DefenceBody } from '../DefenceView';
import { DEFAULT_DEFENCE } from '../defenceUi';
import { KNOWN_ISSUES } from '../knownIssues';
import { TREE_NOTE } from '../StunAilmentCard';
import type { GearItem } from '../gear';
import type { TreeData } from '../treeDataLib';

const pack = loadPack(JSON.parse(raw10));
const set: PackSet = { packs: [{ id: pack.id, file: pack.id + '.json', label: '1.0 (current)', isDefault: true, patch: pack.patch, pack }], errors: [] };
const TREE = JSON.parse(treeRaw) as TreeData;
const item = (slot: string, lines: string[]): GearItem => ({ slot, name: slot, base: slot, rarity: 'RARE', quality: 0, itemLevel: 80, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: lines.map((text) => ({ text, kind: 'explicit' })) }) as unknown as GearItem;
const byName = (name: string) => TREE.nodes.filter((n) => n[4] === name);
const pct = (s: string): number => Number(/([0-9.]+)%/.exec(s)![1]);
const stun = byName('Stun Threshold')[0];
const elem = byName('Elemental Threshold')[0];
const esNode = byName('Stun and Ailment Threshold from Energy Shield')[0];
const ids = [stun[0], elem[0], esNode[0]];

describe('D8 passive tree threshold lines', () => {
  it('finds the real 1.0 nodes and reads their lines', () => {
    expect(stun[5][0]).toMatch(/^[0-9]+% increased Stun Threshold$/);
    expect(elem[5][0]).toMatch(/^[0-9]+% increased Elemental Ailment Threshold$/);
    expect(esNode[5][0]).toMatch(/^Add [0-9]+% of maximum Energy Shield to your Stun Threshold$/);
    expect(esNode[5][1]).toMatch(/^Add [0-9]+% of maximum Energy Shield to your Ailment Threshold$/);
    const m = treeThresholdMods(TREE, ids);
    expect([m.stunInc, m.ailInc, m.stunEs, m.ailEs]).toEqual([pct(stun[5][0]), pct(elem[5][0]), pct(esNode[5][0]), pct(esNode[5][1])]);
    expect(m.stunFlat + m.ailFlat).toBe(0);
    expect([...m.lines].sort()).toEqual([stun[4] + ': ' + stun[5][0], elem[4] + ': ' + elem[5][0], esNode[4] + ': ' + esNode[5][0], esNode[4] + ': ' + esNode[5][1]].sort());
  });
  it('counts only unconditional lines and only the allocated nodes', () => {
    expect(thresholdLine('Add 8% of maximum Energy Shield to your Stun Threshold')).toEqual({ stunEs: 8 });
    expect(thresholdLine('Add 6% of maximum Energy Shield to your Ailment Threshold')).toEqual({ ailEs: 6 });
    for (const s of ['12% increased Stun Threshold while Channelling', '+8 to Stun Threshold per Strength', '10% increased Stun Threshold if you have not been Stunned Recently', '30% increased Freeze Threshold', 'Gain Stun Threshold equal to the lowest of Evasion and Armour on your Helmet']) expect(thresholdLine(s)).toBeNull();
    const cond = TREE.nodes.filter((n) => n[5].some((l) => /Threshold/.test(l)) && !n[5].some((l) => thresholdLine(l)));
    expect(cond.length).toBeGreaterThan(10);
    const none = treeThresholdMods(TREE, cond.map((n) => n[0]));
    expect(none.lines).toEqual([]);
    expect(treeThresholdMods(null, ids).lines).toEqual([]);
  });
  it('combines worn gear, a socketed jewel and the passive tree into both thresholds', () => {
    const base = thresholds(1000, gearThresholdMods([]), pack)!;
    const gear = [item('Belt', ['+50 to Stun Threshold']), item('Jewel socket', ['10% increased Stun Threshold', '10% increased Elemental Ailment Threshold']), item('Flask 1', ['+999 to Stun Threshold'])];
    const r = characterThresholds({ defence: { Life: 1000, EnergyShield: 500 }, gear, tree: { nodes: ids } }, TREE, pack);
    expect(r.t!.stun).toBeCloseTo((base.stunBase + 50 + (500 * pct(esNode[5][0])) / 100) * (1 + (10 + pct(stun[5][0])) / 100), 6);
    expect(r.t!.ailment).toBeCloseTo((base.ailmentBase + (500 * pct(esNode[5][1])) / 100) * (1 + (10 + pct(elem[5][0])) / 100), 6);
    expect(r.gear.lines).toHaveLength(3);
    expect(r.tree.lines).toHaveLength(4);
    const without = characterThresholds({ defence: { Life: 1000, EnergyShield: 500 }, gear }, TREE, pack);
    expect(without.t!.stun).toBeLessThan(r.t!.stun);
  });
});

describe('D8 rendered on the Defence tab', () => {
  const gear = [item('Belt', ['+100 to Stun Threshold']), item('Jewel socket', ['10% increased Stun Threshold'])];
  const char = { ...rolow, gear, tree: { version: null, classId: 0, ascendancy: '', nodes: ids } } as unknown as CharacterLike;
  const html = (tree: TreeData | null): string => renderToStaticMarkup(createElement(DefenceBody, { character: char, set, settings: DEFAULT_DEFENCE, onChange: () => undefined, tree }));
  it('shows the tree lines, the new note and the full thresholds in the card and the ranking', () => {
    const h = html(TREE);
    const full = Math.round(characterThresholds(char as unknown as ThresholdCharacter, TREE, pack).t!.stun).toLocaleString('en-US');
    expect(h).toContain('Passive tree lines used: ');
    expect(h).toContain(stun[4] + ': ' + stun[5][0]);
    expect(h).toContain(', passive tree ');
    expect(h).not.toContain('coming in D8');
    expect(TREE_NOTE).not.toContain('not read yet');
    expect(h.split('<td class="r def-big">' + full + '</td>').length - 1).toBe(1);
    expect(h.split(full).length - 1).toBeGreaterThanOrEqual(2);
  });
  it('shows no tree lines until the tree data has loaded', () => {
    const h = html(null);
    expect(h).not.toContain('Passive tree lines used');
    expect(h).toContain('Loading the passive tree data');
  });
  it('no longer lists the stun-tree known issue', () => {
    expect(KNOWN_ISSUES.some((k) => k.id === 'stun-tree')).toBe(false);
  });
});
