// P08a: passive tree data helpers shared by the app and scripts/fetch-game-data.mjs. No imports: Node runs this file directly.

export const TREE_EXPORT_BASE = 'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/main/';
export const treeDataUrl = (): string => `${TREE_EXPORT_BASE}data.json`;
export const treeSpriteJsonUrl = (sheet: 'skills' | 'frame' | 'jewel'): string => `${TREE_EXPORT_BASE}assets/${sheet}.json`;
export const TREE_COMMITS_URL = 'https://api.github.com/repos/grindinggear/poe2-skilltree-export/commits?path=data.json&per_page=1';

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);

// Node kinds: c class start, A ascendancy start, k keystone, j jewel socket, n notable, m mastery, a attribute, s small passive.
export type TreeKind = 'c' | 'A' | 'k' | 'j' | 'n' | 'm' | 'a' | 's';
// [id, x, y, kind, name, stats, ascendancy id ('' for the main tree), icon rectangle index (-1: no icon)]
export type TreeNode = [number, number, number, TreeKind, string, string[], string, number, string?]; // P09a: the ninth item is GGG's string id, for example mace10 (missing in a tree saved before 0.21.14)
// [from, to] or [from, to, orbit centre x, orbit centre y] for a curved connection
export type TreeEdge = [number, number] | [number, number, number, number];

export interface TreeData {
  schema: 1;
  source: string;
  patch: string; // the tree patch from the export's commit message, or 'unknown'
  commit: string | null; // the export commit the tree was built from
  classes: { name: string; asc: { id: string; name: string | null }[] }[];
  starts: Record<string, number>; // class id -> class start node id
  attr: Record<string, string>; // attribute override node id -> name
  nodes: TreeNode[];
  edges: TreeEdge[];
  rects: number[][]; // icon rectangles on the icon sheet: [x, y, w, h]
  attrIcons: Record<string, number>; // Strength, Dexterity, Intelligence -> icon rectangle index
  frames: Record<string, number[]>; // frame name -> [x, y, w, h] on the joined frame sheet (jewel sheet below the frame sheet)
  frameSheetH: number; // height of the frame sheet; the jewel sheet starts at this y
}

export const TREE_SOURCE = 'grindinggear/poe2-skilltree-export';

// GGG writes stats with markup such as [Strength|Strength] or [Attack|Attack] Damage. Keep the shown word.
export function cleanTreeText(s: string): string {
  return s.replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2').replace(/\[|\]/g, '');
}

function kindOf(v: Obj): TreeKind {
  if (Array.isArray(v.classStartIndex)) return 'c';
  if (v.isAscendancyStart === true) return 'A';
  if (v.isKeystone === true) return 'k';
  if (v.isJewelSocket === true) return 'j';
  if (v.isNotable === true) return 'n';
  if (v.isMastery === true) return 'm';
  if (v.isGenericAttribute === true) return 'a';
  return 's';
}

interface Sprite { frames: Obj; h: number }
export function readSpriteJson(raw: unknown): Sprite {
  const o = obj(raw);
  const h = num(obj(obj(o.meta).size).h) ?? 0;
  return { frames: obj(o.frames), h };
}

function rectOf(frames: Obj, key: string): [number, number, number, number] | null {
  const f = obj(obj(frames[key]).frame);
  const x = num(f.x), y = num(f.y), w = num(f.w), h = num(f.h);
  return x === null || y === null || w === null || h === null ? null : [x, y, w, h];
}

// TREE10A: the connections of an export as {from, to, orbitX, orbitY} objects. Up to 0.5 that is the global edges list. From 1.0 the list is gone:
// every link is in node.out, and node.connections adds the orbit centre for the curved ones (an entry with orbit 0 has no centre and is a straight link).
export function edgeList(raw: unknown): unknown[] {
  const d = obj(raw);
  if (Array.isArray(d.edges) && d.edges.length > 0) return d.edges;
  const nodes = obj(d.nodes);
  const out: unknown[] = [];
  for (const [key, value] of Object.entries(nodes)) {
    const v = obj(value);
    const arcs = new Map<string, Obj>();
    for (const c of Array.isArray(v.connections) ? v.connections : []) arcs.set(String(obj(c).to), obj(c));
    const to = new Set([...(Array.isArray(v.out) ? v.out : []).map(String), ...arcs.keys()]);
    for (const t of to) {
      if (nodes[t] === undefined) continue;
      out.push({ from: key, to: t, orbitX: arcs.get(t)?.orbitX, orbitY: arcs.get(t)?.orbitY });
    }
  }
  return out;
}

