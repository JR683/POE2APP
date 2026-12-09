import { describe, expect, it } from 'vitest';
import { checkSnapshot, chooseSource } from './priceSyncLib';
import { dataFetchedAt, parsePriceIndex } from './pricesLib';

const T1 = '2026-12-11T20:00:00Z';
const L = 'Conquerors of Wraeclast';
const T0 = '2026-12-11T10:00:00Z';
const list = (league: string, lines = 3) => JSON.stringify({ schema: 1, kind: 'exchange', type: 'Currency', league, lines: Array.from({ length: lines }, (_, i) => ({ id: `i${i}`, name: `Item ${i}`, value: i + 1 })) });
const entry = (type: string, extra: object = {}) => ({ kind: type === 'Currency' ? 'exchange' : 'item', type, file: `${type}.json`, count: 3, ok: true, fetchedAt: T1, ...extra });
const index = (league: string, files: object[]) => JSON.stringify({ schema: 1, fetchedAt: T1, league, files });

describe('source choice', () => {
  it('lets the newer time win; ties and unreadable times go to the bundled copy', () => {
    expect([chooseSource(T0, T1), chooseSource(T1, T0), chooseSource(T1, T1), chooseSource(null, T1), chooseSource(T1, null), chooseSource(T1, 'x')]).toEqual(['downloaded', 'bundled', 'bundled', 'downloaded', 'bundled', 'bundled']);
  });
});

describe('a list that keeps failing must not look fresh', () => {
  const idx = (files: object[]) => parsePriceIndex(index('L', files))!;
  it('uses the oldest usable list, not the index time', () => {
    expect(dataFetchedAt(idx([entry('Currency'), entry('Runes', { fetchedAt: T0 })]))).toBe(T0);
    expect(dataFetchedAt(idx([entry('Currency', { fetchedAt: undefined })]))).toBe(T1);
  });
  it('ignores lists that are not ok or are empty', () => {
    expect(dataFetchedAt(idx([entry('Currency'), entry('A', { ok: false, fetchedAt: T0 }), entry('B', { count: 0, fetchedAt: T0 })]))).toBe(T1);
  });
});

describe('snapshot check', () => {
  const files = { 'Currency.json': list(L), 'UniqueWeapons.json': list(L) };
  const idx = index(L, [entry('Currency'), entry('UniqueWeapons')]);
  it('accepts a complete set for any league, and does not ask for empty or failed lists', () => {
    expect(checkSnapshot(idx, files)).toMatchObject({ ok: true, index: { league: L } });
    expect(checkSnapshot(index('Standard', [entry('Currency'), entry('A', { count: 0 }), entry('B', { ok: false })]), { 'Currency.json': list('Standard') }).ok).toBe(true);
  });
  it('rejects a bad index, no Currency list, a missing file and a bad list', () => {
    expect(checkSnapshot('nope', files)).toMatchObject({ kind: 'bad-data' });
    expect(checkSnapshot(index('L', [entry('UniqueWeapons')]), files)).toMatchObject({ kind: 'incomplete' });
    expect(checkSnapshot(idx, { ...files, 'UniqueWeapons.json': null })).toMatchObject({ kind: 'incomplete' });
    expect(checkSnapshot(idx, { ...files, 'UniqueWeapons.json': '{oops' })).toMatchObject({ kind: 'bad-data' });
  });
  it('rejects a list for another league and an empty list marked ok', () => {
    expect(checkSnapshot(idx, { ...files, 'UniqueWeapons.json': list('Standard') })).toMatchObject({ kind: 'bad-data' });
    expect(checkSnapshot(idx, { ...files, 'UniqueWeapons.json': list(L, 0) })).toMatchObject({ kind: 'bad-data' });
  });
});
