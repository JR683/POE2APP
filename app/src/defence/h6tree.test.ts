// H6: passive tree and ascendancy defence lines on the Defence tab (treeModLines in mods.ts, read by buildDefenceView).
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import rolow from './__fixtures__/rolow-titan-80.json';
import type { TreeData, TreeNode } from '../treeDataLib';
import { classifyMods, treeModLines } from './mods';
import type { ModLine } from './mods';
import { loadPack } from './pack';
import { buildDefenceView, defaultInput } from './view';
import type { CharacterLike } from './view';

const one = loadPack(JSON.parse(raw10));
const L = (slot: string, item: string, line: string): ModLine => ({ slot, item, line });
const N = (id: number, k: string, name: string, stats: string[], asc = ''): TreeNode => [id, 0, 0, k, name, stats, asc, -1] as TreeNode;
// rolow's four tree lines (see modsView.test.ts) on nodes 1-4, lines the readers do not take, ascendancy lines and a node not allocated.
const TREE = {
  schema: 1, source: 's', patch: '1.0.0', commit: null, classes: [], starts: {}, attr: {}, rects: [], attrIcons: {}, frames: {}, frameSheetH: 0, edges: [],
  nodes: [
    N(1, 'n', 'Cold One', ['+30% of Armour also applies to Cold Damage']), N(2, 's', 'Cold Two', ['+10% of Armour also applies to Cold Damage']),
    N(3, 's', 'Cold Three', ['+10% of Armour also applies to Cold Damage']), N(4, 's', 'Cold Four', ['+10% of Armour also applies to Cold Damage', '+20 to maximum Life']),
    N(5, 'n', 'Shifted', ['+5% of Armour also applies to Elemental Damage while Shapeshifted', 'Gain Guard for 4 seconds equal to 25% of Damage Blocked']),
    N(6, 'A', 'Asc Recoup', ['4% of Damage taken Recouped as Life', '3% of Damage taken Recouped as Mana'], 'Titan1'),
    N(7, 'A', 'Lich', ['You have no Spirit' + String.fromCharCode(10) + 'Base Maximum Nightguard is 100'], 'Lich1'),
    N(8, 'n', 'Not allocated', ['+50% of Armour also applies to Fire Damage']),
  ],
} as unknown as TreeData;
const ROLOW = [
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '+25% of Armour also applies to Elemental Damage'),
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '20% of Fire damage taken as Cold damage'),
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '20% of Lightning damage taken as Cold damage'),
  L('Body Armour', 'Morior Invictus', '+10% of Armour also applies to Chaos Damage'),
];
const ch = (nodes?: number[]): CharacterLike => ({ ...(rolow as unknown as CharacterLike), defenceMods: ROLOW, ...(nodes ? { tree: { nodes } } : {}) });
const view = (c: CharacterLike, tree: TreeData | null) => {
  const r = buildDefenceView(c, one, defaultInput(c, one), tree);
  if (!r.ok) throw new Error(r.reason);
  return r.view;
};

describe('H6 passive tree defence lines', () => {
  it('reads the allocated nodes, ascendancy too, and keeps the other defence lines apart', () => {
    const t = treeModLines(TREE, [1, 2, 3, 4, 5, 6, 7]);
    expect(t.lines.map((m) => m.item)).toEqual(['Cold One', 'Cold Two', 'Cold Three', 'Cold Four', 'Asc Recoup']);
    expect(t.lines[0]).toEqual({ slot: 'Passive tree', item: 'Cold One', line: '+30% of Armour also applies to Cold Damage' });
    expect(t.notCounted.map((m) => m.line)).toEqual(['+5% of Armour also applies to Elemental Damage while Shapeshifted', 'Gain Guard for 4 seconds equal to 25% of Damage Blocked', '3% of Damage taken Recouped as Mana', 'Base Maximum Nightguard is 100']);
    expect([treeModLines(null, [1]).lines, treeModLines(TREE, undefined).lines]).toEqual([[], []]);
    const s = classifyMods(t.lines, one);
    expect(s.armourAppliesTo).toEqual({ cold: 60 });
    expect(s.recoup.physical).toBe(4);
  });
  it('rolow with its tree matches Path of Building on all five max hits', () => {
    const v = view(ch([1, 2, 3, 4]), TREE);
    for (const m of v.maxHits) expect(Math.abs(m.diffPct ?? 99)).toBeLessThan(0.1);
    expect(v.mods.armour).toContain('Cold One (Passive tree): +30% of Armour also applies to Cold Damage');
    expect(v.mods.note).toBe('Armour and damage taken as mods read from 2 equipped items. 4 lines read from the allocated passive tree and ascendancy.');
  });
  it('says what it did not count, and when the tree is missing', () => {
    expect(view(ch([5, 6, 7]), TREE).mods.note).toBe('Armour and damage taken as mods read from 2 equipped items. 1 line read from the allocated passive tree and ascendancy. Not counted: +5% of Armour also applies to Elemental Damage while Shapeshifted (Shifted); Gain Guard for 4 seconds equal to 25% of Damage Blocked (Shifted); 3% of Damage taken Recouped as Mana (Asc Recoup); Base Maximum Nightguard is 100 (Lich).');
    expect(view(ch(), TREE).mods.note).toContain('saved without its passive tree');
    expect(view(ch([1]), null).mods.note).toContain('The passive tree is not read yet.');
    expect(view(ch([9]), TREE).mods.note).toContain('None on the allocated passive tree and ascendancy.');
  });
  it('Not worked out yet names Guard and Nightguard and no longer the passive tree', () => {
    const v = view(ch([1]), TREE);
    expect(v.notCalculated[0]).toContain('Guard and Nightguard');
    expect(v.notCalculated.join(' ')).not.toContain('passive tree');
  });
});
