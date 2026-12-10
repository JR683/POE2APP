import { describe, expect, it } from 'vitest';
import libSrc from './treeLib.ts?raw';
import type { CharacterTree, TreeData } from '../treeDataLib';
import { CENTRE_ART_URL, DETAIL_ZOOM, MAX_ZOOM, MIN_ZOOM, centrePlan, drawMode, edgeArc, fitMine, fitView, frameName, iconRect, iconSheet, labelPlan, nameOf, nodeSprite, pickNode, pixelRatio, prepTree, searchTree, statsOf, treeFileUrl, treeVersionKey, versionNote, zoomAbout, zoomToNode, zoomToPath } from './treeLib';

const N = (id: number, x: number, y: number, k: string, name: string, stats: string[], asc: string, ic: number) => [id, x, y, k, name, stats, asc, ic];
const FR = ['PSSkillFrameActive', 'PSSkillFrame', 'NotableFrameAllocated', 'KeystoneFrameUnallocated', 'AscendancyStartNode', 'AscendancyFrameNormalAllocated', 'AscendancyFrameNotableUnallocated'];
const TREE = {
  schema: 1, source: 'x', patch: '0.5.5', commit: 'abc', classes: [], starts: { '0': 1 }, attr: {},
  nodes: [N(1, 0, -1000, 'c', 'Warrior', [], '', -1), N(2, 0, -1500, 's', 'Life', ['+10 to maximum Life'], '', 0), N(3, 300, -1500, 's', 'Armour', ['10% increased Armour'], '', 0), N(4, 600, -1500, 'n', 'Heavy Hit', [], '', 1),
    N(5, 900, -1500, 'k', 'Mind over', [], '', 1), N(6, 1200, -1500, 'a', 'Attribute', [], '', 0), N(7, 20000, 20000, 'A', 'Titan start', [], 'W1', -1), N(8, 20300, 20000, 's', 'Asc small', [], 'W1', 0),
    N(9, 20300, 20300, 'n', 'Asc notable', [], 'W1', 1), N(10, -20000, 0, 's', 'Other asc', [], 'W2', 0)],
  edges: [[1, 2], [2, 3, 150, -1500], [3, 4], [7, 8], [8, 9, 20000, 20000]],
  rects: [[0, 0, 40, 40], [40, 0, 60, 60]], attrIcons: { Strength: 0 }, frames: Object.fromEntries(FR.map((f, i) => [f, [i * 10, 0, 50, 50]])), frameSheetH: 542,
} as unknown as TreeData;
const CH: CharacterTree = { version: '0_5', classId: 0, ascendancy: 'W1', nodes: [2, 3, 4, 7, 8, 999], str: [6], dex: [], int: [], sockets: [] };
const P = prepTree(TREE, CH);

