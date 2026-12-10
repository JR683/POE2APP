// Price lookup and keep/sell hints for a pasted item, from this app's own saved price files.
import type { ItemRarity, ParsedItem } from './itemParser';
import { autoUnit, formatAmount, loadPriceFile, lowSupport, priceIn, unitLabel, unitsOf } from './marketLib';
import { priceFetch } from './priceSource';
import { ageMinutes, dataFetchedAt, freshness, loadPriceIndex } from './pricesLib';
import type { PriceFile, PriceLine } from './pricesLib';
import type { Store } from './pobImport';

export interface PriceData {
  fetchedAt: string | null;
  primary: string | null;
  rates: Record<string, number>;
  names: PriceLine[];
  settling?: boolean;
  files: PriceFile[];
}
export type Verdict = 'keep' | 'sell' | 'maybe' | 'check' | 'skip' | 'cannot';
export const VERDICT_LABEL: Record<Verdict, string> = { keep: 'Keep', sell: 'Sell', maybe: 'Maybe sell', check: 'Check first', skip: 'Probably skip', cannot: "Can't judge" };
export interface PriceMatch { name: string; variant: string; value: number; text: string; low: boolean }
export interface PriceResult {
  status: 'priced' | 'unlisted' | 'no-data' | 'none';
  matches: PriceMatch[];
  stack: number;
  min: number;
  max: number;
  label: string;
  ageMin: number | null;
}
export interface Advice { verdict: Verdict; headline: string; reasons: string[] }

// Value steps are fractions of one Divine, so they follow the economy (new league or Standard).
export const MAYBE_FROM_DIVINE = 0.01;
export const SELL_FROM_DIVINE = 0.1;

export interface ValueScale { exPerPrimary: number; exPerDivine: number }
const usable = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

// Exalted per price unit and per Divine, from the saved rates. Null when a rate is missing: never guess (never treat Divine as Exalted).
export function judgeScale(data: PriceData): ValueScale | null {
  const primary = data.primary;
  if (!primary) return null;
  const ex = primary === 'exalted' ? 1 : data.rates.exalted;
  const div = primary === 'divine' ? 1 : data.rates.divine;
  if (!usable(ex) || !usable(div)) return null;
  return { exPerPrimary: ex, exPerDivine: ex / div };
}
// The old fixed steps (1 and 10 Exalted) are gone: see MAYBE_FROM_DIVINE and SELL_FROM_DIVINE above.
// Verdict steps: see judgeScale above.

export async function loadPriceData(need: 'item' | 'exchange', fetchFn: typeof fetch = priceFetch): Promise<PriceData | null> {
  const index = await loadPriceIndex(fetchFn);
  if (!index) return null;
  const ok = index.files.filter((f) => f.ok);
  const cur = ok.find((f) => f.kind === 'exchange' && f.type === 'Currency');
  const wanted = ok.filter((f) => f.kind === need);
  const toLoad = cur && !wanted.includes(cur) ? [...wanted, cur] : wanted;
  const loaded = (await Promise.all(toLoad.map((f) => loadPriceFile(f.file, fetchFn)))).filter((f): f is PriceFile => f !== null);
  const currency = loaded.find((f) => f.kind === 'exchange' && f.type === 'Currency');
  const files = loaded.filter((f) => f.kind === need);
  if (files.length === 0) return null;
  return { fetchedAt: dataFetchedAt(index), primary: currency ? currency.primary : null, rates: currency ? currency.rates : {}, names: currency ? currency.lines : [], files, settling: index.thin };
}

export function needKind(item: ParsedItem): 'item' | 'exchange' | null {
  if (item.rarity === 'rare' || item.rarity === 'magic' || !item.name) return null;
  return item.rarity === 'unique' ? 'item' : 'exchange';
}

export function formatValue(value: number, data: PriceData): string {
  const unit = autoUnit(value, unitsOf(data.primary, data.rates));
  return unit ? `${formatAmount(priceIn(value, unit))} ${unitLabel(unit.id, data.names)}` : formatAmount(value);
}

