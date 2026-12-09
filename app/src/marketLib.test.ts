import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarketTable } from './MarketView';
import { autoUnit, changeLabel, filterSort, formatAmount, groupFor, loadPriceFile, lowSupport, parsePriceFile, priceIn, sparkPath, unitLabel, unitsOf } from './marketLib';
import type { PriceLine } from './pricesLib';

const line = (id: string, name: string, value: number, extra: Partial<PriceLine> = {}): PriceLine => ({
  id, name, category: '', detailsId: '', baseType: '', variant: '', value, volume: null, listings: null, change: null, spark: [], ...extra,
});
const UNITS = unitsOf('divine', { exalted: 1178, chaos: 5.93, divine: 1 });

describe('units and formatting', () => {
  it('orders units from the main currency to the smallest', () => {
    expect(UNITS.map((u) => u.id)).toEqual(['divine', 'chaos', 'exalted']);
    expect(unitsOf(null, { chaos: 5 })).toEqual([]);
    expect(priceIn(0.5, UNITS[1])).toBeCloseTo(2.965);
  });

  it('picks the biggest unit where the price is at least 1', () => {
    expect(autoUnit(2, UNITS)?.id).toBe('divine');
    expect(autoUnit(0.5, UNITS)?.id).toBe('chaos');
    expect(autoUnit(0.0009, UNITS)?.id).toBe('exalted');
    expect(autoUnit(0.0000001, UNITS)?.id).toBe('exalted');
    expect(autoUnit(1, [])).toBeNull();
  });

  it('formats amounts, changes and names', () => {
    expect([formatAmount(1234.6), formatAmount(12.34), formatAmount(1.234), formatAmount(0.0042), formatAmount(0), formatAmount(0.00001)]).toEqual(['1,235', '12.3', '1.23', '0.0042', '0', '<0.0001']);
    expect([changeLabel(3.24), changeLabel(-93.43), changeLabel(null)]).toEqual(['+3.2%', '-93.4%', '-']);
    expect(unitLabel('divine', [line('divine', 'Divine Orb', 1)])).toBe('Divine Orb');
    expect(unitLabel('chaos', [])).toBe('Chaos');
  });
});

describe('groups, search and sorting', () => {
  it('groups known lists and puts new ones in other', () => {
    expect([groupFor('exchange', 'Currency'), groupFor('exchange', 'Runes'), groupFor('item', 'UniqueBows'), groupFor('exchange', 'BrandNewList')]).toEqual(['currency', 'runes', 'uniques', 'other']);
  });

  it('searches names and base types, and sorts with missing values last', () => {
    const lines = [line('a', 'Beta', 2, { change: -5, baseType: 'Thicket Bow' }), line('b', 'Alpha', 9, { change: null }), line('c', 'Gamma', 5, { change: 7 })];
    expect(filterSort(lines, '', 'value').map((l) => l.id)).toEqual(['b', 'c', 'a']);
    expect(filterSort(lines, '', 'change').map((l) => l.id)).toEqual(['c', 'a', 'b']);
    expect(filterSort(lines, '', 'name').map((l) => l.id)).toEqual(['b', 'a', 'c']);
    expect(filterSort(lines, 'bow', 'value').map((l) => l.id)).toEqual(['a']);
  });

  it('warns about thin markets', () => {
    expect(lowSupport(line('a', 'A', 1, { listings: 2 }))).toBe(true);
    expect(lowSupport(line('a', 'A', 1, { listings: 50 }))).toBe(false);
    expect(lowSupport(line('a', 'A', 1, { volume: 0.2 }))).toBe(true);
    expect(lowSupport(line('a', 'A', 1))).toBe(false);
  });

  it('draws a trend path only when there are two points', () => {
    expect(sparkPath([1])).toBe('');
    expect(sparkPath([0, 10], 60, 18)).toBe('M0.0 18.0 L60.0 0.0');
  });
});

describe('saved price files and the table', () => {
  const file = { schema: 1, kind: 'item', type: 'UniqueWeapons', league: 'Standard', fetchedAt: 't', primary: null, rates: {}, lines: [{ id: 'x', name: 'Example Bow', value: 3, listings: 2, baseType: 'Thicket Bow', spark: [1, 2, 3] }, { id: 5 }] };

  it('reads a good file, skips bad lines and rejects junk', async () => {
    const parsed = parsePriceFile(JSON.stringify(file));
    expect(parsed?.lines).toHaveLength(1);
    expect(parsed?.lines[0]).toMatchObject({ name: 'Example Bow', listings: 2, change: null });
    expect(parsePriceFile('nope')).toBeNull();
    expect(parsePriceFile('{"schema":1}')).toBeNull();
    expect((await loadPriceFile('x.json', (async () => new Response(JSON.stringify(file))) as typeof fetch))?.type).toBe('UniqueWeapons');
    expect(await loadPriceFile('x.json', (async () => new Response('no', { status: 404 })) as typeof fetch)).toBeNull();
  });

  it('renders rows with a price in the best unit and a few-trades warning', () => {
    const lines = [line('alch', 'Orb of Alchemy', 0.0009849, { volume: 0.4, change: -3.2, spark: [1, 2, 1] })];
    const html = renderToStaticMarkup(createElement(MarketTable, { lines, kind: 'exchange', units: UNITS, unitId: 'auto', names: [line('exalted', 'Exalted Orb', 0.001)] }));
    expect(html).toContain('Orb of Alchemy');
    expect(html).toContain('1.16 Exalted Orb');
    expect(html).toContain('Few trades');
    expect(html).toContain('-3.2%');
  });
});
