// Item value thresholds relative to the Divine, the "can't judge" case and "prices settling".
import { describe, expect, it } from 'vitest';
import { VERDICT_LABEL, adviceFor, judgeScale, loadPriceData, priceLookup } from './itemCheck';
import type { PriceData } from './itemCheck';
import { parseItem } from './itemParser';
import type { PriceFile, PriceLine } from './pricesLib';

const NOW = Date.parse('2026-12-11T20:30:00Z');
const line = (value: number, extra: Partial<PriceLine> = {}): PriceLine => ({ id: 'q', name: 'Quiet Drift', category: '', detailsId: '', baseType: '', variant: '', value, volume: null, listings: 40, change: null, spark: [], ...extra });
const file = (lines: PriceLine[]): PriceFile => ({ schema: 1, kind: 'item', type: 'UniqueArmours', league: 'Test', fetchedAt: '2026-12-11T20:00:00Z', primary: null, secondary: null, rates: {}, lines });
const make = (primary: string | null, rates: Record<string, number>, value: number, settling?: boolean, extra: Partial<PriceLine> = {}): PriceData => ({ fetchedAt: '2026-12-11T20:00:00Z', primary, rates, names: [], files: [file([line(value, extra)])], settling });
const ITEM = 'Item Class: Rings\nRarity: Unique\nQuiet Drift\nSapphire Ring\n--------\n+30 to maximum Mana';
const advice = (data: PriceData) => adviceFor(parseItem(ITEM), priceLookup(parseItem(ITEM), data, NOW), data);
const DIV = { exalted: 1011, chaos: 6.04 };

describe('value scale', () => {
  it('reads the Exalted value of a Divine from the current rates', () => {
    expect(judgeScale(make('divine', DIV, 1))).toEqual({ exPerPrimary: 1011, exPerDivine: 1011 });
    expect(judgeScale(make('exalted', { divine: 0.01 }, 1))).toEqual({ exPerPrimary: 1, exPerDivine: 100 });
    expect(judgeScale(make('chaos', { divine: 0.1, exalted: 2 }, 1))).toEqual({ exPerPrimary: 2, exPerDivine: 20 });
  });

  it('gives no scale when the Divine or Exalted rate is missing or unusable', () => {
    for (const [primary, rates] of [['divine', { chaos: 6 }], ['exalted', { chaos: 6 }], ['chaos', { divine: 0.1 }], ['chaos', { exalted: 2 }], ['divine', { exalted: 0 }], ['divine', { exalted: Number.NaN }], [null, { exalted: 2, divine: 1 }]] as [string | null, Record<string, number>][]) {
      expect(judgeScale(make(primary, rates, 1)), `${primary} ${JSON.stringify(rates)}`).toBeNull();
    }
  });
});

describe('verdicts relative to the Divine', () => {
  it('sells at a tenth of a Divine and maybe at a hundredth', () => {
    expect(advice(make('divine', DIV, 0.2)).verdict).toBe('sell');
    expect(advice(make('divine', DIV, 0.05)).verdict).toBe('maybe');
    expect(advice(make('divine', DIV, 0.005)).verdict).toBe('skip');
  });

  it('judges the same Exalted price against its own economy', () => {
    expect(advice(make('exalted', { divine: 0.01 }, 8)).verdict).toBe('maybe');
    expect(advice(make('exalted', { divine: 0.001 }, 8)).verdict).toBe('skip');
    expect(advice(make('exalted', { divine: 0.01 }, 30)).verdict).toBe('sell');
  });

  it('says it cannot judge, and never treats Divine as Exalted, when a rate is missing', () => {
    for (const data of [make('divine', { chaos: 6.04 }, 2), make('exalted', { chaos: 6.04 }, 2), make('divine', {}, 0.4)]) {
      const a = advice(data);
      expect(a.verdict).toBe('cannot');
      expect(a.headline).toContain('Cannot judge');
      expect(a.reasons.join(' ')).toContain('Divine or Exalted rate');
    }
    expect(VERDICT_LABEL.cannot).toBe("Can't judge");
  });

  it('keeps the low-listings check', () => {
    expect(advice(make('divine', DIV, 0.5, false, { listings: 2 })).verdict).toBe('check');
  });
});

describe('prices still settling', () => {
  it('does not say Sell or Probably skip while the league is settling', () => {
    const sell = advice(make('divine', DIV, 0.5, true));
    expect(sell.verdict).toBe('check');
    expect(sell.reasons.join(' ')).toContain('still settling');
    expect(advice(make('divine', DIV, 0.001, true)).verdict).toBe('check');
    expect(advice(make('divine', DIV, 0.05, true)).verdict).toBe('maybe');
    expect(advice(make('divine', DIV, 0.5, false)).verdict).toBe('sell');
  });

  it('carries the thin flag from index.json into the price data', async () => {
    const serve = (thin: boolean) => {
      const files: Record<string, unknown> = {
        'prices/index.json': { schema: 1, fetchedAt: '2026-12-11T20:00:00Z', thin, files: [{ kind: 'item', type: 'UniqueArmours', file: 'item-UniqueArmours.json', ok: true }] },
        'prices/item-UniqueArmours.json': file([line(1)]),
      };
      return (async (url: string) => (url.split('?')[0] in files ? new Response(JSON.stringify(files[url.split('?')[0]])) : new Response('', { status: 404 }))) as unknown as typeof fetch;
    };
    expect((await loadPriceData('item', serve(true)))?.settling).toBe(true);
    expect((await loadPriceData('item', serve(false)))?.settling).toBe(false);
  });
});