// Turns GGG's export (data.json) plus the three sprite-sheet tables into the small tree.json the app loads.
export function trimTree(raw: unknown, sprites: { skills?: unknown; frame?: unknown; jewel?: unknown }, stamp: { patch: string | null; commit: string | null }): TreeData {
  const d = obj(raw);
  const nodesIn = obj(d.nodes);
  const skills = readSpriteJson(sprites.skills);
  const frame = readSpriteJson(sprites.frame);
  const jewel = readSpriteJson(sprites.jewel);
  const rects: number[][] = [];
  const ridx = new Map<string, number>();
  const rect = (key: string): number => {
    const r = rectOf(skills.frames, key);
    if (!r) return -1;
    const k = r.join(',');
    const had = ridx.get(k);
    if (had !== undefined) return had;
    ridx.set(k, rects.length);
    rects.push(r);
    return rects.length - 1;
  };
  const sheet: Partial<Record<TreeKind, string>> = { k: 'keystoneActive', n: 'notableActive' };
  const nodes: TreeNode[] = [];
  const starts: Record<string, number> = {};
  for (const [key, value] of Object.entries(nodesIn)) {
    const v = obj(value);
    const x = num(v.x), y = num(v.y);
    const id = Number(key);
    if (x === null || y === null || !Number.isInteger(id)) continue;
    const kind = kindOf(v);
    const icon = 'knsAa'.includes(kind) ? rect(`${sheet[kind] ?? 'normalActive'}:${str(v.icon)}`) : -1;
    const stats = Array.isArray(v.stats) ? v.stats.filter((s): s is string => typeof s === 'string').map(cleanTreeText) : [];
    nodes.push([id, Math.round(x), Math.round(y), kind, cleanTreeText(str(v.name)), stats, str(v.ascendancyId), icon, str(v.id)]);
    if (Array.isArray(v.classStartIndex)) for (const c of v.classStartIndex) if (typeof c === 'number') starts[String(c)] = id;
  }
  const attrIcons: Record<string, number> = {};
  const attr: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj(d.skillOverrides))) {
    const v = obj(value);
    const name = str(v.name);
    if (!name) continue;
    attr[key] = name;
    if (str(v.icon) && ['Strength', 'Dexterity', 'Intelligence'].includes(name)) attrIcons[name] = rect(`normalActive:${str(v.icon)}`);
  }
  const frames: Record<string, number[]> = {};
  for (const [key, value] of Object.entries(frame.frames)) {
    const r = rectOf({ [key]: value }, key);
    if (r) frames[key.split(':').slice(1).join(':')] = r;
  }
  for (const [key, value] of Object.entries(jewel.frames)) {
    const r = rectOf({ [key]: value }, key);
    if (r) frames[key.split(':').slice(1).join(':')] = [r[0], r[1] + frame.h, r[2], r[3]];
  }
  const edges: TreeEdge[] = [];
  for (const e of edgeList(d)) {
    const o = obj(e);
    if (o.from === 'root' || o.to === 'root') continue;
    const a = Number(o.from), b = Number(o.to);
    if (!Number.isInteger(a) || !Number.isInteger(b)) continue;
    const A = obj(nodesIn[String(a)]), B = obj(nodesIn[String(b)]);
    if (Array.isArray(A.classStartIndex) && B.isAscendancyStart === true) continue;
    const ox = num(o.orbitX), oy = num(o.orbitY);
    edges.push(ox !== null && oy !== null ? [a, b, Math.round(ox), Math.round(oy)] : [a, b]);
  }
  const classes = (Array.isArray(d.classes) ? d.classes : []).map((c) => {
    const o = obj(c);
    const asc = (Array.isArray(o.ascendancies) ? o.ascendancies : []).map((a) => ({ id: str(obj(a).id), name: typeof obj(a).name === 'string' ? (obj(a).name as string) : null }));
    return { name: str(o.name), asc };
  });
  return {
    schema: 1, source: TREE_SOURCE, patch: stamp.patch ?? 'unknown', commit: stamp.commit,
    classes, starts, attr, nodes, edges, rects, attrIcons, frames, frameSheetH: frame.h,
  };
}

// Shape check for a saved tree.json. Returns null when it is not a tree file.
export function parseTree(text: string): TreeData | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const o = obj(raw);
  if (o.schema !== 1 || !Array.isArray(o.nodes) || !Array.isArray(o.edges) || !Array.isArray(o.rects)) return null;
  if (o.nodes.length === 0) return null;
  const first = o.nodes[0];
  if (!Array.isArray(first) || first.length < 8 || typeof first[0] !== 'number') return null;
  return o as unknown as TreeData;
}

export const TREE_GUARD_DROP = 0.2;
// Why a new tree must not replace the saved one (null: it may). More than 20% fewer nodes.
export function treeGuardReason(savedNodes: number | null, nextNodes: number): string | null {
  if (savedNodes === null || savedNodes <= 0) return null;
  if (nextNodes < savedNodes * (1 - TREE_GUARD_DROP)) return `${Math.round((1 - nextNodes / savedNodes) * 100)}% fewer nodes`;
  return null;
}