describe('treeLib', () => {
  it('moves only the own ascendancy into the centre and lists ids not on the tree', () => {
    expect(P.nodes.has(10)).toBe(false);
    expect([P.nodes.get(7)?.x, P.nodes.get(7)?.y, P.nodes.get(9)?.x, P.nodes.get(9)?.y]).toEqual([-150, -150, 150, 150]);
    expect(P.edges.find((e) => e.a === 8)).toMatchObject({ ox: -150, oy: -150 });
    expect(P.edges.find((e) => e.a === 2)).toMatchObject({ ox: 150, oy: -1500 });
    expect(P.missing).toEqual([999]);
    expect(P.start).toBe(1);
    expect(nameOf(P.nodes.get(6)!, P)).toBe('Strength');
    expect(statsOf(P.nodes.get(6)!, P)).toEqual(['+5 to Strength']);
  });
  it('compares the build tree version with the tree patch', () => {
    expect(versionNote('0.5.5', '0_5').level).toBe('ok');
    expect(versionNote('1.0', '0_5')).toMatchObject({ level: 'mismatch', text: 'This build was made for tree 0.5; the tree data is 1.0. Some nodes may have moved.' });
    expect(versionNote('0.5.5', null).level).toBe('unknown');
  });
  it('fits, zooms about a point, and clamps', () => {
    const v = fitView(P, 800, 600, [2, 3]);
    expect(v.s).toBeGreaterThan(MIN_ZOOM);
    expect(v.s).toBeLessThanOrEqual(MAX_ZOOM);
    expect(fitView(P, 800, 600, [])).toEqual({ s: 0.1, x: 400, y: 300 });
    const a = { s: 0.1, x: 50, y: 20 }, b = zoomAbout(a, 2, 200, 100);
    expect((200 - b.x) / b.s).toBeCloseTo((200 - a.x) / a.s);
    expect(zoomAbout(a, 1000, 0, 0).s).toBe(MAX_ZOOM);
    expect(zoomAbout(a, 0.0001, 0, 0).s).toBe(MIN_ZOOM);
  });
  it('zooms to a node and to my path at detail zoom', () => {
    const z = zoomToNode(P, 800, 600, 2, null)!;
    expect(z.s).toBe(DETAIL_ZOOM);
    expect([0 * z.s + z.x, -1500 * z.s + z.y]).toEqual([400, 300]);
    expect(zoomToNode(P, 800, 600, 2, { s: 0.5, x: 0, y: 0 })?.s).toBe(0.5);
    const t = zoomToPath(P, 800, 600);
    expect(t.s).toBe(DETAIL_ZOOM);
    expect([0 * t.s + t.x, -1000 * t.s + t.y]).toEqual([400, 300]);
    expect(zoomToPath({ ...P, start: undefined }, 800, 600).s).toBe(DETAIL_ZOOM);
  });
  it('searches names and stats, allocated first, with a 2 letter minimum', () => {
    expect(searchTree(P, 'a')).toEqual([]);
    expect(searchTree(P, 'ARMOUR')).toEqual([3]);
    expect(searchTree(P, 'maximum life')).toEqual([2]);
    expect(searchTree(P, 'strength')).toEqual([6]);
    expect(searchTree(P, 'asc')).toEqual([8, 9]);
    expect(searchTree(P, 'asc', true)).toEqual([8]);
  });
  it('picks the node under a click', () => {
    const v = { s: 1, x: 0, y: 0 };
    expect(pickNode(P, v, 315, -1490)).toBe(3);
    expect(pickNode(P, v, 300, -1300)).toBeNull();
    expect(pickNode(P, { s: 0.5, x: 0, y: 0 }, 170, -750)).toBe(3);
    expect(pickNode(P, { s: 0.5, x: 0, y: 0 }, 190, -750)).toBeNull();
  });
  it('prints names, skipping overlaps and tiny zooms', () => {
    const ids = labelPlan(P, { s: 0.2, x: 400, y: 600 }, 800, 800).map((l) => l.id);
    expect(ids).toContain(4);
    expect(ids).not.toContain(5);
    expect(labelPlan(P, { s: 0.09, x: 400, y: 600 }, 800, 800)).toEqual([]);
  });
  it('chooses frames, icons and level of detail', () => {
    expect(frameName(P.nodes.get(4)!, true)).toBe('NotableFrameAllocated');
    expect(frameName(P.nodes.get(9)!, false)).toBe('AscendancyFrameNotableUnallocated');
    expect(frameName(P.nodes.get(1)!, true)).toBeNull();
    expect([iconSheet(true), iconSheet(false)]).toEqual(['icons', 'icons-off']);
    expect(iconRect(TREE, P.nodes.get(6)!, P)).toEqual([0, 0, 40, 40]);
    expect(iconRect(TREE, P.nodes.get(4)!, P)).toEqual([40, 0, 60, 60]);
    const small = P.nodes.get(2)!;
    expect([drawMode(small, true, 0.05, true, true), drawMode(small, false, 0.05, true, true), drawMode(small, false, 0.02, true, true), drawMode(small, true, 0.02, true, true), drawMode(small, true, 1, false, true)]).toEqual(['sprite', 'dot', 'skip', 'dot', 'dot']);
  });
  it('fits the centre picture as a centred cover, caps the phone pixel ratio at 2, and joins arcs', () => {
    expect([pixelRatio(3, 390), pixelRatio(3, 1280), pixelRatio(1.5, 390), pixelRatio(Number.NaN, 390), pixelRatio(0, 1280)]).toEqual([2, 3, 1.5, 1, 1]);
    expect(edgeArc({ x: 1, y: 0 }, { x: 0, y: 1 }, 0, 0)).toMatchObject({ r: 1, from: 0, ccw: false });
    expect(edgeArc({ x: 0, y: 1 }, { x: 1, y: 0 }, 0, 0).ccw).toBe(true);
    const wrap = edgeArc({ x: -1, y: 0.1 }, { x: -1, y: -0.1 }, 0, 0);
    expect(wrap.to - wrap.from).toBeLessThan(0.3);
  });
  it('builds the cache-friendly addresses on our own site', () => {
    expect(treeFileUrl('tree.json', '0.5.5-abc')).toBe('game/tree.json?v=0.5.5-abc');
    expect(treeFileUrl('tree/icons.webp', '')).toBe('game/tree/icons.webp');
    expect(treeVersionKey(TREE)).toBe('0.5.5-abc');
    expect(CENTRE_ART_URL).toBe('./art/bg-05.webp');
    expect(libSrc).not.toMatch(/https?:\/\//);
  });
});

describe('sprites and centre plan', () => {
  it('draws sprites 1.3x, with the normal icons for allocated nodes and the disabled icons for the rest', () => {
    const on = nodeSprite(TREE, P, P.nodes.get(2)!)!, off = nodeSprite(TREE, P, P.nodes.get(6)!)!;
    expect(on).toMatchObject({ sheet: 'icons', frame: [0, 0, 50, 50], icon: [0, 0, 40, 40], frameBox: [-32.5, -1532.5, 65, 65], iconBox: [-26, -1526, 52, 52] });
    expect(off).toMatchObject({ sheet: 'icons-off', frame: [10, 0, 50, 50], icon: [0, 0, 40, 40] });
    expect(nodeSprite(TREE, P, P.nodes.get(8)!)?.iconBox?.[2]).toBeCloseTo(40 * 1.35 * 1.3);
    expect(nodeSprite(TREE, P, P.nodes.get(7)!)).toMatchObject({ icon: null, iconBox: null });
    expect(nodeSprite(TREE, P, P.nodes.get(1)!)).toBeNull();
  });
  it('plans the centre circle with bg-05 as a centred cover fit', () => {
    const c = centrePlan(1894, 1080), k = 2660 / 1080;
    expect([c.disc, c.radius, c.fadeFrom, c.shade, c.ring]).toEqual([1390, 1330, 1330 * 0.86, 'rgba(5,7,16,0.35)', [-1775, -1775, 3550, 3550]]);
    expect([c.fit?.x, c.fit?.y, c.fit?.h]).toEqual([-(1894 * k) / 2, -1330, 2660]);
    expect(centrePlan(0, 0).fit).toBeNull();
  });
});
