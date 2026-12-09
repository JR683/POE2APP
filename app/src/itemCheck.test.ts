import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdviceView } from './ItemAdvice';
import { LastItemBody } from './LastItem';
import { adviceFor, loadLastItem, loadPriceData, modScore, priceLookup, saveLastItem } from './itemCheck';
import type { PriceData } from './itemCheck';
import { parseItem } from './itemParser';
import type { PriceFile, PriceLine } from './pricesLib';

const line = (name: string, value: number, extra: Partial<PriceLine> = {}): PriceLine => ({ id: name, name, category: '', detailsId: '', baseType: '', variant: '', value, volume: null, listings: 40, change: null, spark: [], ...extra });
const file = (kind: 'exchange' | 'item', type: string, lines: PriceLine[]): PriceFile => ({ schema: 1, kind, type, league: 'Test', fetchedAt: '2026-12-08T12:00:00Z', primary: kind === 'exchange' ? 'exalted' : null, secondary: null, rates: kind === 'exchange' ? { divine: 0.01 } : {}, lines });
const NOW = Date.parse('2026-12-08T12:30:00Z');
const memStore = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const data = (kind: 'exchange' | 'item', lines: PriceLine[]): PriceData => ({
  fetchedAt: '2026-12-08T12:00:00Z', primary: 'exalted', rates: { divine: 0.01 }, names: [line('divine', 100, { name: 'Divine Orb' })], files: [file(kind, 'X', lines)],
});
const UNIQUE = 'Item Class: Rings\nRarity: Unique\nQuiet Drift\nSapphire Ring\n--------\n+30 to maximum Mana';
const RARE = (mods: string) => `Item Class: Rings\nRarity: Rare\nGloom Loop\nRuby Ring\n--------\nItem Level: 80\n--------\n${mods}`;
const T = (n: number, name: string, text: string) => `{ Prefix Modifier "${name}" (Tier: ${n}) \u2014 Life }\n${text}`;

