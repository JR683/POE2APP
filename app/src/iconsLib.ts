// IC1: item icons saved once into the site. Shared by the app and scripts/fetch-data.mjs. No imports: Node runs this file directly.
// With --icons, on Jerry's own PC only, fetch-data.mjs downloads each new icon once from the address poe.ninja gives (GGG's web.poecdn.com), saves it as WebP under
// data/icons/items with an index.json of name to file. The app only ever loads ./icons/items/... from its own site.
export const ICON_HOST = 'https://web.poecdn.com/';
export const ICON_DIR = 'icons/items';
// ICONS1: the credit line in the footer; the saved pictures are GGG's art and ship with the app.
export const ICON_CREDIT = 'Item and gem icons © Grinding Gear Games';
// IC2: RePoE's PoE2 export (the same one fetch-game-data.mjs reads): base, family and unique pictures, downloaded only with --icons on Jerry's PC.
export const REPOE_HOST = 'https://repoe-fork.github.io/poe2/';
export interface IconRef { name: string; url: string }
export interface IconIndex { schema: 1; files: Record<string, string>; bases?: Record<string, string>; classes?: Record<string, string>; skills?: Record<string, string>; supports?: Record<string, string>; colors?: Record<string, GemColor> }
type Obj = Record<string, unknown>;

