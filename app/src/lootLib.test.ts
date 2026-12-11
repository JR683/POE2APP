// LOOT1a: Loot Tracker maths, sessions and maps, Exalted and Divine, the backup file, and the word Unique once on the gear notes card.
import { describe, expect, it } from 'vitest';
import { parseIconIndex, uniqueTag } from './iconsLib';
import type { PriceData } from './itemCheck';
import type { PriceFile } from './pricesLib';
import { LOOT_KEY, addDrop, backupText, cleanLoot, emptyLoot, exPerDivine, fromDivine, loadLoot, lootPrices, mapTotal, mergeLoot, newMap, perHour, readBackup, removeDrop, saveLoot, sessionTotal, startSession, stopSession, suggest, toDivine, topDrops } from './lootLib';

const T = Date.parse('2026-12-11T19:00:00Z');
const MIN = 60000;
const line = (name: string, value: number) => ({ id: name, name, category: '', detailsId: '', baseType: '', variant: '', value, volume: 9, listings: 9, change: null, spark: [] });
const file = (kind: 'exchange' | 'item', lines: ReturnType<typeof line>[]): PriceFile => ({ schema: 1, kind, type: 'X', league: 'Any', fetchedAt: '', primary: null, secondary: null, rates: {}, lines });
const cur: PriceData = { fetchedAt: null, primary: 'divine', rates: { exalted: 140, chaos: 28 }, names: [], files: [file('exchange', [line('Chaos Orb', 0.036), line('Vaal Orb', 0.03)])] };
const uniq: PriceData = { ...cur, files: [file('item', [line('Example Crown', 2)])] };
function session() {
  let d = startSession(emptyLoot(), 'Evening maps', T);
  d = addDrop(d, { name: 'Exalted Orb', qty: 3, ex: 1 }, T + MIN);
  d = addDrop(d, { name: 'Chaos Orb', qty: 6, ex: 5 }, T + 2 * MIN);
  d = newMap(d, T + 20 * MIN);
  d = addDrop(d, { name: 'Divine Orb', qty: 1, ex: 140 }, T + 25 * MIN);
  return addDrop(d, { name: 'Example Crown', qty: 1, ex: 280, unique: true }, T + 26 * MIN);
}

describe('LOOT1 sessions, maps and totals', () => {
  it('splits drops into maps and adds them up', () => {
    const s = session().current!;
    expect(s.maps.map((m) => [m.name, m.drops.length, mapTotal(m)])).toEqual([['Map 1', 2, 33], ['Map 2', 2, 420]]);
    expect(s.maps[0].end).toBe(T + 20 * MIN);
    expect(sessionTotal(s)).toBe(453);
    expect(topDrops(s, 2).map((d) => d.name)).toEqual(['Example Crown', 'Divine Orb']);
  });
  it('gives value per hour, but not under one minute', () => {
    expect(perHour(453, 30 * MIN)).toBe(906);
    expect(perHour(453, 59000)).toBeNull();
  });
  it('stops a session into the history and removes a drop', () => {
    const d = stopSession(session(), T + 60 * MIN);
    expect(d.current).toBeNull();
    expect(d.past[0]).toMatchObject({ name: 'Evening maps', end: T + 60 * MIN });
    expect(d.past[0].maps.every((m) => m.end !== null)).toBe(true);
    const s = session();
    expect(sessionTotal(removeDrop(s, s.current!.maps[0].drops[1].id).current!)).toBe(423);
    expect(addDrop(emptyLoot(), { name: 'Vaal Orb', qty: 2, ex: 4 }, T).current!.maps[0].drops).toHaveLength(1);
    expect(addDrop(emptyLoot(), { name: ' ', qty: 1, ex: 1 }, T)).toEqual(emptyLoot());
  });
});

describe('LOOT1 Exalted and Divine from the saved prices', () => {
  it('converts with the saved rate and never guesses one', () => {
    expect(exPerDivine(cur)).toBe(140);
    expect(exPerDivine({ ...cur, primary: 'exalted', rates: { divine: 0.01 } })).toBe(100);
    expect(exPerDivine({ ...cur, rates: { chaos: 28 } })).toBeNull();
    expect(toDivine(280, 140)).toBe(2);
    expect(fromDivine(1.5, 140)).toBe(210);
    expect(toDivine(280, null)).toBeNull();
  });
  it('prices names in Exalted each and suggests from them only', () => {
    const p = lootPrices([cur, uniq]);
    expect(p.get('Chaos Orb')?.ex).toBeCloseTo(5.04);
    expect(p.get('Divine Orb')).toEqual({ ex: 140, unique: false });
    expect(p.get('Example Crown')).toEqual({ ex: 280, unique: true });
    expect(suggest(p, 'orb')).toEqual(['Chaos Orb', 'Divine Orb', 'Exalted Orb', 'Vaal Orb']);
    expect(suggest(p, 'o')).toEqual([]);
  });
});

describe('LOOT1 storage and backup', () => {
  it('saves under poe2app.loot with a version and reads bad data as empty', () => {
    const mem: Record<string, string> = {};
    const store = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } };
    expect(saveLoot(session(), store)).toBe(true);
    expect(JSON.parse(mem[LOOT_KEY]).version).toBe(1);
    expect(loadLoot(store)).toEqual(session());
    mem[LOOT_KEY] = '{bad';
    expect(loadLoot(store)).toEqual(emptyLoot());
    expect(cleanLoot({ version: 2, past: [] })).toEqual(emptyLoot());
  });
  it('round-trips a backup file and adds only new sessions', () => {
    const d = stopSession(session(), T + 60 * MIN);
    const back = readBackup(backupText(d, new Date(T)));
    expect(back).toEqual(d);
    expect(mergeLoot(d, back!).added).toBe(0);
    const r = mergeLoot(emptyLoot(), session());
    expect(r.added).toBe(1);
    expect(r.data.past[0].end).toBe(T + 26 * MIN);
    expect(readBackup('{"app":"other"}')).toBeNull();
  });
});

describe('LOOT1 the word Unique once', () => {
  it('shows the Unique tag only with a picture that loaded', () => {
    const index = parseIconIndex(JSON.stringify({ files: { 'Morior Invictus': '4444444444444444.webp' } }));
    expect(uniqueTag(index, 'Morior Invictus', true, false)).toBe(true);
    expect(uniqueTag(index, 'Morior Invictus', true, true)).toBe(false);
    expect(uniqueTag(index, 'Other Unique', true, false)).toBe(false);
    expect(uniqueTag(index, 'Morior Invictus', false, false)).toBe(false);
  });
});
