import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CharacterTree, TreeData } from '../treeDataLib';
import TreeMap from './TreeMap';
import { NO_IMAGES, canvasPixels, drawTree, loadTreeImages } from './treeDraw';
import type { TreeImages } from './treeDraw';
import { prepTree } from './treeLib';

const N = (id: number, x: number, y: number, k: string, name: string, asc: string, ic: number) => [id, x, y, k, name, [], asc, ic];
const FR = ['PSSkillFrameActive', 'PSSkillFrame', 'NotableFrameAllocated', 'KeystoneFrameUnallocated', 'AscendancyStartNode', 'AscendancyFrameNormalAllocated', 'AscendancyFrameNotableUnallocated'];
const TREE = {
  schema: 1, source: 'x', patch: '0.5.5', commit: 'abc', classes: [], starts: { '0': 1 }, attr: {},
  nodes: [N(1, 0, -1000, 'c', 'Warrior', '', -1), N(2, 0, -1500, 's', 'Life', '', 0), N(3, 300, -1500, 's', 'Armour', '', 0), N(4, 600, -1500, 'n', 'Heavy Hit', '', 1), N(5, 900, -1500, 'k', 'Mind over', '', 1),
    N(6, 1200, -1500, 'a', 'Attribute', '', 0), N(7, 20000, 20000, 'A', 'Titan start', 'W1', -1), N(8, 20300, 20000, 's', 'Asc small', 'W1', 0), N(9, 20300, 20300, 'n', 'Asc notable', 'W1', 1)],
  edges: [[1, 2], [2, 3, 150, -1500], [3, 4], [7, 8]],
  rects: [[0, 0, 40, 40], [40, 0, 60, 60]], attrIcons: { Strength: 0 }, frames: Object.fromEntries(FR.map((f, i) => [f, [i * 10, 0, 50, 50]])), frameSheetH: 542,
} as unknown as TreeData;
const CH: CharacterTree = { version: '0_5', classId: 0, ascendancy: 'W1', nodes: [2, 3, 4, 7, 8], str: [6], dex: [], int: [], sockets: [] };
const P = prepTree(TREE, CH);
const img = (w = 10, h = 10) => ({ naturalWidth: w, naturalHeight: h }) as unknown as HTMLImageElement;

function mock() {
  const calls: unknown[][] = [];
  const g = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop: () => undefined }) : (...a: unknown[]) => { calls.push([k, ...a]); }),
    set: (t, k: string, v) => { t[k] = v; calls.push(['set ' + k, v]); return true; },
  });
  return { g: g as unknown as CanvasRenderingContext2D, calls };
}

describe('treeDraw', () => {
  const imgs: TreeImages = { icons: img(), off: img(), frames: img(), circle: img(), centre: img(1894, 1080) };
  const size = { w: 800, h: 600, dpr: 2 }, view = { s: 0.3, x: 100, y: 500 };
  it('draws bg-05 clipped to the centre circle as a centred cover, then the ring, then the sprites', () => {
    const { g, calls } = mock();
    const st = drawTree(g, TREE, P, view, size, imgs, { hits: new Set([3]), selected: 4 });
    const draws = calls.filter((c) => c[0] === 'drawImage'), k = 2660 / 1080;
    expect(draws[0].slice(0, 2)).toEqual(['drawImage', imgs.centre]);
    expect(draws[0][2]).toBeCloseTo(-(1894 * k) / 2);
    expect(draws[0].slice(3)).toEqual([-1330, 1894 * k, 2660]);
    expect(draws[1]).toEqual(['drawImage', imgs.circle, -1775, -1775, 3550, 3550]);
    expect(calls.findIndex((c) => c[0] === 'clip')).toBeLessThan(calls.findIndex((c) => c[0] === 'drawImage'));
    expect(calls).toContainEqual(['arc', 0, 0, 1330, 0, Math.PI * 2]);
    expect(calls).toContainEqual(['set fillStyle', 'rgba(5,7,16,0.35)']);
    expect(calls[0]).toEqual(['setTransform', 2, 0, 0, 2, 0, 0]);
    expect(draws.filter((c) => c[1] === imgs.icons)).toHaveLength(4);
    expect(draws.filter((c) => c[1] === imgs.off)).toHaveLength(3);
    expect(draws).toContainEqual(['drawImage', imgs.icons, 0, 0, 40, 40, -26, -1526, 52, 52]);
    expect(draws.some((c) => c[1] === imgs.icons && Math.abs((c[8] as number) - 40 * 1.35 * 1.3) < 1e-9)).toBe(true);
    expect(calls).toContainEqual(['set strokeStyle', '#4fd1e8']);
    expect(st).toEqual({ sprites: 8, dots: 0 });
  });
  it('falls back to dots without pictures, skips what is off screen, and caps phones at 2', () => {
    const a = mock();
    const st = drawTree(a.g, TREE, P, view, size, NO_IMAGES, { hits: new Set(), selected: null });
    expect(a.calls.some((c) => c[0] === 'drawImage')).toBe(false);
    expect(st.sprites).toBe(0);
    expect(st.dots).toBeGreaterThan(0);
    const b = mock();
    expect(drawTree(b.g, TREE, P, { s: 0.3, x: -90000, y: -90000 }, { w: 390, h: 470, dpr: 3 }, imgs, { hits: new Set(), selected: null })).toEqual({ sprites: 0, dots: 0 });
    expect(b.calls[0]).toEqual(['setTransform', 2, 0, 0, 2, 0, 0]);
    expect(canvasPixels(390, 470, 3)).toEqual({ width: 780, height: 940, ratio: 2 });
  });
  it('loads the pictures from our own site and keeps going when one fails', async () => {
    const urls: string[] = [];
    const make = () => {
      const o = { onload: null as null | (() => void), onerror: null as null | (() => void), set src(u: string) { urls.push(u); queueMicrotask(() => (u.includes('circle') ? o.onerror?.() : o.onload?.())); } };
      return o as unknown as HTMLImageElement;
    };
    const r = await loadTreeImages('v1', make);
    expect(r.circle).toBeNull();
    expect([r.icons, r.off, r.frames, r.centre].every((x) => x !== null)).toBe(true);
    expect(urls).toEqual(['game/tree/icons.webp?v=v1', 'game/tree/icons-off.webp?v=v1', 'game/tree/frames.webp?v=v1', 'game/tree/circle.webp?v=v1', './art/bg-05.webp']);
  });
  it('renders the map canvas with its help text and overlay', () => {
    const html = renderToStaticMarkup(createElement(TreeMap, { tree: TREE, p: P, imgs: NO_IMAGES, view: null, onView: () => undefined, hits: new Set<number>(), selected: null, onPick: () => undefined, onHover: () => undefined, onSize: () => undefined }, createElement('b', null, 'overlay')));
    expect(html).toContain('<canvas role="img" aria-label="Passive tree map. Drag to move, scroll or pinch to zoom, click or tap a node to read it." tabindex="0">');
    expect(html).toContain('class="tree-map"');
    expect(html).toContain('<b>overlay</b>');
  });
});
