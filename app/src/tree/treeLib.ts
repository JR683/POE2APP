// P08c: passive tree engine, logic only (no React, no canvas). Pure: plain data in, plain data out. The map screen is P08d.
import { artUrl } from '../backgroundLib';
import type { CharacterTree, TreeData, TreeKind } from '../treeDataLib';

export const SPRITE_SCALE = 1.3; // sprites are drawn 1.3x the tree's own units so they can be read
export const ASC_ICON_SCALE = 1.35;
export const MAX_PIXEL_RATIO = 3;
export const MAX_PHONE_PIXEL_RATIO = 2; // phones (a narrow canvas) draw at most 2 pixels per CSS pixel
export const PHONE_MAX_WIDTH = 700;
export const MIN_ZOOM = 0.012;
export const MAX_ZOOM = 1.5;
export const DETAIL_ZOOM = 0.22; // icons are readable from here up
export const WHEEL_STEP = 1.2;
export const BUTTON_STEP = 1.4;
export const SEARCH_MIN = 2;
export const CIRCLE_WORLD = 3550; // the ornate ring (circle.webp) is drawn this wide, centred on 0,0
export const CENTRE = { disc: 1390, picture: 1330, fadeFrom: 0.86, ascRadius: 1180, discFill: 'rgba(5,7,16,0.9)', shade: 'rgba(5,7,16,0.35)', edge: 'rgba(5,7,16,1)', clear: 'rgba(5,7,16,0)' } as const;
export const CENTRE_ART_URL = artUrl(5); // the app's own bg-05 picture fills the centre circle
export const TREE_ART_NAMES = ['icons', 'icons-off', 'frames', 'circle'] as const;

export interface TNode { id: number; x: number; y: number; k: TreeKind; name: string; stats: string[]; asc: string; ic: number }
export interface TEdge { a: number; b: number; ox?: number; oy?: number }
export interface View { s: number; x: number; y: number }
export interface Prepared {
  nodes: Map<number, TNode>; edges: TEdge[]; alloc: Set<number>; attr: Map<number, string>;
  start: number | undefined; ascendancy: string; missing: number[]; // missing: allocated ids that are not on this tree
}

const KIND: Record<TreeKind, string> = { c: 'Class start', A: 'Ascendancy start', k: 'Keystone', j: 'Jewel socket', n: 'Notable', m: 'Mastery', a: 'Attribute', s: 'Small passive' };
const RADIUS: Record<TreeKind, number> = { c: 0, A: 24, k: 55, j: 50, n: 38, m: 0, a: 26, s: 26 };
export const kindName = (k: TreeKind): string => KIND[k];
export const nodeRadius = (n: { k: TreeKind; asc: string }): number => SPRITE_SCALE * (n.asc && n.k === 'n' ? 51 : n.asc && n.k === 's' ? 40 : RADIUS[n.k]);
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const clampZoom = (s: number): number => clamp(s, MIN_ZOOM, MAX_ZOOM);

// Joins tree and character: only the character's own ascendancy is kept, moved (shrunk if needed) into the centre circle.
export function prepTree(tree: TreeData, ch: CharacterTree): Prepared {
  const all: TNode[] = tree.nodes.map(([id, x, y, k, name, stats, asc, ic]) => ({ id, x, y, k, name, stats, asc, ic }));
  const mine = ch.ascendancy ? all.filter((n) => n.asc === ch.ascendancy) : [];
  let cx = 0, cy = 0, s = 1;
  if (mine.length > 0) {
    const xs = mine.map((n) => n.x), ys = mine.map((n) => n.y);
    cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    s = Math.min(1, CENTRE.ascRadius / Math.max(1, ...mine.map((n) => Math.hypot(n.x - cx, n.y - cy))));
  }
  const move = (x: number, y: number): [number, number] => [(x - cx) * s, (y - cy) * s];
  const nodes = new Map<number, TNode>();
  for (const n of all) {
    if (n.asc && n.asc !== ch.ascendancy) continue;
    if (n.asc) { const [x, y] = move(n.x, n.y); nodes.set(n.id, { ...n, x, y }); } else nodes.set(n.id, n);
  }
  const edges: TEdge[] = [];
  for (const e of tree.edges) {
    const A = nodes.get(e[0]);
    if (!A || !nodes.has(e[1])) continue;
    const cx0 = e[2], cy0 = e[3];
    if (cx0 === undefined || cy0 === undefined) { edges.push({ a: e[0], b: e[1] }); continue; }
    const [ox, oy] = A.asc ? move(cx0, cy0) : [cx0, cy0];
    edges.push({ a: e[0], b: e[1], ox, oy });
  }
  const attr = new Map<number, string>();
  for (const [name, list] of [['Strength', ch.str], ['Dexterity', ch.dex], ['Intelligence', ch.int]] as const) for (const id of list) attr.set(id, name);
  const known = new Set(all.map((n) => n.id));
  return { nodes, edges, alloc: new Set(ch.nodes), attr, start: tree.starts[String(ch.classId)], ascendancy: ch.ascendancy, missing: ch.nodes.filter((id) => !known.has(id)) };
}