const obj = (x: unknown): Obj => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
export const isIconFile = (f: string): boolean => /^[0-9a-f]{16}\.webp$/.test(f);
const okName = (k: string): boolean => k !== '' && k !== '__proto__' && k.length <= 80;
// IC2: a name to file map with only good names and icon file names, sorted; the bases and classes maps are kept only when they have entries.
const keep = (x: unknown): Record<string, string> => Object.fromEntries(Object.entries(obj(x)).filter(([k, v]) => okName(k) && typeof v === 'string' && isIconFile(v)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) as Record<string, string>;
const withMaps = (i: IconIndex, bases: Record<string, string>, classes: Record<string, string>): IconIndex => ({ ...i, ...(Object.keys(bases).length ? { bases } : {}), ...(Object.keys(classes).length ? { classes } : {}) });
// SK1: gem colour from RePoE (r, g, b, or w for white gems); the skills, supports and colors maps are kept only when they have entries.
export type GemColor = 'r' | 'g' | 'b' | 'w';
const GEM_COLORS = ['r', 'g', 'b', 'w'];
const colors = (x: unknown): Record<string, GemColor> => Object.fromEntries(Object.entries(obj(x)).filter(([k, v]) => okName(k) && GEM_COLORS.includes(str(v))).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) as Record<string, GemColor>;
function withGems(i: IconIndex, skills: unknown, supports: unknown, gems: unknown): IconIndex {
  const out: IconIndex = { ...i };
  const [s, p, c] = [keep(skills), keep(supports), colors(gems)];
  if (Object.keys(s).length) out.skills = s;
  if (Object.keys(p).length) out.supports = p;
  if (Object.keys(c).length) out.colors = c;
  return out;
}

// The full address of an icon from poe.ninja's image or icon field, or '' when it is not one of GGG's generated item pictures.
export function iconUrl(s: string): string {
  const u = s.startsWith('/gen/image/') ? `${ICON_HOST}${s.slice(1)}` : s;
  return u.startsWith(`${ICON_HOST}gen/image/`) && /^[\w\-./%]+$/.test(u.slice(ICON_HOST.length)) ? u : '';
}

// The icons named in one poe.ninja answer (exchange items, core items and item lines), one per name.
export function iconRefs(raw: unknown): IconRef[] {
  const o = obj(raw);
  const out: IconRef[] = [];
  for (const x of [...arr(obj(o.core).items), ...arr(o.items), ...arr(o.lines)].map(obj)) {
    const name = str(x.name).trim();
    const url = iconUrl(str(x.image) || str(x.icon));
    if (okName(name) && url && !out.some((r) => r.name === name)) out.push({ name, url });
  }
  return out;
}

export function parseIconIndex(text: string): IconIndex {
  let raw: unknown = null;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  const files: Record<string, string> = {};
  Object.assign(files, keep(obj(raw).files));
  const o = obj(raw);
  return withGems(withMaps({ schema: 1, files }, keep(o.bases), keep(o.classes)), o.skills, o.supports, o.colors);
}

// Add-only: every name already known stays; a name gets a new file only when a new icon was saved for it.
export function mergeIconIndex(old: IconIndex, add: Record<string, string>, addBases: Record<string, string> = {}, addClasses: Record<string, string> = {}, addSkills: Record<string, string> = {}, addSupports: Record<string, string> = {}, addColors: Record<string, string> = {}): IconIndex {
  const files: Record<string, string> = { ...old.files };
  for (const [k, v] of Object.entries(add)) if (okName(k) && isIconFile(v)) files[k] = v;
  const names = Object.keys(files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const next = withMaps({ schema: 1, files: Object.fromEntries(names.map((k) => [k, files[k]])) }, keep({ ...old.bases, ...addBases }), keep({ ...old.classes, ...addClasses }));
  return withGems(next, { ...old.skills, ...addSkills }, { ...old.supports, ...addSupports }, { ...old.colors, ...addColors });
}

// The app's address for an item's icon, or null (the app then draws its own placeholder).
export function iconSrc(index: IconIndex | null, name: string): string | null {
  const f = index && Object.prototype.hasOwnProperty.call(index.files, name) ? index.files[name] : '';
  return f && isIconFile(f) ? `./${ICON_DIR}/${f}` : null;
}

// IC2: a unique shows its own picture, else the gold Q box with its type (never base art); others: own, base, family picture, then the letter.
export interface IconItem { name: string; base?: string; unique?: boolean; itemClass?: string }
export type IconPick = { kind: 'img'; src: string } | { kind: 'unique'; type: string } | { kind: 'letter'; letter: string };
const pic = (m: Record<string, string> | undefined, k: string | undefined): string => (m && k && Object.prototype.hasOwnProperty.call(m, k) && isIconFile(m[k]) ? `./${ICON_DIR}/${m[k]}` : '');
export function iconFor(index: IconIndex | null, item: IconItem): IconPick {
  const src = pic(index?.files, item.name) || (item.unique ? '' : pic(index?.bases, item.base) || pic(index?.bases, item.name) || pic(index?.classes, item.itemClass));
  if (src) return { kind: 'img', src };
  if (item.unique) return { kind: 'unique', type: item.itemClass ? `Unique ${item.itemClass}` : 'Unique' };
  return { kind: 'letter', letter: (item.name.trim().charAt(0) || '?').toUpperCase() };
}

// LOOT1: the gear notes card's Unique tag, only beside a unique's own picture that loaded; otherwise the Q box's chip says Unique once.
export const uniqueTag = (index: IconIndex | null, name: string, unique: boolean | undefined, broken: boolean): boolean => !!unique && !broken && iconFor(index, { name, unique: true }).kind === 'img';

// IC2: a RePoE picture address from a dds path or a full address; '' unless it is a RePoE Art .webp.
export const repoeUrl = (file: string): string => REPOE_HOST + file;
export function repoeArtUrl(s: string): string {
  const p = (s.endsWith('.dds') ? s.slice(0, -4) + '.webp' : s).split(' ').join('%20');
  const u = p.startsWith('Art/') ? REPOE_HOST + p : p;
  const rest = u.startsWith(REPOE_HOST + 'Art/') ? u.slice(REPOE_HOST.length) : '';
  return rest.endsWith('.webp') && !rest.includes('..') && /^[A-Za-z0-9_./%-]+$/.test(rest) ? u : '';
}

// IC2: from RePoE: each base name's picture (released first), one family picture per item class (lowest drop, released, Basetypes first,
// no Demigod id) and each unique's picture when its name is not in have.
export function repoeRefs(baseItems: unknown, uniques: unknown, have: Set<string> = new Set()): { bases: IconRef[]; classes: IconRef[]; uniques: IconRef[] } {
  const bases = new Map<string, string>();
  const fam = new Map<string, { drop: number; bt: boolean; name: string; url: string }>();
  const rows = Object.entries(obj(baseItems));
  for (const pass of ['released', 'unique_only']) {
    for (const [id, v] of rows) {
      const o = obj(v);
      const name = str(o.name).trim();
      const cls = str(o.item_class);
      const url = repoeArtUrl(str(obj(o.visual_identity).dds_file));
      if (o.domain !== 'item' || o.release_state !== pass || !okName(name) || name.startsWith('[') || !okName(cls) || cls === 'HiddenItem' || !url) continue;
      if (!bases.has(name)) bases.set(name, url);
      if (pass !== 'released' || id.includes('Demigod')) continue;
      const c = { drop: typeof o.drop_level === 'number' ? o.drop_level : 999, bt: url.includes('/Basetypes/'), name, url };
      const b = fam.get(cls);
      if (!b || c.drop < b.drop || (c.drop === b.drop && (c.bt !== b.bt ? c.bt : c.name < b.name))) fam.set(cls, c);
    }
  }
  const uq = new Map<string, string>();
  for (const v of Object.values(obj(uniques))) {
    const o = obj(v);
    const name = str(o.name).trim();
    const url = repoeArtUrl(str(obj(o.visual_identity).dds_file));
    if (okName(name) && url && !have.has(name) && !uq.has(name)) uq.set(name, url);
  }
  const list = (m: Map<string, string>): IconRef[] => [...m].map(([name, url]) => ({ name, url }));
  return { bases: list(bases), classes: [...fam].map(([name, c]) => ({ name, url: c.url })), uniques: list(uq) };
}

// IC2: base name to item class from bases.json (first wins), and the class of the first known name.
export function baseClassMap(bases: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const b of arr(bases).map(obj)) {
    const n = str(b.name);
    const c = str(b.itemClass);
    if (okName(n) && c && !Object.prototype.hasOwnProperty.call(out, n)) out[n] = c;
  }
  return out;
}
export function classOf(map: Record<string, string>, ...names: string[]): string {
  for (const n of names) if (n && Object.prototype.hasOwnProperty.call(map, n)) return map[n];
  return '';
}

// SK1: skill and support pictures from RePoE's skill_gems.min.json, keyed by the gem name without its level numeral (Execute II and III share one).
export const gemKey = (name: string): string => name.trim().replace(/\s+(?:I|II|III|IV|V|VI|VII|VIII|IX|X)$/, '');
export function skillRefs(skillGems: unknown): { skills: IconRef[]; supports: IconRef[]; colors: Record<string, GemColor> } {
  const skills = new Map<string, string>();
  const supports = new Map<string, string>();
  const out: Record<string, GemColor> = {};
  for (const v of Object.values(obj(skillGems))) {
    const o = obj(v);
    const b = obj(o.base_item);
    const name = gemKey(str(b.display_name));
    const url = repoeArtUrl(str(o.icon_dds_file));
    if (b.release_state !== 'released' || !okName(name) || name.startsWith('[') || !url) continue;
    const support = o.gem_type === 'support';
    const m = support ? supports : skills;
    if (!m.has(name)) m.set(name, url);
    const c = str(o.color);
    if (!support && GEM_COLORS.includes(c) && !Object.prototype.hasOwnProperty.call(out, name)) out[name] = c as GemColor;
  }
  const list = (m: Map<string, string>): IconRef[] => [...m].map(([name, url]) => ({ name, url }));
  return { skills: list(skills), supports: list(supports), colors: out };
}
// SK1: a skill's or support's picture, else a letter box in the skill's gem colour (w when unknown, as on the public site).
export type SkillPick = { kind: 'img'; src: string } | { kind: 'letter'; letter: string; color: GemColor };
export function skillFor(index: IconIndex | null, name: string, support = false): SkillPick {
  const k = gemKey(name);
  const src = pic(support ? index?.supports : index?.skills, k);
  if (src) return { kind: 'img', src };
  const c = index?.colors && Object.prototype.hasOwnProperty.call(index.colors, k) ? index.colors[k] : 'w';
  return { kind: 'letter', letter: (k.charAt(0) || '?').toUpperCase(), color: c };
}

// IC1: icons are downloaded only on Jerry's own PC (ICONS1: the saved files are committed in data/icons/items and ship in every build). On a CI machine (GITHUB_ACTIONS or CI set) the download stays off,
// so the hourly deploy never calls GGG's picture server. A build without the folder shows the lettered placeholder the app draws.
export function iconsAllowed(env: Record<string, string | undefined>): boolean {
  const on = (v: string | undefined): boolean => v !== undefined && v !== '' && v !== '0' && v.toLowerCase() !== 'false';
  return !on(env.GITHUB_ACTIONS) && !on(env.CI);
}
