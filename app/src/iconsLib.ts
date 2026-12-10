// IC1: item icons saved once into the site. Shared by the app and scripts/fetch-data.mjs. No imports: Node runs this file directly.
// With --icons, on Jerry's own PC only, fetch-data.mjs downloads each new icon once from the address poe.ninja gives (GGG's web.poecdn.com), saves it as WebP under
// data/icons/items with an index.json of name to file. The app only ever loads ./icons/items/... from its own site.
export const ICON_HOST = 'https://web.poecdn.com/';
export const ICON_DIR = 'icons/items';
export interface IconRef { name: string; url: string }
export interface IconIndex { schema: 1; files: Record<string, string> }
type Obj = Record<string, unknown>;

const obj = (x: unknown): Obj => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
export const isIconFile = (f: string): boolean => /^[0-9a-f]{16}\.webp$/.test(f);
const okName = (k: string): boolean => k !== '' && k !== '__proto__' && k.length <= 80;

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
  for (const [k, v] of Object.entries(obj(obj(raw).files))) if (okName(k) && typeof v === 'string' && isIconFile(v)) files[k] = v;
  return { schema: 1, files };
}

// Add-only: every name already known stays; a name gets a new file only when a new icon was saved for it.
export function mergeIconIndex(old: IconIndex, add: Record<string, string>): IconIndex {
  const files: Record<string, string> = { ...old.files };
  for (const [k, v] of Object.entries(add)) if (okName(k) && isIconFile(v)) files[k] = v;
  const names = Object.keys(files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { schema: 1, files: Object.fromEntries(names.map((k) => [k, files[k]])) };
}

// The app's address for an item's icon, or null (the app then draws its own placeholder).
export function iconSrc(index: IconIndex | null, name: string): string | null {
  const f = index && Object.prototype.hasOwnProperty.call(index.files, name) ? index.files[name] : '';
  return f && isIconFile(f) ? `./${ICON_DIR}/${f}` : null;
}

// IC1 (personal use): icons are downloaded and shipped only on Jerry's own PC. On a CI machine (GITHUB_ACTIONS or CI set) they stay off,
// so the public GitHub Pages build never contains them. Shared versions show the lettered placeholder the app draws.
export function iconsAllowed(env: Record<string, string | undefined>): boolean {
  const on = (v: string | undefined): boolean => v !== undefined && v !== '' && v !== '0' && v.toLowerCase() !== 'false';
  return !on(env.GITHUB_ACTIONS) && !on(env.CI);
}
