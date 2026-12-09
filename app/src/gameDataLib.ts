// Game data helpers shared by the app and scripts/fetch-game-data.mjs. No imports: Node runs this file directly.
export const REPOE_BASE = 'https://repoe-fork.github.io/poe2/';
export const CURRENT_PATCH_URL = 'https://data.exiledata.dev/current.json';

export const baseItemsUrl = (): string => `${REPOE_BASE}base_items.json`;
export const exportVersionUrl = (): string => `${REPOE_BASE}exported-version.txt`;

export interface ItemBase {
  id: string;
  name: string;
  itemClass: string;
  dropLevel: number | null;
  level: number | null;
  str: number;
  dex: number;
  int: number;
  tags: string[];
}

export interface GameIndex {
  schema: 1;
  source: string;
  fetchedAt: string | null;
  dataPatch: string | null;
  currentPatch: string | null;
  currentPatchCheckedAt: string | null;
  counts: Record<string, number>;
  errors: string[];
}

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const int = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);

// Keeps released equipment bases: one entry per id, named, no duplicates.
export function trimBases(raw: unknown): ItemBase[] {
  const out: ItemBase[] = [];
  for (const [id, entry] of Object.entries(obj(raw))) {
    const o = obj(entry);
    const name = str(o.name);
    if (o.domain !== 'item' || o.release_state !== 'released' || !name || o.item_class === 'HiddenItem') continue;
    const req = obj(o.requirements);
    out.push({
      id, name, itemClass: str(o.item_class), dropLevel: int(o.drop_level), level: int(req.level),
      str: int(req.strength) ?? 0, dex: int(req.dexterity) ?? 0, int: int(req.intelligence) ?? 0,
      tags: Array.isArray(o.tags) ? o.tags.filter((t): t is string => typeof t === 'string' && t !== 'default') : [],
    });
  }
  return out.sort((a, b) => a.itemClass.localeCompare(b.itemClass) || (a.dropLevel ?? 0) - (b.dropLevel ?? 0) || a.name.localeCompare(b.name));
}

export function parseExportVersion(text: string): string | null {
  const m = text.trim().match(/^\d+(?:\.\d+){1,3}$/);
  return m ? m[0] : null;
}

export function parseCurrentPatch(raw: unknown): string | null {
  const p = obj(obj(raw).games).poe2;
  return typeof p === 'string' && /^\d+(?:\.\d+){1,3}$/.test(p) ? p : null;
}

export function comparePatch(a: string, b: string): number {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

export type PatchStatus = 'current' | 'older' | 'newer' | 'unknown';

export function patchStatus(dataPatch: string | null, currentPatch: string | null): PatchStatus {
  if (!dataPatch || !currentPatch) return 'unknown';
  const c = comparePatch(dataPatch, currentPatch);
  return c === 0 ? 'current' : c < 0 ? 'older' : 'newer';
}

export function parseGameIndex(text: string): GameIndex | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const o = obj(raw);
  if (o.schema !== 1) return null;
  const counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(o.counts))) if (typeof v === 'number') counts[k] = v;
  const s = (x: unknown): string | null => (typeof x === 'string' && x !== '' ? x : null);
  return {
    schema: 1, source: str(o.source), fetchedAt: s(o.fetchedAt), dataPatch: s(o.dataPatch), currentPatch: s(o.currentPatch),
    currentPatchCheckedAt: s(o.currentPatchCheckedAt), counts, errors: Array.isArray(o.errors) ? o.errors.map(str).filter((e) => e !== '') : [],
  };
}

export async function loadGameIndex(fetchFn: typeof fetch = fetch): Promise<GameIndex | null> {
  try {
    const res = await fetchFn(`game/index.json?ts=${Date.now()}`, { cache: 'no-store' });
    return res.ok ? parseGameIndex(await res.text()) : null;
  } catch {
    return null;
  }
}
