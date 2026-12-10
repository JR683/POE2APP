// Loads the rule packs in data/mechanics for the app. Fetched the way game/bases.json is: a fresh copy each time,
// straight from the network (the service worker leaves /mechanics/ alone), so a pack fix needs no new release.
// Never throws: a pack that cannot be loaded becomes a plain-words error and the others still load.
import { loadPack } from './pack';
import type { MechanicsPack } from './types';

export const PACK_DIR = 'mechanics/';
export const PACK_INDEX = 'index.json';
export interface PackChoice { id: string; file: string; label: string; isDefault: boolean }
export interface LoadedPack extends PackChoice { patch: string; pack: MechanicsPack }
export interface PackSet { packs: LoadedPack[]; errors: string[] }
export type FetchLike = (url: string, init?: { cache?: 'no-store' }) => Promise<{ ok: boolean; status?: number; json: () => Promise<unknown> }>;

const FILE = /^[\w.-]+\.json$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

// Checks mechanics/index.json: a list of packs with an id, a plain file name and a label; the first one marked default wins.
export function checkIndex(raw: unknown): { choices: PackChoice[]; errors: string[] } {
  const errors: string[] = [];
  if (!isObj(raw) || raw.schema !== 1 || !Array.isArray(raw.packs) || raw.packs.length === 0) return { choices: [], errors: ['The pack list (mechanics/index.json) is missing or not in the expected form.'] };
  const choices: PackChoice[] = [];
  raw.packs.forEach((p: unknown, i: number) => {
    const o = isObj(p) ? p : {};
    const ok = typeof o.id === 'string' && /^poe2-[\w.-]+$/.test(o.id) && typeof o.file === 'string' && FILE.test(o.file) && o.file !== PACK_INDEX && typeof o.label === 'string' && o.label !== '';
    if (!ok) errors.push(`Pack ${i + 1} in the pack list needs an id like poe2-<name>, a plain .json file name and a label.`);
    else if (choices.some((c) => c.id === o.id)) errors.push(`The pack list names ${String(o.id)} twice.`);
    else choices.push({ id: o.id as string, file: o.file as string, label: o.label as string, isDefault: o.default === true });
  });
  const first = choices.findIndex((c) => c.isDefault);
  choices.forEach((c, i) => (c.isDefault = i === (first < 0 ? 0 : first)));
  return { choices, errors };
}

export async function loadPacks(fetchFn: FetchLike = (u, i) => fetch(u, i), now: () => number = Date.now): Promise<PackSet> {
  const get = async (name: string): Promise<unknown> => {
    const r = await fetchFn(`${PACK_DIR}${name}?ts=${now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${name} could not be loaded (status ${r.status ?? 'unknown'})`);
    return r.json();
  };
  let index: ReturnType<typeof checkIndex>;
  try {
    index = checkIndex(await get(PACK_INDEX));
  } catch (e) {
    return { packs: [], errors: [`The list of rule packs could not be read: ${e instanceof Error ? e.message : 'unknown problem'}`] };
  }
  const errors = [...index.errors];
  const packs: LoadedPack[] = [];
  for (const c of index.choices) {
    try {
      const pack = loadPack(await get(c.file));
      if (pack.id !== c.id) throw new Error(`it holds ${pack.id}, not ${c.id}`);
      packs.push({ ...c, patch: pack.patch, pack });
    } catch (e) {
      errors.push(`Rule pack "${c.label}" was not used: ${e instanceof Error ? e.message : 'unknown problem'}`);
    }
  }
  return { packs, errors };
}

export const defaultPack = (set: PackSet): LoadedPack | null => set.packs.find((p) => p.isDefault) ?? set.packs[0] ?? null;
