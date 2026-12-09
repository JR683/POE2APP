// Price lookup and keep/sell hints for a pasted item, from this app's own saved price files.
import type { ItemRarity, ParsedItem } from './itemParser';
import { autoUnit, formatAmount, loadPriceFile, lowSupport, priceIn, unitLabel, unitsOf } from './marketLib';
import { ageMinutes, freshness, loadPriceIndex } from './pricesLib';
import type { PriceFile, PriceLine } from './pricesLib';
import type { Store } from './pobImport';

export interface PriceData {
  fetchedAt: string | null;
  primary: string | null;
  rates: Record<string, number>;
  names: PriceLine[];
  files: PriceFile[];
}
export type Verdict = 'keep' | 'sell' | 'maybe' | 'check' | 'skip';
export const VERDICT_LABEL: Record<Verdict, string> = { keep: 'Keep', sell: 'Sell', maybe: 'Maybe sell', check: 'Check first', skip: 'Probably skip' };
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

// Value steps in Exalted Orbs (or the main currency). Tune here.
export const MAYBE_FROM = 1;
export const SELL_FROM = 10;

export async function loadPriceData(need: 'item' | 'exchange', fetchFn: typeof fetch = fetch): Promise<PriceData | null> {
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
  return { fetchedAt: index.fetchedAt, primary: currency ? currency.primary : null, rates: currency ? currency.rates : {}, names: currency ? currency.lines : [], files };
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
    const unit = data.primary === 'exalted' ? undefined : unitsOf(data.primary, data.rates).find((u) => u.id === 'exalted');
    const ex = price.min * (unit ? unit.rate : 1);
    const why = [`Saved price: ${price.label}${price.stack > 1 ? ` for ${price.stack}` : ''}.`];
    if (price.matches.length > 1) why.push(`${price.matches.length} listings share this name, so the price is a range.`);
    if (price.matches.some((m) => m.low)) why.push('Few listings back this price. Check the trade site before selling.');
    if (price.ageMin !== null && freshness(price.ageMin) !== 'fresh') why.push('The saved prices are more than two hours old.');
    a = ex >= SELL_FROM ? done('sell', 'Worth selling or listing.', why) : ex >= MAYBE_FROM ? done('maybe', 'Small value: sell if you need currency or space.', why) : done('skip', 'Worth very little.', why);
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

const KEY = 'poe2app.lastItem';
export interface LastItem { schema: 1; savedAt: string; name: string; baseType: string; rarity: ItemRarity; itemLevel: number | null; verdict: Verdict; headline: string; price: string }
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
  const last: LastItem = { schema: 1, savedAt: now.toISOString(), name: item.name.slice(0, 80), baseType: (item.baseType ?? '').slice(0, 80), rarity: item.rarity, itemLevel: item.itemLevel, verdict: advice.verdict, headline: advice.headline, price: price.status === 'priced' ? price.label.slice(0, 60) : '' };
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
    return { schema: 1, savedAt: t(r.savedAt, 40), name: t(r.name, 80), baseType: t(r.baseType, 80), rarity: r.rarity as ItemRarity, itemLevel: typeof r.itemLevel === 'number' ? r.itemLevel : null, verdict: r.verdict, headline: t(r.headline, 120), price: t(r.price, 60) };
  } catch {
    return null;
  }
}
