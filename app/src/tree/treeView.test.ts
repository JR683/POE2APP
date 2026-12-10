import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import shell from '../AppShell.tsx?raw';
import css from '../styles.css?raw';
import { NAV } from '../navItems';
import type { Character } from '../pobImport';
import type { CharacterTree, TreeData } from '../treeDataLib';
import { NO_IMAGES } from './treeDraw';
import { TreeBody, fetchTree } from './TreeView';
import type { TreeLoad } from './TreeView';
import viewSrc from './TreeView.tsx?raw';

const N = (id: number, x: number, y: number, k: string, name: string, asc: string) => [id, x, y, k, name, [], asc, -1];
const TREE = {
  schema: 1, source: 'x', patch: '0.5.5', commit: 'abc', classes: [{ name: 'Warrior', asc: [{ id: 'W1', name: 'Titan' }] }], starts: { '0': 1 }, attr: {},
  nodes: [N(1, 0, -1000, 'c', 'Warrior', ''), N(2, 0, -1500, 's', 'Life', ''), N(3, 300, -1500, 'j', 'Jewel', ''), N(7, 20000, 20000, 'A', 'Titan start', 'W1'), N(8, 20300, 20000, 's', 'Asc small', 'W1')],
  edges: [[1, 2], [7, 8]], rects: [], attrIcons: {}, frames: {}, frameSheetH: 542,
} as unknown as TreeData;
const tree = (over: Partial<CharacterTree> = {}): CharacterTree => ({ version: '0_5', classId: 0, ascendancy: 'W1', nodes: [2, 3, 7, 8], str: [], dex: [], int: [], sockets: [[3, 1]], ...over });
const ch = (t?: CharacterTree) => ({ className: 'Warrior', ascendancy: 'Titan', level: 80, tree: t }) as unknown as Character;
const page = (c: Character | null, t: TreeLoad = TREE) => renderToStaticMarkup(createElement(TreeBody, { character: c, tree: t, imgs: NO_IMAGES }));

describe('P08d2 Passive tree page', () => {
  it('explains what is missing before the map can show', () => {
    expect(page(null)).toContain('Import your character on the Character page to see its passive tree.');
    expect(page(ch())).toContain('Import your character again to see its passive tree.');
    expect(page(ch(tree()), 'loading')).toContain('Loading the passive tree');
    expect(page(ch(tree()), 'missing')).toContain('The passive tree data is not here yet.');
  });
  it('shows layout B: heading, tools, chips, legend and the map', () => {
    const h = page(ch(tree()));
    for (const s of ['Passive tree', 'Titan (Warrior), level 80 · 4 points: 2 on the tree, 2 ascendancy · Tree data: patch 0.5.5', 'aria-label="Search the passive tree"', 'My tree', 'Whole tree', 'Zoom to my path', 'aria-label="Zoom in"', 'From Path of Building', 'Titan: 2 points', 'Titan, in the centre', '<canvas']) expect(h).toContain(s);
    expect(h).not.toContain('tree-warn');
  });
  it('warns about another tree version and lists nodes not on this tree', () => {
    const h = page(ch(tree({ version: '1_0', nodes: [2, 7, 999] })));
    expect(h).toContain('This build was made for tree 1.0; the tree data is 0.5. Some nodes may have moved.');
    expect(h).toContain('Not on this tree: 1 allocated node (ids 999).');
  });
  it('loads tree.json from our own site and copes with a failure', async () => {
    const seen: string[] = [];
    const ok = (async (u: string) => { seen.push(u); return { ok: true, text: async () => JSON.stringify(TREE) }; }) as unknown as typeof fetch;
    expect((await fetchTree(ok))?.patch).toBe('0.5.5');
    expect(seen).toEqual(['game/tree.json']);
    expect(await fetchTree((async () => { throw new Error('offline'); }) as unknown as typeof fetch)).toBeNull();
  });
  it('opens from the sidebar, loads lazily, and keeps the notice and the credits', () => {
    expect(NAV.find((n) => n.id === 'tree')?.ready).toBe(true);
    for (const s of ["lazy(() => import('./tree/TreeView'))", '<TreeView character={character} />', '{GGG_NOTICE}', '{ART_CREDIT}', "active === 'tree' ? <span>{TREE_ART_CREDIT}</span>"]) expect(shell).toContain(s);
    expect(css).toContain('touch-action: none');
    expect(viewSrc).not.toMatch(/>\s*\/\//);
  });
});