export const statsOf = (n: TNode, p: Prepared): string[] => (n.k === 'a' && p.attr.has(n.id) ? [`+5 to ${p.attr.get(n.id)}`] : n.stats);
export const nameOf = (n: TNode, p: Prepared): string => (n.k === 'a' && p.attr.has(n.id) ? (p.attr.get(n.id) as string) : n.name || KIND[n.k]);
export const isOn = (p: Prepared, n: TNode): boolean => p.alloc.has(n.id) || n.id === p.start;

// Build tree version (PoB writes 0_5) against the tree patch (0.5.5, 1.0): major and minor only.
export function versionNote(treePatch: string, buildVersion: string | null): { level: 'ok' | 'unknown' | 'mismatch'; text: string } {
  const pick = (v: string | null): string | null => { const m = v ? /^(\d+)[._](\d+)/.exec(v) : null; return m ? `${m[1]}.${m[2]}` : null; };
  const a = pick(buildVersion), b = pick(treePatch);
  if (!a || !b) return { level: 'unknown', text: 'The tree version of this build or of the tree data is not known.' };
  if (a === b) return { level: 'ok', text: `Tree ${b}.` };
  return { level: 'mismatch', text: `This build was made for tree ${a}; the tree data is ${b}. Some nodes may have moved.` };
}

// Views: scale s and screen position x, y of world point 0,0 (CSS pixels).
export function fitView(p: Prepared, w: number, h: number, ids: Iterable<number>, pad = 1.15): View {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const id of ids) { const n = p.nodes.get(id); if (!n) continue; a = Math.min(a, n.x); b = Math.min(b, n.y); c = Math.max(c, n.x); d = Math.max(d, n.y); }
  if (a > c) return { s: 0.1, x: w / 2, y: h / 2 };
  const s = clampZoom(Math.min(w / ((c - a) * pad + 400), h / ((d - b) * pad + 400)));
  return { s, x: w / 2 - ((a + c) / 2) * s, y: h / 2 - ((b + d) / 2) * s };
}
export const fitMine = (p: Prepared, w: number, h: number): View => fitView(p, w, h, p.alloc);
export const fitAll = (p: Prepared, w: number, h: number): View => fitView(p, w, h, p.nodes.keys(), 1);

export function zoomAbout(v: View, factor: number, px: number, py: number): View {
  const s = clampZoom(v.s * factor), f = s / v.s;
  return { s, x: px - (px - v.x) * f, y: py - (py - v.y) * f };
}
export function zoomToNode(p: Prepared, w: number, h: number, id: number, current?: View | null): View | null {
  const n = p.nodes.get(id);
  if (!n) return null;
  const s = clampZoom(Math.max(current?.s ?? 0, DETAIL_ZOOM));
  return { s, x: w / 2 - n.x * s, y: h / 2 - n.y * s };
}

