// Game data helpers shared by the app and scripts/fetch-game-data.mjs. No imports: Node runs this file directly.
export const REPOE_BASE = 'https://repoe-fork.github.io/poe2/';
export const CURRENT_PATCH_URL = 'https://data.exiledata.dev/current.json';

export const baseItemsUrl = (): string => `${REPOE_BASE}base_items.json`;
export const exportVersionUrl = (): string => `${REPOE_BASE}exported-version.txt`;

// O2: what the DPS engine needs of a weapon base. critPct is in percent (RePoE gives hundredths of a percent), attackTimeMs is one base attack.
export interface BaseWeapon { physMin: number; physMax: number; attackTimeMs: number; critPct: number; range: number }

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
  uniqueOnly?: boolean; // exists only on unique items
  weapon?: BaseWeapon; // weapons only (O2); missing in game data saved before 0.21.2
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
  guard: Guard | null; // set when the newest export was refused and the last good copy kept
}

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const int = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);

// A weapon's base numbers (RePoE: damage, attack_time in ms, critical_strike_chance in hundredths of a percent), or nothing for other items.
function weaponOf(p: Obj): { weapon?: BaseWeapon } {
  const lo = int(p.physical_damage_min);
  const hi = int(p.physical_damage_max);
  const ms = int(p.attack_time);
  const crit = int(p.critical_strike_chance);
  if (lo === null || hi === null || ms === null || ms <= 0 || crit === null) return {};
  return { weapon: { physMin: lo, physMax: hi, attackTimeMs: ms, critPct: Math.round(crit) / 100, range: int(p.range) ?? 0 } };
}

// Keeps released equipment bases: one entry per id, named, no duplicates.
export function trimBases(raw: unknown): ItemBase[] {
  const out: ItemBase[] = [];
  for (const [id, entry] of Object.entries(obj(raw))) {
    const o = obj(entry);
    const name = str(o.name);
    if (o.domain !== 'item' || (o.release_state !== 'released' && o.release_state !== 'unique_only') || !name || o.item_class === 'HiddenItem') continue;
    const req = obj(o.requirements);
    out.push({
      id, name, itemClass: str(o.item_class), dropLevel: int(o.drop_level), level: int(req.level),
      str: int(req.strength) ?? 0, dex: int(req.dexterity) ?? 0, int: int(req.intelligence) ?? 0,
      uniqueOnly: o.release_state === 'unique_only', ...weaponOf(obj(o.properties)),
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

function guardOf(x: unknown): Guard | null {
  const g = obj(x);
  return typeof g.bases === 'number' ? { patch: typeof g.patch === 'string' ? g.patch : null, bases: g.bases } : null;
}

export const GUARD_DROP = 0.2;
export interface Guard { patch: string | null; bases: number }
// Why a new export must not replace the saved one (null: it may). More than 20% fewer bases, or an older patch.
export function guardReason(saved: { patch: string | null; bases: number } | null, next: Guard): string | null {
  if (!saved || saved.bases <= 0) return null;
  if (saved.patch && next.patch && comparePatch(next.patch, saved.patch) < 0) return `older patch ${next.patch}`;
  if (next.bases < saved.bases * (1 - GUARD_DROP)) return `${Math.round((1 - next.bases / saved.bases) * 100)}% fewer bases`;
  return null;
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
    currentPatchCheckedAt: s(o.currentPatchCheckedAt), counts, guard: guardOf(o.guard), errors: Array.isArray(o.errors) ? o.errors.map(str).filter((e) => e !== '') : [],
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
