import type { PriceFile, PriceLine } from './pricesLib';

export interface Group {
  id: string;
  label: string;
  types: string[];
}

// Unknown price lists land in "other", so new lists added to the fetch script still show up.
export const GROUPS: Group[] = [
  { id: 'currency', label: 'Currency', types: ['Currency', 'Fragments', 'Essences', 'Abyss', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium'] },
  { id: 'gems', label: 'Gems', types: ['UncutGems', 'LineageSupportGems'] },
  { id: 'runes', label: 'Runes and cores', types: ['Runes', 'SoulCores', 'Idols'] },
  { id: 'uniques', label: 'Uniques', types: [] },
  { id: 'other', label: 'Other', types: [] },
];

export function groupFor(kind: string, type: string): string {
  if (kind === 'item') return 'uniques';
  const hit = GROUPS.find((g) => g.types.includes(type));
  return hit ? hit.id : 'other';
}

export interface Unit {
  id: string;
  rate: number; // how many of this unit equal one of the main currency
}

export function unitsOf(primary: string | null, rates: Record<string, number>): Unit[] {
  if (!primary) return [];
  const others = Object.entries(rates)
    .filter(([id, rate]) => id !== primary && rate > 0)
    .map(([id, rate]) => ({ id, rate }))
    .sort((a, b) => a.rate - b.rate);
  return [{ id: primary, rate: 1 }, ...others];
}

export const priceIn = (value: number, unit: Unit): number => value * unit.rate;

// The biggest unit in which the price is at least 1, else the smallest unit.
export function autoUnit(value: number, units: Unit[]): Unit | null {
  if (units.length === 0) return null;
  return units.find((u) => value * u.rate >= 1) ?? units[units.length - 1];
}

export function formatAmount(n: number): string {
  if (!Number.isFinite(n)) return '?';
  if (n >= 100) return Math.round(n).toLocaleString('en-US');
  if (n >= 10) return n.toFixed(1);
  if (n >= 1) return n.toFixed(2);
  if (n === 0) return '0';
  if (n < 0.0001) return '<0.0001';
  return Number(n.toPrecision(2)).toString();
}

export const formatCount = (n: number): string => Math.round(n).toLocaleString('en-US');

export function unitLabel(id: string, lines: PriceLine[]): string {
  const hit = lines.find((l) => l.id === id);
  return hit ? hit.name : id.charAt(0).toUpperCase() + id.slice(1);
}

export const LOW_LISTINGS = 5;
export const LOW_VOLUME = 1;

export function lowSupport(line: PriceLine): boolean {
  if (line.listings !== null) return line.listings < LOW_LISTINGS;
  return line.volume !== null && line.volume < LOW_VOLUME;
}

export type SortKey = 'value' | 'change' | 'volume' | 'name';

export function filterSort(lines: PriceLine[], query: string, sort: SortKey): PriceLine[] {
  const q = query.trim().toLowerCase();
  const out = q ? lines.filter((l) => l.name.toLowerCase().includes(q) || l.baseType.toLowerCase().includes(q)) : lines.slice();
  if (sort === 'name') return out.sort((a, b) => a.name.localeCompare(b.name));
  const key = (l: PriceLine): number | null => (sort === 'value' ? l.value : sort === 'change' ? l.change : l.volume ?? l.listings);
  return out.sort((a, b) => {
    const x = key(a);
    const y = key(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return y - x;
  });
}

export function sparkPath(data: number[], width = 60, height = 18): string {
  if (data.length < 2) return '';
  const min = Math.min(...data);
  const span = Math.max(...data) - min || 1;
  return data
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${((i / (data.length - 1)) * width).toFixed(1)} ${(height - ((v - min) / span) * height).toFixed(1)}`)
    .join(' ');
}

export function changeLabel(change: number | null): string {
  if (change === null) return '-';
  const r = Math.round(change * 10) / 10;
  return `${r > 0 ? '+' : ''}${r}%`;
}

const text = (x: unknown): string => (typeof x === 'string' ? x : '');
const maybe = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);

// Reads one saved price list (the slim files written by scripts/fetch-data.mjs).
export function parsePriceFile(source: string): PriceFile | null {
  let raw: unknown;
  try {
    raw = JSON.parse(source);
  } catch {
    return null;
  }
  const o = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (o.schema !== 1 || !Array.isArray(o.lines)) return null;
  const lines: PriceLine[] = [];
  for (const entry of o.lines as unknown[]) {
    const l = (entry !== null && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    if (typeof l.id !== 'string' || typeof l.name !== 'string' || typeof l.value !== 'number') continue;
    const spark = Array.isArray(l.spark) ? l.spark.filter((n): n is number => typeof n === 'number') : [];
    lines.push({
      id: l.id, name: l.name, category: text(l.category), detailsId: text(l.detailsId), baseType: text(l.baseType), variant: text(l.variant),
      value: l.value, volume: maybe(l.volume), listings: maybe(l.listings), change: maybe(l.change), spark,
    });
  }
  const rates: Record<string, number> = {};
  for (const [id, rate] of Object.entries((o.rates ?? {}) as Record<string, unknown>)) if (typeof rate === 'number') rates[id] = rate;
  return {
    schema: 1, kind: o.kind === 'item' ? 'item' : 'exchange', type: text(o.type), league: text(o.league), fetchedAt: text(o.fetchedAt),
    primary: typeof o.primary === 'string' ? o.primary : null, secondary: typeof o.secondary === 'string' ? o.secondary : null, rates, lines,
  };
}

export async function loadPriceFile(file: string, fetchFn: typeof fetch = fetch): Promise<PriceFile | null> {
  try {
    const res = await fetchFn(`prices/${file}?ts=${Date.now()}`, { cache: 'no-store' });
    return res.ok ? parsePriceFile(await res.text()) : null;
  } catch {
    return null;
  }
}
