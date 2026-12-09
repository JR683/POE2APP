import { describe, expect, it } from 'vitest';
import { ageMinutes, describeAge, exchangeUrl, freshness, isDue, itemUrl, loadPriceIndex, normalizeExchange, normalizeItems, parsePriceIndex, pickLeague } from './pricesLib';

const META = { league: 'Standard', type: 'Currency', fetchedAt: '2026-12-08T15:00:00.000Z' };
const L = (id: string) => ({ id, name: id });

const EXCHANGE = {
  core: { items: [{ id: 'divine', name: 'Divine Orb', category: 'Currency', detailsId: 'divine-orb' }], rates: { chaos: 5.93 }, primary: 'divine', secondary: 'chaos' },
  items: [{ id: 'alch', name: 'Orb of Alchemy', category: 'Currency', detailsId: 'orb-of-alchemy' }],
  lines: [
    { id: 'alch', primaryValue: 0.0042, volumePrimaryValue: 310.5, sparkline: { totalChange: -3.2, data: [1, 2, 3] } },
    { id: 'divine', primaryValue: 1 },
    {},
  ],
};

const ITEMS = {
  lines: [
    { itemId: 'abc', name: 'Example Bow', baseType: 'Thicket Bow', primaryValue: 12.5, listingCount: 7, sparkLine: { totalChange: 4, data: [1, 2] } },
    { id: 2, name: 'Example Ring', primaryValue: 0.5, sparkLine: [3, 4, 5] },
    {},
  ],
};

describe('addresses and leagues', () => {
  it('builds addresses and encodes the league', () => {
    expect(exchangeUrl('Standard', 'Currency')).toBe('https://poe.ninja/poe2/api/economy/exchange/current/overview?league=Standard&type=Currency');
    expect(itemUrl('New League', 'UniqueBows')).toContain('league=New%20League&type=UniqueBows');
  });

  it('picks the challenge league, or falls back to Standard and says so', () => {
    expect(pickLeague([L('Standard'), L('Hardcore New League'), L('New League'), L('Hardcore')])).toEqual({ league: 'New League', challenge: true });
    expect(pickLeague([L('Hardcore'), L('Standard')])).toEqual({ league: 'Standard', challenge: false });
    expect(pickLeague([])).toEqual({ league: null, challenge: false });
  });
});

describe('normalizing poe.ninja answers', () => {
  it('slims an exchange answer and adds names', () => {
    const file = normalizeExchange(EXCHANGE, META);
    expect(file.primary).toBe('divine');
    expect(file.lines).toHaveLength(2);
    expect(file.lines[0]).toMatchObject({ id: 'alch', name: 'Orb of Alchemy', value: 0.0042, volume: 310.5, change: -3.2 });
    expect(file.lines[1].name).toBe('Divine Orb');
  });

  it('slims an item answer and accepts both spark shapes', () => {
    const file = normalizeItems(ITEMS, { ...META, type: 'UniqueWeapons' });
    expect(file.lines).toHaveLength(2);
    expect(file.lines[0]).toMatchObject({ id: 'abc', baseType: 'Thicket Bow', listings: 7, change: 4 });
    expect(file.lines[1].spark).toEqual([3, 4, 5]);
    expect(normalizeItems({ lines: [] }, META).lines).toEqual([]);
    expect(normalizeExchange(null, META).lines).toEqual([]);
  });
});

describe('index file, age and loading', () => {
  const index = {
    schema: 1, source: 'poe.ninja', game: 'poe2', fetchedAt: '2026-12-08T15:00:00.000Z', appVersion: '0.3.0', league: 'Standard', challengeLeague: false,
    leagues: [L('Standard')], files: [{ kind: 'exchange', type: 'Currency', file: 'exchange-Currency.json', count: 50, ok: true }, { kind: 'bogus', file: 'x.json' }],
    errors: ['item-UniqueFlasks.json: HTTP 500', ''],
  };
  const text = JSON.stringify(index);

  it('reads a good index, the empty placeholder, and rejects junk', () => {
    const parsed = parsePriceIndex(text);
    expect(parsed?.files).toHaveLength(1);
    expect(parsed?.leagues).toEqual([L('Standard')]);
    expect(parsed?.errors).toEqual(['item-UniqueFlasks.json: HTTP 500']);
    expect(parsePriceIndex(JSON.stringify({ ...index, fetchedAt: null }))?.fetchedAt).toBeNull();
    expect(parsePriceIndex('not json')).toBeNull();
  });

  it('works out age, due time and freshness', () => {
    const now = Date.parse('2026-12-08T16:00:00.000Z');
    expect(ageMinutes('2026-12-08T15:00:00.000Z', now)).toBe(60);
    expect(isDue(parsePriceIndex(text), now)).toBe(true);
    expect(isDue(parsePriceIndex(text), now - 30 * 60000)).toBe(false);
    expect(isDue(null, now)).toBe(true);
    expect([freshness(30), freshness(200), freshness(400)]).toEqual(['fresh', 'old', 'stale']);
    expect([describeAge(1), describeAge(45), describeAge(3000)]).toEqual(['just now', '45 minutes ago', '2 days ago']);
  });

  it('loads through a fetch function and returns null on any failure', async () => {
    const good = (async () => new Response(text)) as typeof fetch;
    const missing = (async () => new Response('no', { status: 404 })) as typeof fetch;
    const broken = (async () => {
      throw new Error('offline');
    }) as typeof fetch;
    expect((await loadPriceIndex(good))?.league).toBe('Standard');
    expect(await loadPriceIndex(missing)).toBeNull();
    expect(await loadPriceIndex(broken)).toBeNull();
  });
});
