import { describe, expect, it } from 'vitest';
import { PUBLISHED_BASE, listRows, publishedUrl } from './priceSyncLib';
import { parsePriceIndex } from './pricesLib';
import { fetchLatestVersion } from './updateCheck';

const NOW = Date.parse('2026-12-11T20:00:00Z');
const ago = (min: number) => new Date(NOW - min * 60000).toISOString();

describe('price list rows for Settings', () => {
  it('shows each list as updated, kept from before, or not updated', () => {
    const files = [
      { kind: 'exchange', type: 'Currency', file: 'a.json', count: 52, ok: true, fetchedAt: ago(41) },
      { kind: 'exchange', type: 'Runes', file: 'b.json', count: 120, ok: true, fetchedAt: ago(310) },
      { kind: 'exchange', type: 'SoulCores', file: 'c.json', count: 48, ok: true },
      { kind: 'item', type: 'UniqueWeapons', file: 'd.json', count: 0, ok: false, fetchedAt: null },
    ];
    const index = parsePriceIndex(JSON.stringify({ schema: 1, fetchedAt: ago(41), league: 'Standard', files }))!;
    expect(listRows(index, NOW)).toEqual([
      { label: 'Currency', count: 52, minutes: 41, state: 'updated', item: false },
      { label: 'Runes', count: 120, minutes: 310, state: 'kept', item: false },
      { label: 'Soul cores', count: 48, minutes: 41, state: 'updated', item: false },
      { label: 'Unique weapons', count: 0, minutes: null, state: 'none', item: true },
    ]);
  });
});

describe('published version check', () => {
  it('reads version.json from the address it is given', async () => {
    const seen: string[] = [];
    const fetchFn = (async (input: RequestInfo | URL) => {
      seen.push(String(input));
      return new Response('{"version":"0.12.0"}');
    }) as typeof fetch;
    expect(await fetchLatestVersion(fetchFn, publishedUrl('version.json'))).toBe('0.12.0');
    expect(seen[0].startsWith(`${PUBLISHED_BASE}version.json?ts=`)).toBe(true);
  });
});