export function priceLookup(item: ParsedItem, data: PriceData | null, nowMs: number = Date.now()): PriceResult {
  const none: PriceResult = { status: 'none', matches: [], stack: 1, min: 0, max: 0, label: '', ageMin: null };
  if (!needKind(item)) return none;
  if (!data) return { ...none, status: 'no-data' };
  const stack = Number(/^(\d+)/.exec(item.properties.find((p) => p.name === 'Stack Size')?.value ?? '')?.[1] ?? 1) || 1;
  const name = item.name.toLowerCase();
  const matches: PriceMatch[] = data.files
    .flatMap((f) => f.lines)
    .filter((l) => l.name.toLowerCase() === name)
    .map((l) => ({ name: l.name, variant: l.variant, value: l.value, text: formatValue(l.value * stack, data), low: lowSupport(l) }));
  const ageMin = ageMinutes(data.fetchedAt, nowMs);
  if (matches.length === 0) return { ...none, status: 'unlisted', stack, ageMin };
  const values = matches.map((m) => m.value * stack);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const label = min === max ? formatValue(min, data) : `${formatValue(min, data)} to ${formatValue(max, data)}`;
  return { status: 'priced', matches, stack, min, max, label, ageMin };
}

export function modScore(item: ParsedItem): { total: number; tiered: number; top: number; rollAverage: number | null } {
  const mods = item.mods.filter((m) => m.kind !== 'implicit' && m.kind !== 'rune' && m.kind !== 'enchant');
  const rolls = mods.filter((m) => m.roll !== null).map((m) => m.roll as number);
  const tiers = mods.filter((m) => m.tier !== null);
  return {
    total: mods.length,
    tiered: tiers.length,
    top: tiers.filter((m) => (m.tier as number) <= 2).length,
    rollAverage: rolls.length ? Math.round((rolls.reduce((a, b) => a + b, 0) / rolls.length) * 100) / 100 : null,
  };
}

const done = (verdict: Verdict, headline: string, reasons: string[]): Advice => ({ verdict, headline, reasons });

export function adviceFor(item: ParsedItem, price: PriceResult, data: PriceData | null): Advice {
  const notes: string[] = [];
  if (item.corrupted) notes.push('Corrupted: it cannot be changed or crafted further.');
  if (item.mirrored) notes.push('Mirrored copy: it cannot be modified.');
  if (item.fractured) notes.push('It has a fractured modifier that stays on the item.');
  let a: Advice;
  if (price.status === 'priced' && data) {
    const scale = judgeScale(data);
    const ex = scale ? price.min * scale.exPerPrimary : 0;
    const why = [`Saved price: ${price.label}${price.stack > 1 ? ` for ${price.stack}` : ''}.`];
    if (price.matches.length > 1) why.push(`${price.matches.length} listings share this name, so the price is a range.`);
    if (price.matches.some((m) => m.low)) why.push('Few listings back this price. Check the trade site before selling.');
    if (price.ageMin !== null && freshness(price.ageMin) !== 'fresh') why.push('The saved prices are more than two hours old.');
    if (!scale) {
      why.push('The saved prices have no usable Divine or Exalted rate, so this price cannot be turned into a value. Check the trade site.');
      a = done('cannot', 'Cannot judge the value. Check the trade site.', why);
    } else {
      const sellAt = scale.exPerDivine * SELL_FROM_DIVINE;
      const maybeAt = scale.exPerDivine * MAYBE_FROM_DIVINE;
      a = ex >= sellAt ? done('sell', 'Worth selling or listing.', why) : ex >= maybeAt ? done('maybe', 'Small value: sell if you need currency or space.', why) : done('skip', 'Worth very little.', why);
      if (data.settling && (a.verdict === 'sell' || a.verdict === 'skip')) {
        why.push('Prices for this league are still settling (few items are listed yet), so a Sell or Probably skip call would be a guess.');
        a = done('check', 'Prices are still settling: check the trade site before deciding.', why);
      }
    }
    if (price.matches.some((m) => m.low) && a.verdict === 'sell') a = { ...a, verdict: 'check', headline: 'Looks valuable, but check the trade site first.' };
  } else if (item.rarity === 'unique' || needKind(item)) {
    const why = [price.status === 'no-data' ? 'No saved price data yet. Prices appear after the price fetch has run.' : price.status === 'none' ? 'This item has no name to look up (it may be unidentified).' : 'This name is not in the saved price lists.'];
    a = done('check', 'No price found. Check the trade site.', why);
  } else if (item.rarity === 'rare') {
    const s = modScore(item);
    const why: string[] = [];
    if (!item.advanced || s.tiered === 0) {
      why.push('A plain copy has no tiers. Copy with Ctrl+Alt+C for a tier score.');
      a = done('check', 'Cannot score this rare without tiers.', why);
    } else {
      why.push(`${s.top} of ${s.tiered} tiered modifiers are Tier 1 or 2.`);
      if (s.rollAverage !== null) why.push(`The average roll is ${Math.round(s.rollAverage * 100)}% of the possible range.`);
      const strong = s.top >= 3 || (s.top >= 2 && (s.rollAverage ?? 0) >= 0.7);
      const weak = s.top === 0 && (s.rollAverage ?? 0) < 0.5;
      if (item.affixes && (item.affixes.prefix < 3 || item.affixes.suffix < 3)) why.push(`Open slots (prefixes ${item.affixes.prefix} of 3, suffixes ${item.affixes.suffix} of 3): it can be crafted on.`);
      a = strong ? done('keep', 'Strong rare: keep it, or list it after a trade check.', why) : weak ? done('skip', 'Weak rare: likely not worth selling.', why) : done('check', 'Mixed rare: compare with similar items on the trade site.', why);
    }
    why.push('Rares have no fixed price, so no number is shown.');
  } else a = done('skip', 'Low value.', ['Magic and normal items rarely sell. Keep one only if it fits your build or as a crafting base.']);
  return { ...a, reasons: [...a.reasons, ...notes] };
}