// TREE10A: a new tree with no connections (the export changed shape) or far fewer than the saved one must not replace it.
export function treeEdgesGuardReason(savedEdges: number | null, nextEdges: number): string | null {
  if (nextEdges <= 0) return 'it has no connections between nodes';
  if (savedEdges === null || savedEdges <= 0) return null;
  if (nextEdges < savedEdges * (1 - TREE_GUARD_DROP)) return `${Math.round((1 - nextEdges / savedEdges) * 100)}% fewer connections`;
  return null;
}

// The tree patch named in the newest commit that touched data.json (for example "0.5.5"), and that commit's sha.
export function parseTreeCommit(raw: unknown): { patch: string | null; commit: string | null } {
  const first = Array.isArray(raw) ? obj(raw[0]) : {};
  const message = str(obj(first.commit).message);
  const m = /\b\d+\.\d+(?:\.\d+)*\b/.exec(message);
  const sha = str(first.sha);
  return { patch: m ? m[0] : null, commit: sha ? sha.slice(0, 12) : null };
}

// ---- The character's allocated nodes, from the <Tree><Spec> of a Path of Building 2 build. Node ids only; the <URL> tree link is never read.
export interface CharacterTree {
  version: string | null;
  classId: number;
  ascendancy: string; // internal id, e.g. Warrior1
  nodes: number[];
  str: number[];
  dex: number[];
  int: number[];
  sockets: [number, number][]; // [node id, item id]
}

const unescapeXml = (s: string): string =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');

function attrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([A-Za-z_][\w.-]*)="([^"]*)"/g)) out[m[1]] = unescapeXml(m[2]);
  return out;
}

const ids = (s: string | undefined): number[] =>
  (s ?? '').split(',').map((x) => x.trim()).filter((x) => /^\d{1,9}$/.test(x)).map(Number).slice(0, 2000);

const MAX_SPECS = 20;
// The Spec at activeSpec (1-based), else the first Spec.
export function findCharacterTree(xml: string): CharacterTree | null {
  const tree = /<Tree\b([^>]*)>([\s\S]*?)<\/Tree>/.exec(xml);
  if (!tree) return null;
  const specs = [...tree[2].matchAll(/<Spec\b([^>]*?)(\/?)>([\s\S]*?)(?:<\/Spec>|(?=<Spec\b)|$)/g)].slice(0, MAX_SPECS);
  if (specs.length === 0) return null;
  const want = Number(attrs(tree[1]).activeSpec) || 1;
  const spec = specs[want - 1] ?? specs[0];
  const a = attrs(spec[1]);
  const body = spec[2] === '/' ? '' : spec[3];
  const classId = Number(a.classId);
  const nodes = ids(a.nodes);
  if (!Number.isInteger(classId) || classId < 0 || nodes.length === 0) return null;
  const over = /<AttributeOverride\b([^>]*)>/.exec(body);
  const oa = over ? attrs(over[1]) : {};
  const sockets: [number, number][] = [];
  for (const s of body.matchAll(/<Socket\b([^>]*)>/g)) {
    const sa = attrs(s[1]);
    const n = Number(sa.nodeId), i = Number(sa.itemId);
    if (Number.isInteger(n) && n > 0 && Number.isInteger(i) && i >= 0) sockets.push([n, i]);
  }
  const v = a.treeVersion;
  return {
    version: typeof v === 'string' && /^[\w.]{1,12}$/.test(v) ? v : null,
    classId,
    ascendancy: /^[A-Za-z0-9]{1,20}$/.test(a.ascendancyInternalId ?? '') ? a.ascendancyInternalId : '',
    nodes,
    str: ids(oa.strNodes), dex: ids(oa.dexNodes), int: ids(oa.intNodes),
    sockets: sockets.slice(0, 50),
  };
}

// Checks a tree read back from saved data (localStorage). Returns undefined when it is missing or broken.
export function cleanCharacterTree(raw: unknown): CharacterTree | undefined {
  const o = obj(raw);
  if (typeof o.classId !== 'number' || !Array.isArray(o.nodes)) return undefined;
  const list = (x: unknown): number[] => (Array.isArray(x) ? x.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0).slice(0, 2000) : []);
  const sockets: [number, number][] = [];
  for (const s of Array.isArray(o.sockets) ? o.sockets : []) if (Array.isArray(s) && typeof s[0] === 'number' && typeof s[1] === 'number') sockets.push([s[0], s[1]]);
  return {
    version: typeof o.version === 'string' && /^[\w.]{1,12}$/.test(o.version) ? o.version : null,
    classId: o.classId, ascendancy: typeof o.ascendancy === 'string' ? o.ascendancy.slice(0, 20) : '',
    nodes: list(o.nodes), str: list(o.str), dex: list(o.dex), int: list(o.int), sockets: sockets.slice(0, 50),
  };
}
