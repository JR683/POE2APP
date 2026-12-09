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
export interface IndexEntry { kind: PriceKind; type: string; file: string; count: number; ok: boolean; thin: boolean; fetchedAt: string | null }
export interface PriceIndex {
  schema: 1; source: 'poe.ninja'; game: 'poe2'; fetchedAt: string | null; appVersion: string;
  league: string | null; challengeLeague: boolean; leagues: League[]; files: IndexEntry[]; errors: string[];
  leagueNote: string; thin: boolean; thinReason: string;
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

// League choice (LAUNCH-1). Never tied to a league name. Hardcore, HC, SSF, solo, self-found and Ruthless copies are never chosen, wherever the word sits.
const VARIANT_LEAGUE = /hard\s*-?core|\bhc(ssf)?\b|\bssf\b|\bsolo\b|self[\s-]*found|ruthless/i;
const STANDARD_LEAGUE = /\bstandard\b/i;
// Early Access and event leagues lose to a normal challenge league but can still win if alone.
const OLD_OR_EVENT_LEAGUE = /early\s*access|\bea\b|\bevent\b|\brace\b|tournament|weekly|\bdemo\b|playtest/i;

export const isVariantLeague = (id: string): boolean => VARIANT_LEAGUE.test(id);
export const isOldOrEventLeague = (id: string): boolean => OLD_OR_EVENT_LEAGUE.test(id);

// Higher is better. poe.ninja lists the current league first, so earlier entries score a little higher.
export function leagueScore(id: string, position: number): number {
  const name = id.trim();
  if (!name || isVariantLeague(name) || STANDARD_LEAGUE.test(name)) return -Infinity;
  return 100 - (isOldOrEventLeague(name) ? 60 : 0) - position * 5 - Math.min(name.length, 40) * 0.25;
}

export function bestChallengeLeague(leagues: League[]): League | undefined {
  let best: League | undefined;
  let bestScore = -Infinity;
  for (let i = 0; i < leagues.length; i++) {
    const score = leagueScore(leagues[i].id, i);
    if (score > bestScore) {
      best = leagues[i];
      bestScore = score;
    }
  }
  return best;
}

export const firstUsableLeague = (leagues: League[]): string | null => leagues.find((l) => !isVariantLeague(l.id))?.id ?? null;

// One plain sentence for index.json (leagueNote) and the log.
export function explainLeaguePick(leagues: League[], picked: { league: string | null; challenge: boolean }): string {
  if (!picked.league) return "No usable league was found in poe.ninja's list.";
  const skipped = leagues.filter((l) => isVariantLeague(l.id)).map((l) => l.id);
  const tail = skipped.length > 0 ? ` Skipped hardcore, HC, SSF, solo and Ruthless copies: ${skipped.join(', ')}.` : '';
  if (!picked.challenge) return `No challenge league found among ${leagues.length} listed, so ${picked.league} prices are used.${tail}`;
  const early = isOldOrEventLeague(picked.league) ? ' It looks like an Early Access or event league: check the league list on poe.ninja.' : '';
  return `Using the challenge league ${picked.league}.${early}${tail}`;
}

// Thin lists: a list under THIN_LIST_MIN prices is thin. The league is settling when Currency is missing or under THIN_CURRENCY_MIN,
// or half of the currency-style lists are thin (empty unique lists do not count).
export const THIN_LIST_MIN = 5;
export const THIN_CURRENCY_MIN = 25;
export function markThin(files: { kind: string; type: string; count: number; ok: boolean; thin?: boolean }[]): { thin: boolean; reason: string } {
  for (const f of files) f.thin = f.ok && f.count < THIN_LIST_MIN;
  const exchange = files.filter((f) => f.kind === 'exchange' && f.ok);
  const currency = exchange.find((f) => f.type === 'Currency');
  if (!currency) return { thin: true, reason: 'The Currency list is missing.' };
  if (currency.count < THIN_CURRENCY_MIN) return { thin: true, reason: `Only ${currency.count} currency prices are listed so far.` };
  const few = exchange.filter((f) => f.thin).length;
  if (few * 2 >= exchange.length) return { thin: true, reason: `${few} of ${exchange.length} currency-style lists have fewer than ${THIN_LIST_MIN} prices.` };
  return { thin: false, reason: '' };
}

export const thinFields = (files: Parameters<typeof markThin>[0]) => {
  const t = markThin(files);
  return { thin: t.thin, thinReason: t.reason };
};

// Challenge league = best-scoring league (see leagueScore); else Standard.
export function pickLeague(leagues: League[]): { league: string | null; challenge: boolean } {
  const challenge = bestChallengeLeague(leagues);
  if (challenge) return { league: challenge.id, challenge: true };
  const standard = leagues.find((l) => /^standard$/i.test(l.id.trim()));
  return { league: standard ? standard.id : firstUsableLeague(leagues), challenge: false };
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
    if (kind && str(f.file)) files.push({ kind, type: str(f.type), file: str(f.file), count: num(f.count) ?? 0, ok: f.ok === true, thin: f.thin === true, fetchedAt: str(f.fetchedAt) || null });
  }
  return {
    schema: 1, source: 'poe.ninja', game: 'poe2', fetchedAt: o.fetchedAt as string | null, appVersion: str(o.appVersion),
    league: typeof o.league === 'string' ? o.league : null, challengeLeague: o.challengeLeague === true, leagueNote: str(o.leagueNote), thin: o.thin === true, thinReason: str(o.thinReason),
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

// When the oldest usable list was really fetched (a kept copy of a failing list is older than the index time). No per-list time: use the index time.
export function dataFetchedAt(index: PriceIndex): string | null {
  let oldest: string | null = null;
  for (const f of index.files) {
    if (!f.ok || f.count <= 0) continue;
    const at = f.fetchedAt || index.fetchedAt;
    if (!at) return null;
    if (oldest === null || Date.parse(at) < Date.parse(oldest)) oldest = at;
  }
  return oldest;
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