// P11c: a short fingerprint of a paste (name, base, item level and every mod line), so the Dashboard pairs the price and build verdicts of the same item.
export function itemKey(item: ParsedItem): string {
  let h = 2166136261;
  for (const c of [item.name, item.baseType ?? '', String(item.itemLevel ?? ''), ...item.mods.map((m) => m.text)].join('\n')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h.toString(16).padStart(8, '0');
}

const KEY = 'poe2app.lastItem';
export interface LastItem { schema: 1; savedAt: string; name: string; baseType: string; rarity: ItemRarity; itemLevel: number | null; verdict: Verdict; headline: string; price: string; key?: string }
const RARITIES: ItemRarity[] = ['normal', 'magic', 'rare', 'unique', 'currency', 'gem', 'unknown'];

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function saveLastItem(item: ParsedItem, price: PriceResult, advice: Advice, store: Store | null = browserStore(), now: Date = new Date()): boolean {
  if (!store) return false;
  const last: LastItem = { schema: 1, savedAt: now.toISOString(), name: item.name.slice(0, 80), baseType: (item.baseType ?? '').slice(0, 80), rarity: item.rarity, itemLevel: item.itemLevel, verdict: advice.verdict, headline: advice.headline, price: price.status === 'priced' ? price.label.slice(0, 60) : '', key: itemKey(item) };
  try {
    store.setItem(KEY, JSON.stringify(last));
    return true;
  } catch {
    return false;
  }
}

export function loadLastItem(store: Store | null = browserStore()): LastItem | null {
  if (!store) return null;
  try {
    const r = JSON.parse(store.getItem(KEY) ?? 'null') as Partial<LastItem> | null;
    if (!r || r.schema !== 1 || typeof r.name !== 'string' || !RARITIES.includes(r.rarity as ItemRarity) || !(r.verdict && r.verdict in VERDICT_LABEL)) return null;
    const t = (v: unknown, n: number): string => (typeof v === 'string' ? v.slice(0, n) : '');
    return { schema: 1, savedAt: t(r.savedAt, 40), name: t(r.name, 80), baseType: t(r.baseType, 80), rarity: r.rarity as ItemRarity, itemLevel: typeof r.itemLevel === 'number' ? r.itemLevel : null, verdict: r.verdict, headline: t(r.headline, 120), price: t(r.price, 60), ...(typeof r.key === 'string' ? { key: r.key.slice(0, 16) } : {}) };
  } catch {
    return null;
  }
}
