// O2: weapon bases from the game data (data/game/bases.json, made by scripts/fetch-game-data.mjs) for the DPS engine.
import type { ItemBase } from '../gameDataLib';
import type { WeaponBase } from './weapon';

// The weapon base of a base name such as "Flanged Mace", or null: unknown name, no weapon numbers (the saved game data
// is older than 0.21.2), or two bases with that name whose numbers differ. Nothing is guessed.
export function weaponBaseOf(bases: ItemBase[], name: string): WeaponBase | null {
  const hits = bases.filter((b) => b.name === name && b.weapon);
  const w = hits[0]?.weapon;
  if (!w || hits.some((b) => JSON.stringify(b.weapon) !== JSON.stringify(w))) return null;
  return { physMin: w.physMin, physMax: w.physMax, attackTimeMs: w.attackTimeMs, critPct: w.critPct, ...(w.split ? { split: w.split } : {}) };
}

// Our own site's copy of the game data, fresh each time like the rule packs. Never throws: no data is an empty list.
export async function loadBases(fetchFn: typeof fetch = fetch): Promise<ItemBase[]> {
  try {
    const res = await fetchFn(`game/bases.json?ts=${Date.now()}`, { cache: 'no-store' });
    const j: unknown = res.ok ? await res.json() : null;
    const items = (j as { items?: unknown } | null)?.items;
    return Array.isArray(items) ? (items as ItemBase[]) : [];
  } catch {
    return [];
  }
}
