import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from '../styles.css?raw';
import type { Character } from '../pobImport';
import type { CharacterTree, TreeData } from '../treeDataLib';
import { NO_IMAGES, drawTree } from './treeDraw';
import { TreeBody } from './TreeView';
import { attributeLine, keyView, resultRows, treeInWords } from './treeWords';
import { fitMine, prepTree } from './treeLib';

const N = (id: number, x: number, y: number, k: string, name: string, asc: string) => [id, x, y, k, name, [], asc, -1];
const TREE = {
  schema: 1, source: 'x', patch: '0.5.5', commit: 'abc', classes: [{ name: 'Warrior', asc: [{ id: 'W1', name: 'Titan' }] }], starts: { '0': 1 }, attr: {}, frames: {}, rects: [], attrIcons: {}, frameSheetH: 542,
  nodes: [N(1, 0, -1000, 'c', 'Warrior', ''), N(2, 0, -1500, 's', 'Life', ''), N(3, 300, -1500, 'j', 'Jewel', ''), N(4, 600, -1500, 'n', 'Heavy Hit', ''), N(5, 900, -1500, 'k', 'Mind over', ''), N(6, 1200, -1500, 'a', 'Attribute', ''),
    N(7, 20000, 20000, 'A', 'Titan start', 'W1'), N(8, 20300, 20000, 'n', 'Ancestral', 'W1'), N(9, 20300, 20300, 'n', 'Brutal', 'W1')],
  edges: [[1, 2], [2, 3], [3, 4], [7, 8]],
} as unknown as TreeData;
const CH: CharacterTree = { version: '0_5', classId: 0, ascendancy: 'W1', nodes: [2, 3, 4, 5, 6, 8], str: [6], dex: [], int: [], sockets: [[3, 1]] };
const P = prepTree(TREE, CH);
const ch = { className: 'Warrior', ascendancy: 'Titan', level: 80, tree: CH } as unknown as Character;
const page = (q = '') => renderToStaticMarkup(createElement(TreeBody, { character: ch, tree: TREE, imgs: NO_IMAGES, initialQuery: q }));

describe('treeWords', () => {
  it('lists the first matches with a word for their kind', () => {
    expect(resultRows(P, [4, 9, 2])).toEqual([
      { id: 4, name: 'Heavy Hit', kind: 'Notable', on: true }, { id: 9, name: 'Brutal', kind: 'Notable, ascendancy', on: false }, { id: 2, name: 'Life', kind: 'Small passive', on: true }]);
    expect(resultRows(P, [2, 3, 4], 2).map((r) => r.id)).toEqual([2, 3]);
    expect(resultRows(P, [999])).toEqual([]);
  });
  it('groups your tree in words, sorted by name', () => {
    const g = Object.fromEntries(treeInWords(P).map((x) => [x.key, x.ids]));
    expect(g).toEqual({ asc: [8], keystones: [5], notables: [4], sockets: [3] });
    expect(attributeLine(P)).toBe('Attributes: 1 Strength. ');
    expect(attributeLine({ ...P, attr: new Map() })).toBe('');
  });
  it('maps keys to moves and zooms, and ignores other keys', () => {
    const v = { s: 0.2, x: 100, y: 100 };
    expect(keyView(P, v, 'ArrowLeft', 800, 600)).toEqual({ s: 0.2, x: 180, y: 100 });
    expect(keyView(P, v, 'ArrowDown', 800, 600)).toEqual({ s: 0.2, x: 100, y: 20 });
    expect(keyView(P, v, '+', 800, 600)?.s).toBeCloseTo(0.28);
    expect(keyView(P, v, '-', 800, 600)?.s).toBeLessThan(0.2);
    expect(keyView(P, v, '0', 800, 600)).toEqual(fitMine(P, 800, 600));
    expect(keyView(P, v, 'a', 800, 600)).toBeNull();
  });
});

describe('P08e page', () => {
  it('shows the Mine only toggle, the words drawer and the keyboard hint', () => {
    const h = page();
    for (const s of ['Mine only', '<details class="tree-words"', 'Your tree in words', 'Keystones', 'Mind over', 'Jewel sockets', 'Ancestral', 'Attributes: 1 Strength.', 'Small passives are on the map only', 'tabindex="0"', 'arrow keys move']) expect(h).toContain(s);
    expect(h).not.toContain('tree-results');
  });
  it('lists search results under the search box, with a count of the rest', () => {
    const h = page('a');
    expect(h).not.toContain('tree-results');
    const r = page('hit');
    expect(r).toContain('<ul class="tree-results" aria-label="Search results">');
    expect(r).toContain('Heavy Hit');
    expect(r).toContain('Notable');
    expect(page('zzz')).not.toContain('tree-results');
  });
  it('has focus styles, and draws less while a finger moves', () => {
    expect(css).toContain('.tree-map canvas:focus-visible');
    const run = (fast: boolean) => {
      const calls: string[] = [];
      const g = new Proxy({} as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop: () => undefined }) : () => { calls.push(k); }), set: (t, k: string, v) => { t[k] = v; return true; } });
      drawTree(g as unknown as CanvasRenderingContext2D, TREE, P, { s: 0.3, x: 100, y: 500 }, { w: 800, h: 600, dpr: 1 }, NO_IMAGES, { hits: new Set(), selected: null, fast });
      return calls;
    };
    expect(run(false).filter((c) => c === 'stroke')).toHaveLength(3);
    expect(run(true).filter((c) => c === 'stroke')).toHaveLength(2);
    expect(run(false)).toContain('strokeText');
    expect(run(true)).not.toContain('strokeText');
  });
});