// "Zoom to my path": detail zoom on the class start, else on the middle of the allocated main-tree nodes.
export function zoomToPath(p: Prepared, w: number, h: number): View {
  const mainIds = [...p.alloc].filter((id) => p.nodes.has(id) && !p.nodes.get(id)?.asc);
  if (p.start !== undefined && p.nodes.has(p.start)) return zoomToNode(p, w, h, p.start) as View;
  if (mainIds.length === 0) return fitMine(p, w, h);
  const v = fitView(p, w, h, mainIds);
  const mid = { x: (w / 2 - v.x) / v.s, y: (h / 2 - v.y) / v.s };
  return { s: DETAIL_ZOOM, x: w / 2 - mid.x * DETAIL_ZOOM, y: h / 2 - mid.y * DETAIL_ZOOM };
}

// Ids whose name or stats contain the text (2 letters at least): allocated first, then bigger nodes, then by name.
export function searchTree(p: Prepared, query: string, mineOnly = false): number[] {
  const t = query.trim().toLowerCase();
  if (t.length < SEARCH_MIN) return [];
  const hits: TNode[] = [];
  for (const n of p.nodes.values()) {
    if (n.k === 'c' || n.k === 'm' || (mineOnly && !p.alloc.has(n.id))) continue;
    if (nameOf(n, p).toLowerCase().includes(t) || statsOf(n, p).some((x) => x.toLowerCase().includes(t))) hits.push(n);
  }
  hits.sort((a, b) => Number(p.alloc.has(b.id)) - Number(p.alloc.has(a.id)) || nodeRadius(b) - nodeRadius(a) || nameOf(a, p).localeCompare(nameOf(b, p)) || a.id - b.id);
  return hits.map((n) => n.id);
}

export function pickNode(p: Prepared, v: View, x: number, y: number): number | null {
  const wx = (x - v.x) / v.s, wy = (y - v.y) / v.s, slop = 14 / v.s;
  let best: TNode | null = null, bd = Infinity;
  for (const n of p.nodes.values()) {
    if (n.k === 'c' || n.k === 'm' || Math.abs(n.x - wx) > 80 + slop || Math.abs(n.y - wy) > 80 + slop) continue;
    const d = Math.hypot(n.x - wx, n.y - wy);
    if (d < bd && d <= nodeRadius(n) + slop) { bd = d; best = n; }
  }
  return best ? best.id : null;
}

export interface Label { id: number; text: string; x: number; y: number; on: boolean }
// Names to print: keystones, ascendancy starts, notables (allocated from zoom 0.09, all from 0.16). Overlapping labels are skipped.
export function labelPlan(p: Prepared, v: View, w: number, h: number): Label[] {
  if (v.s <= 0.09) return [];
  const want: TNode[] = [];
  for (const n of p.nodes.values()) if (n.k === 'k' || n.k === 'A' || (n.k === 'n' && (p.alloc.has(n.id) || v.s > 0.16))) want.push(n);
  want.sort((a, b) => Number(p.alloc.has(b.id)) - Number(p.alloc.has(a.id)) || nodeRadius(b) - nodeRadius(a) || a.id - b.id);
  const out: Label[] = [], boxes: [number, number, number, number][] = [];
  for (const n of want) {
    const sx = n.x * v.s + v.x, sy = n.y * v.s + v.y + nodeRadius(n) * v.s + 14;
    if (sx < -50 || sy < -20 || sx > w + 50 || sy > h + 20) continue;
    const hw = n.name.length * 3.3 + 4;
    const box: [number, number, number, number] = [sx - hw, sy - 11, sx + hw, sy + 3];
    if (boxes.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) continue;
    boxes.push(box);
    out.push({ id: n.id, text: n.name, x: sx, y: sy, on: p.alloc.has(n.id) });
    if (out.length >= 80) break;
  }
  return out;
}

