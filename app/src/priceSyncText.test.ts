import { describe, expect, it } from 'vitest';
import { PUBLISHED_BASE, isPublishedOrigin, listLabel, priceAge, shortAge, syncMessage } from './priceSyncLib';
import { parsePriceIndex } from './pricesLib';

const NOW = Date.parse('2026-12-11T20:00:00Z');
const ago = (min: number) => new Date(NOW - min * 60000).toISOString();
const entry = (type: string, min: number | null, extra: object = {}) => ({ kind: 'exchange', type, file: `${type}.json`, count: 3, ok: true, fetchedAt: min === null ? undefined : ago(min), ...extra });
const idx = (files: object[], at: string | null = ago(20)) => parsePriceIndex(JSON.stringify({ schema: 1, fetchedAt: at, league: 'Standard', files }))!;

describe('labels and ages', () => {
  it('turns list types into words and ages into short text', () => {
    expect([listLabel('UniqueWeapons'), listLabel('LineageSupportGems'), listLabel('Currency')]).toEqual(['Unique weapons', 'Lineage support gems', 'Currency']);
    expect([0, 23, 60, 310, 725, 2879, 4400].map(shortAge)).toEqual(['0 min', '23 min', '1 h', '5 h 10 min', '12 h', '47 h', '3 days']);
  });
  it('knows the published site', () => {
    expect([isPublishedOrigin(`${PUBLISHED_BASE}#market`), isPublishedOrigin('http://localhost:4173/')]).toEqual([true, false]);
  });
});

describe('price age uses the oldest usable list', () => {
  it('is fresh under 3 hours and names nothing when the lists agree', () => {
    expect(priceAge(idx([entry('Currency', 20), entry('Runes', 21), entry('UniqueWeapons', 400, { count: 0 })]), NOW)).toEqual({ minutes: 21, newest: 20, oldest: null, stale: false });
  });
  it('is stale over 3 hours and names the list that keeps failing', () => {
    expect(priceAge(idx([entry('Currency', 41), entry('Runes', 310)]), NOW)).toEqual({ minutes: 310, newest: 41, oldest: 'Runes', stale: true });
    expect(priceAge(idx([entry('Currency', null)], ago(181)), NOW)).toMatchObject({ minutes: 181, stale: true });
  });
  it('is unknown and stale with no usable list or no time', () => {
    expect(priceAge(idx([entry('Currency', 5, { ok: false })]), NOW)).toMatchObject({ minutes: null, stale: true });
    expect(priceAge(idx([entry('Currency', null)], null), NOW)).toMatchObject({ minutes: null, stale: true });
  });
});

describe('sync messages', () => {
  it('reports a league change, a same copy and every failure plainly', () => {
    expect(syncMessage({ status: 'saved', fetchedAt: ago(0), league: 'Conquerors' }, 'Standard', 14).text).toBe('New league: Conquerors (you had Standard). Downloaded 14 lists and saved them on this PC. Item Analyzer and Market Intel now use them.');
    expect(syncMessage({ status: 'saved', fetchedAt: ago(0), league: 'Standard' }, 'Standard', 2).text.startsWith('Downloaded 2 lists')).toBe(true);
    expect(syncMessage({ status: 'same' }, 'Standard', 0)).toMatchObject({ status: 'same', title: 'Already the newest' });
    const failed = (['network', 'not-published', 'bad-data', 'incomplete', 'store'] as const).map((kind) => syncMessage({ status: 'failed', kind, detail: '' }, null, 0));
    expect(failed.map((m) => m.title)).toEqual(['Could not reach GitHub', 'The prices are not published yet', 'The published prices did not pass the check', 'The download was incomplete', 'This browser would not keep the download']);
    expect(failed.every((m) => m.status === 'failed' && m.text.includes('Your saved prices are unchanged.'))).toBe(true);
    expect(syncMessage({ status: 'failed', kind: 'bad-data', detail: 'x.json is for Standard' }, null, 0).text).toContain('(Detail: x.json is for Standard.)');
  });
});
