// Shared by the app and scripts/fetch-data.mjs. No imports: Node runs this file directly.
const BASE = 'https://poe.ninja/poe2/api/economy';
export const EXCHANGE_TYPES = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium'];
export const ITEM_TYPES = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels', 'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets'];

export type PriceKind = 'exchange' | 'item';
export interface League { id: string; name: string }
export interface PriceLine {
  id: string; name: string; category: string; detailsId: string; baseType: string; variant: string;
  value: number; volume: number | null; listings: number | null; change: number | null; spark: number[];
}
export interface PriceFile {
  schema: 1; kind: PriceKind; type: string; league: string; fetchedAt: string;
  primary: string | null; secondary: string | null; rates: Record<string, number>; lines: PriceLine[];
}
export interface IndexEntry { kind: PriceKind; type: string; file: string; count: number; ok: boolean }
export interface PriceIndex {
  schema: 1; source: 'poe.ninja'; game: 'poe2'; fetchedAt: string | null; appVersion: string;
  league: string | null; challengeLeague: boolean; leagues: League[]; files: IndexEntry[]; errors: string[];
}
interface Meta { league: string; type: string; fetchedAt: string }
type Obj = Record<string, unknown>;

const obj = (x: unknown): Obj => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : '');
const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const nums = (x: unknown): number[] => arr(x).filter((n): n is number => typeof n === 'number' && Number.isFinite(n));

export const leaguesUrl = (): string => `${BASE}/leagues`;
export const exchangeUrl = (league: string, type: string): string => `${BASE}/exchange/current/overview?league=${encodeURIComponent(league)}&type=${type}`;
export const itemUrl = (league: string, type: string): string => `${BASE}/stash/current/item/overview?league=${encodeURIComponent(league)}&type=${type}`;
export const fileNameFor = (kind: PriceKind, type: string): string => `${kind}-${type}.json`;

export function parseLeagues(raw: unknown): League[] {
  const out: League[] = [];
  for (const entry of arr(raw)) {
    const o = obj(entry);
    const id = str(o.id) || str(o.name);
    if (id) out.push({ id, name: str(o.name) || id });
  }
  return out;
}

// Challenge league = first league that is not Standard, Hardcore or a hardcore/solo/SSF copy; else Standard.
export function pickLeague(leagues: League[]): { league: string | null; challenge: boolean } {
  const challenge = leagues.find((l) => !/^(standard|hardcore)$/i.test(l.id.trim()) && !/^(hardcore|hc|ssf|solo)\b/i.test(l.id.trim()));
  if (challenge) return { league: challenge.id, challenge: true };
  const standard = leagues.find((l) => /^standard$/i.test(l.id.trim()));
  return { league: standard ? standard.id : leagues.length > 0 ? leagues[0].id : null, challenge: false };
}

function sparkOf(x: unknown): { change: number | null; spark: number[] } {
  if (Array.isArray(x)) return { change: null, spark: nums(x) };
  return { change: num(obj(x).totalChange), spark: nums(obj(x).data) };
}

export function normalizeExchange(raw: unknown, meta: Meta): PriceFile {
  const root = obj(raw);
  const core = obj(root.core);
  const info = new Map<string, Obj>();
  for (const entry of [...arr(core.items), ...arr(root.items)]) info.set(str(obj(entry).id), obj(entry));
  const rates: Record<string, number> = {};
  for (const [key, value] of Object.entries(obj(core.rates))) if (num(value) !== null) rates[key] = value as number;
  const lines: PriceLine[] = [];
  for (const entry of arr(root.lines)) {
    const o = obj(entry);
    const id = str(o.id);
    if (!id) continue;
    const known = info.get(id) ?? {};
    const sp = sparkOf(o.sparkline);
    lines.push({
      id, name: str(known.name) || id, category: str(known.category), detailsId: str(known.detailsId), baseType: '', variant: '',
      value: num(o.primaryValue) ?? 0, volume: num(o.volumePrimaryValue), listings: null, change: sp.change, spark: sp.spark,
    });
  }
  return { schema: 1, kind: 'exchange', ...meta, primary: str(core.primary) || null, secondary: str(core.secondary) || null, rates, lines };
}

export function normalizeItems(raw: unknown, meta: Meta): PriceFile {
  const lines: PriceLine[] = [];
  for (const entry of arr(obj(raw).lines)) {
    const o = obj(entry);
    const id = str(o.itemId) || str(o.id) || str(o.name);
    if (!id) continue;
    const sp = sparkOf(o.sparkLine ?? o.sparkline);
    lines.push({
      id, name: str(o.name) || id, category: str(o.category), detailsId: str(o.detailsId), baseType: str(o.baseType), variant: str(o.variant),
      value: num(o.primaryValue) ?? 0, volume: null, listings: num(o.listingCount), change: sp.change, spark: sp.spark,
    });
  }
  return { schema: 1, kind: 'item', ...meta, primary: null, secondary: null, rates: {}, lines };
}

export function parsePriceIndex(text: string): PriceIndex | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const o = obj(raw);
  if (o.schema !== 1 || (o.fetchedAt !== null && typeof o.fetchedAt !== 'string')) return null;
  const files: IndexEntry[] = [];
  for (const entry of arr(o.files)) {
    const f = obj(entry);
    const kind = f.kind === 'item' || f.kind === 'exchange' ? f.kind : null;
    if (kind && str(f.file)) files.push({ kind, type: str(f.type), file: str(f.file), count: num(f.count) ?? 0, ok: f.ok === true });
  }
  return {
    schema: 1, source: 'poe.ninja', game: 'poe2', fetchedAt: o.fetchedAt as string | null, appVersion: str(o.appVersion),
    league: typeof o.league === 'string' ? o.league : null, challengeLeague: o.challengeLeague === true,
    leagues: parseLeagues(o.leagues), files, errors: arr(o.errors).map(str).filter((e) => e !== ''),
  };
}

export function ageMinutes(fetchedAt: string | null, nowMs: number): number | null {
  const t = fetchedAt ? Date.parse(fetchedAt) : NaN;
  return Number.isNaN(t) ? null : Math.max(0, Math.round((nowMs - t) / 60000));
}

export function isDue(index: PriceIndex | null, nowMs: number, minMinutes = 55): boolean {
  const age = index ? ageMinutes(index.fetchedAt, nowMs) : null;
  return age === null || age >= minMinutes;
}

export type Freshness = 'fresh' | 'old' | 'stale';
export const freshness = (ageMin: number): Freshness => (ageMin <= 120 ? 'fresh' : ageMin <= 360 ? 'old' : 'stale');

export function describeAge(ageMin: number): string {
  if (ageMin < 2) return 'just now';
  if (ageMin < 60) return `${ageMin} minutes ago`;
  const hours = Math.floor(ageMin / 60);
  return hours < 48 ? `${hours} hour${hours === 1 ? '' : 's'} ago` : `${Math.floor(hours / 24)} days ago`;
}

export async function loadPriceIndex(fetchFn: typeof fetch = fetch): Promise<PriceIndex | null> {
  try {
    const res = await fetchFn(`prices/index.json?ts=${Date.now()}`, { cache: 'no-store' });
    return res.ok ? parsePriceIndex(await res.text()) : null;
  } catch {
    return null;
  }
}