export function frameName(n: TNode, on: boolean): string | null {
  const st = on ? 'Allocated' : 'Unallocated';
  if (n.k === 'k') return `KeystoneFrame${st}`;
  if (n.k === 'j') return on ? 'JewelSocketAltActive' : 'JewelSocketAltNormal';
  if (n.k === 'A') return 'AscendancyStartNode';
  if (n.k === 'n') return n.asc ? `AscendancyFrameNotable${st}` : `NotableFrame${st}`;
  if (n.k === 's' || n.k === 'a') return n.asc ? `AscendancyFrameNormal${st}` : on ? 'PSSkillFrameActive' : 'PSSkillFrame';
  return null;
}
export const iconSheet = (on: boolean): 'icons' | 'icons-off' => (on ? 'icons' : 'icons-off');
export function iconRect(tree: TreeData, n: TNode, p: Prepared): number[] | null {
  const own = n.ic >= 0 ? tree.rects[n.ic] : undefined;
  const chosen = n.k === 'a' && p.attr.has(n.id) ? tree.rects[tree.attrIcons[p.attr.get(n.id) as string]] : undefined;
  return chosen ?? own ?? null;
}
// sprite (frame and icon), dot or skip. Allocated nodes get sprites from 3 px wide, others from 7 px.
export function drawMode(n: TNode, on: boolean, s: number, spritesReady: boolean, hasFrame: boolean): 'sprite' | 'dot' | 'skip' {
  const px = nodeRadius(n) * 2 * s;
  if (spritesReady && hasFrame && px >= (on ? 3 : 7)) return 'sprite';
  return px < 2 && !on ? 'skip' : 'dot';
}

// One node's sprite: rectangles on the sheets and boxes in world units (1.3x). Allocated nodes use icons.webp, all others GGG's disabled icons-off.webp.
export interface Sprite { sheet: 'icons' | 'icons-off'; frame: number[]; frameBox: number[]; icon: number[] | null; iconBox: number[] | null }
export function nodeSprite(tree: TreeData, p: Prepared, n: TNode): Sprite | null {
  const on = isOn(p, n), name = frameName(n, on), frame = name ? tree.frames[name] : undefined;
  if (!frame) return null;
  const box = (r: number[], k: number): number[] => [n.x - (r[2] * k) / 2, n.y - (r[3] * k) / 2, r[2] * k, r[3] * k];
  const icon = iconRect(tree, n, p);
  return { sheet: iconSheet(on), frame, frameBox: box(frame, SPRITE_SCALE), icon, iconBox: icon ? box(icon, (n.asc ? ASC_ICON_SCALE : 1) * SPRITE_SCALE) : null };
}
// Centre circle, back to front: dark disc, bg-05 clipped to a circle (cover fit, centred, darkened, faded at the edge), then the ring.
export function centrePlan(pictureW: number, pictureH: number): { disc: number; radius: number; fit: ReturnType<typeof coverFit>; shade: string; fadeFrom: number; ring: number[] } {
  return { disc: CENTRE.disc, radius: CENTRE.picture, fit: coverFit(pictureW, pictureH, CENTRE.picture), shade: CENTRE.shade, fadeFrom: CENTRE.picture * CENTRE.fadeFrom, ring: [-CIRCLE_WORLD / 2, -CIRCLE_WORLD / 2, CIRCLE_WORLD, CIRCLE_WORLD] };
}
// Cover fit, centred exactly on 0,0 with no offset: the shorter side fills the circle's diameter.
export function coverFit(iw: number, ih: number, radius: number): { x: number; y: number; w: number; h: number } | null {
  if (!(iw > 0) || !(ih > 0)) return null;
  const k = Math.max((radius * 2) / iw, (radius * 2) / ih);
  return { x: -(iw * k) / 2, y: -(ih * k) / 2, w: iw * k, h: ih * k };
}
export function pixelRatio(dpr: number, cssWidth: number): number {
  const d = Number.isFinite(dpr) && dpr >= 1 ? dpr : 1;
  return Math.min(d, cssWidth <= PHONE_MAX_WIDTH ? MAX_PHONE_PIXEL_RATIO : MAX_PIXEL_RATIO);
}
export function edgeArc(a: { x: number; y: number }, b: { x: number; y: number }, ox: number, oy: number): { r: number; from: number; to: number; ccw: boolean } {
  const from = Math.atan2(a.y - oy, a.x - ox);
  let d = Math.atan2(b.y - oy, b.x - ox) - from;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return { r: Math.hypot(a.x - ox, a.y - oy), from, to: from + d, ccw: d < 0 };
}

// ---- Loading (our own site only). version lets the browser cache the files until the tree changes.
export const treeFileUrl = (file: string, version: string): string => `game/${file}${version ? `?v=${encodeURIComponent(version)}` : ''}`;
export const treeVersionKey = (t: TreeData): string => `${t.patch}-${t.commit ?? 'x'}`;
