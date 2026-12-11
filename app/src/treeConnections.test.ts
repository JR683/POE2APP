// TREE10A: the passive tree reads GGG's 1.0 export. The global edges list is gone: straight links are in node.out, curved ones in node.connections.
import { describe, expect, it } from 'vitest';
import script from '../scripts/fetch-game-data.mjs?raw';
import { prepTree } from './tree/treeLib';
import { edgeList, treeEdgesGuardReason, trimTree } from './treeDataLib';

const pt = (x: number, extra: object = {}) => ({ x, y: 0, name: 'N' + x, ...extra });
const EXPORT = {
  classes: [],
  nodes: {
    root: { out: ['1'] },
    1: pt(1, { classStartIndex: [6], out: ['2', '3'] }),
    2: pt(2, { isAscendancyStart: true, ascendancyId: 'Warrior1', out: ['9'] }),
    3: pt(3, { isNotable: true, out: ['4', '5'], connections: [{ to: '4', orbit: 2, orbitX: 10.5, orbitY: -20.5 }, { to: '5', orbit: 0 }] }),
    4: pt(4),
    5: pt(5, { connections: [{ to: '6', orbit: 1, orbitX: 1, orbitY: 2 }] }),
    6: pt(6),
    9: pt(9, { ascendancyId: 'Warrior1' }),
  },
};
const WANT = [[1, 3], [2, 9], [3, 4, 11, -20], [3, 5], [5, 6, 1, 2]];
const stamp = { patch: '1.0.0', commit: 'abc' };

describe('edges from the 1.0 export', () => {
  it('takes straight links from out and arcs from connections', () => {
    expect(trimTree(EXPORT, {}, stamp).edges).toEqual(WANT);
  });
  it('drops root, the class start to ascendancy start link and links to missing nodes', () => {
    const t = trimTree({ ...EXPORT, nodes: { ...EXPORT.nodes, 4: undefined, 6: undefined } }, {}, stamp);
    expect(t.edges).toEqual([[1, 3], [2, 9], [3, 5]]);
    expect(edgeList(EXPORT).some((e) => JSON.stringify(e).includes('"from":"root"'))).toBe(true);
  });
  it('still reads the older global edges list, and falls back when that list is empty', () => {
    const old = { classes: [], nodes: { 3: pt(3), 4: pt(4) }, edges: [{ from: 3, to: 4, orbitX: 5, orbitY: 6 }] };
    expect(trimTree(old, {}, stamp).edges).toEqual([[3, 4, 5, 6]]);
    expect(trimTree({ ...EXPORT, edges: [] }, {}, stamp).edges).toEqual(WANT);
  });
  it('gives the viewer lines and arcs for the main tree', () => {
    const t = trimTree(EXPORT, {}, stamp);
    const p = prepTree(t, { version: '1_0', classId: 6, ascendancy: '', nodes: [3], str: [], dex: [], int: [], sockets: [] });
    expect(p.edges.map((e) => [e.a, e.b])).toEqual([[1, 3], [3, 4], [3, 5], [5, 6]]);
    expect(p.edges.find((e) => e.b === 4)).toMatchObject({ ox: 11, oy: -20 });
  });
});

describe('the fetch guard for connections', () => {
  it('refuses a tree with no connections or far fewer than the saved one', () => {
    expect(treeEdgesGuardReason(null, 0)).toContain('no connections');
    expect(treeEdgesGuardReason(6000, 0)).toContain('no connections');
    expect(treeEdgesGuardReason(6000, 4000)).toBe('33% fewer connections');
  });
  it('accepts a normal tree, and one that replaces a saved tree with no connections', () => {
    expect(treeEdgesGuardReason(null, 500)).toBeNull();
    expect(treeEdgesGuardReason(6000, 5900)).toBeNull();
    expect(treeEdgesGuardReason(0, 6570)).toBeNull();
  });
  it('is used by the fetch script', () => {
    expect(script).toContain('treeEdgesGuardReason(');
    expect(script).toContain('tree.edges.length');
  });
});