describe('price lookup and advice', () => {
  it('prices a unique by name, with a range for variants', () => {
    const d = data('item', [line('Quiet Drift', 30, { variant: 'A' }), line('Quiet Drift', 60, { variant: 'B' }), line('Other Ring', 5)]);
    const p = priceLookup(parseItem(UNIQUE), d, NOW);
    expect(p.status).toBe('priced');
    expect(p.matches.map((m) => m.variant)).toEqual(['A', 'B']);
    expect(p.label).toBe('30.0 Exalted to 60.0 Exalted');
    expect(p.ageMin).toBe(30);
    const a = adviceFor(parseItem(UNIQUE), p, d);
    expect(a.verdict).toBe('sell');
    const low = priceLookup(parseItem(UNIQUE), data('item', [line('Quiet Drift', 30, { listings: 2 })]), NOW);
    expect(adviceFor(parseItem(UNIQUE), low, d).verdict).toBe('check');
  });

  it('multiplies a stack and handles missing prices', () => {
    const orb = 'Item Class: Stackable Currency\nRarity: Currency\nChaos Orb\n--------\nStack Size: 3/20';
    const d = data('exchange', [line('Chaos Orb', 0.2)]);
    const p = priceLookup(parseItem(orb), d, NOW);
    expect(p.stack).toBe(3);
    expect(p.min).toBeCloseTo(0.6);
    expect(adviceFor(parseItem(orb), p, d).verdict).toBe('skip');
    const miss = priceLookup(parseItem(orb), data('exchange', [line('Other', 1)]), NOW);
    expect(miss.status).toBe('unlisted');
    const none = priceLookup(parseItem(orb), null, NOW);
    expect(none.status).toBe('no-data');
    expect([adviceFor(parseItem(orb), miss, d).verdict, adviceFor(parseItem(orb), none, null).reasons[0]]).toEqual(['check', 'No saved price data yet. Prices appear after the price fetch has run.']);
  });

  it('scores rares from tiers and rolls', () => {
    const strong = parseItem(RARE([T(1, 'A', '90(80-100)% increased Life'), T(2, 'B', '40(30-50) to maximum Life'), T(1, 'C', '20(10-30) to Armour')].join('\n')));
    expect(modScore(strong)).toEqual({ total: 3, tiered: 3, top: 3, rollAverage: 0.5 });
    expect(adviceFor(strong, priceLookup(strong, null), null).verdict).toBe('keep');
    const weak = parseItem(RARE([T(5, 'A', '81(80-100)% increased Life'), T(6, 'B', '31(30-50) to maximum Life')].join('\n')));
    expect(adviceFor(weak, priceLookup(weak, null), null).verdict).toBe('skip');
    const plain = parseItem(RARE('+45 to maximum Life\n12% increased Rarity of Items found'));
    const a = adviceFor(plain, priceLookup(plain, null), null);
    expect(a.verdict).toBe('check');
    expect(a.reasons.join(' ')).toContain('Ctrl+Alt+C');
  });

  it('keeps the last item in a store', () => {
    const store = memStore();
    const item = parseItem(UNIQUE);
    const d = data('item', [line('Quiet Drift', 30)]);
    const p = priceLookup(item, d, NOW);
    expect(saveLastItem(item, p, adviceFor(item, p, d), store, new Date(NOW))).toBe(true);
    expect(loadLastItem(store)).toMatchObject({ name: 'Quiet Drift', rarity: 'unique', verdict: 'sell', price: '30.0 Exalted' });
    store.m.set('poe2app.lastItem', JSON.stringify({ schema: 1, name: 'x', rarity: 'bogus', verdict: 'sell' }));
    expect(loadLastItem(store)).toBeNull();
  });

  it('loads only the price files it needs', async () => {
    const files: Record<string, unknown> = {
      'prices/index.json': { schema: 1, fetchedAt: '2026-12-08T12:00:00Z', files: [{ kind: 'exchange', type: 'Currency', file: 'exchange-Currency.json', ok: true }, { kind: 'item', type: 'UniqueArmours', file: 'item-UniqueArmours.json', ok: true }, { kind: 'item', type: 'UniqueFlasks', file: 'item-UniqueFlasks.json', ok: false }] },
      'prices/exchange-Currency.json': file('exchange', 'Currency', [line('divine', 100)]),
      'prices/item-UniqueArmours.json': file('item', 'UniqueArmours', [line('Quiet Drift', 3)]),
    };
    const asked: string[] = [];
    const fake = (async (url: string) => {
      const key = url.split('?')[0];
      asked.push(key);
      return key in files ? new Response(JSON.stringify(files[key])) : new Response('', { status: 404 });
    }) as unknown as typeof fetch;
    const got = await loadPriceData('item', fake);
    expect(got?.primary).toBe('exalted');
    expect(got?.files.map((f) => f.type)).toEqual(['UniqueArmours']);
    expect(asked.sort()).toEqual(['prices/exchange-Currency.json', 'prices/index.json', 'prices/item-UniqueArmours.json']);
  });

  it('renders the advice and dashboard cards', () => {
    const item = parseItem(UNIQUE);
    const d = data('item', [line('Quiet Drift', 30)]);
    const p = priceLookup(item, d, NOW);
    const html = renderToStaticMarkup(createElement(AdviceView, { item, price: p, advice: adviceFor(item, p, d) }));
    expect(html).toContain('Sell');
    expect(html).toContain('30.0 Exalted');
    expect(html).toContain('pathofexile.com/trade2');
    const store = memStore();
    saveLastItem(item, p, adviceFor(item, p, d), store);
    const card = renderToStaticMarkup(createElement(LastItemBody, { last: loadLastItem(store), onNavigate: () => undefined }));
    expect(card).toContain('Quiet Drift');
    expect(card).toContain('rarity-unique');
    expect(renderToStaticMarkup(createElement(LastItemBody, { last: null, onNavigate: () => undefined }))).toContain('Paste an item');
  });
});
