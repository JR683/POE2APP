// GLOG1a: Client.txt lines, the XP rule, run splits and deaths, map zones, incremental reading and the Loot Tracker link.
import { describe, expect, it } from 'vitest';
import { applyEvents, chunkLines, cleanGlog, emptyGlog, finishRun, isMapZone, loadGlog, lootAutoMap, newRun, nextRead, parseLine, runSummary, safeRange, saveGlog, xpCheck, GLOG_KEY, TAIL_BYTES } from './gameLogLib';
import type { LogEvent } from './gameLogLib';
import { addDrop, emptyLoot, newMap, startSession } from './lootLib';

const P = '2026/12/11 20:41:03 123456789 abcdef12 [INFO Client 1234] ';
const D = '2026/12/11 20:41:02 123456700 abcdef12 [DEBUG Client 1234] ';
const T = new Date(2026, 11, 11, 20, 41, 3).getTime();
const ev = (lines: string[]): LogEvent[] => lines.map(parseLine).filter((e): e is LogEvent => e !== null);
const enter = (lvl: number, id: string, seed: string, name: string): string[] => [`${D}Generating level ${lvl} area "${id}" with seed ${seed}`, `${P}[SCENE] Set Source [${name}]`];
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('GLOG1a Client.txt lines', () => {
  it('reads zones, area level, level-ups, deaths and both whisper forms', () => {
    expect(parseLine(`${D}Generating level 80 area "MapExample" with seed 1234567890`)).toEqual({ kind: 'area', at: T - 1000, level: 80, id: 'MapExample', seed: '1234567890' });
    expect(parseLine(`${P}[SCENE] Set Source [Example Map]`)).toEqual({ kind: 'zone', at: T, zone: 'Example Map' });
    expect(parseLine(`${P}: You have entered Clearfell.`)).toMatchObject({ kind: 'zone', zone: 'Clearfell' });
    expect(parseLine(`${P}: ExampleChar (Witch) is now level 84`)).toMatchObject({ kind: 'level', name: 'ExampleChar', cls: 'Witch', level: 84 });
    expect(parseLine(`${P}: ExampleChar has been slain.`)).toMatchObject({ kind: 'slain', name: 'ExampleChar' });
    expect(parseLine(`${P}@From <GLD> ExampleBuyer: Hi, I would like to buy your item`)).toMatchObject({ kind: 'whisper', dir: 'from', name: 'ExampleBuyer', text: 'Hi, I would like to buy your item' });
    expect(parseLine(`${P}@ExampleBuyer: hello`)).toMatchObject({ kind: 'whisper', dir: '', name: 'ExampleBuyer' });
    expect(parseLine(`${P}@To ExampleBuyer: sure`)).toMatchObject({ dir: 'to' });
    for (const skip of ['[SCENE] Set Source [(null)]', '[SCENE] Set Source [Act 1]', 'Connecting to instance server at 1.2.3.4:6112', 'no prefix']) expect(parseLine(P + skip)).toBeNull();
    expect(parseLine('garbage line')).toBeNull();
  });
  it('never lets chat fake a zone, level-up or death', () => {
    for (const chat of ['#Troll: : You have entered Hideout.', '$Troll: [SCENE] Set Source [Fake]', 'Troll: : ExampleChar has been slain.', '<GLD> Troll: : ExampleChar (Witch) is now level 99', '%Troll: Generating level 99 area "X" with seed 1']) expect(parseLine(P + chat)).toBeNull();
    expect(parseLine(`${P}@From Troll: : You have entered Hideout.`)).toMatchObject({ kind: 'whisper' });
  });
});

describe('GLOG1a XP rule and map zones', () => {
  it('uses 3 plus 1 per 16 levels and says ok, too high or too low', () => {
    expect([safeRange(1), safeRange(15), safeRange(16), safeRange(84), safeRange(96)]).toEqual([3, 3, 4, 8, 9]);
    expect(xpCheck(84, 80)).toEqual({ state: 'ok', range: 8, lo: 76, hi: 92 });
    expect(xpCheck(84, 92)?.state).toBe('ok');
    expect(xpCheck(84, 93)?.state).toBe('high');
    expect(xpCheck(15, 11)?.state).toBe('low');
    expect(xpCheck(null, 80)).toBeNull();
  });
  it('counts area level 65 and up as a map, never a town or hideout', () => {
    expect(isMapZone(65, 'MapExample', 'Example Map')).toBe(true);
    expect(isMapZone(64, 'MapExample', 'Example Map')).toBe(false);
    expect(isMapZone(80, 'HideoutFelled', 'Felled Hideout')).toBe(false);
    expect(isMapZone(80, 'G4_town', 'Example Town')).toBe(false);
    expect(isMapZone(null, '', 'Example Map')).toBe(false);
  });
});

describe('GLOG1a incremental reading', () => {
  const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
  const dec = (b: Uint8Array): string => new TextDecoder().decode(b);
  it('starts from the tail, then reads only new bytes, and starts again when the file shrinks', () => {
    expect(nextRead(-1, 100)).toEqual({ from: 0, seed: true, skipFirst: false });
    expect(nextRead(-1, TAIL_BYTES + 50)).toEqual({ from: 50, seed: true, skipFirst: true });
    expect(nextRead(500, 800)).toEqual({ from: 500, seed: false, skipFirst: false });
    expect(nextRead(800, 800).from).toBe(800);
    expect(nextRead(800, 120)).toEqual({ from: 0, seed: false, skipFirst: false });
  });
  it('keeps a half-written line for the next read', () => {
    const r = chunkLines(enc('line one\r\nline two\nhalf li'), 1000, false, dec);
    expect(r).toEqual({ lines: ['line one', 'line two'], offset: 1000 + 19 });
    expect(chunkLines(enc('rt of a line\nnext\n'), 50, true, dec).lines).toEqual(['next']);
    expect(chunkLines(enc('no newline yet'), 7, false, dec)).toEqual({ lines: [], offset: 7 });
  });
});

describe('GLOG1a runs, deaths and the Loot Tracker link', () => {
  const seedLines = [...enter(1, 'HideoutFelled', '1', 'Felled Hideout'), `${P}: ExampleChar (Witch) is now level 81`];
  const live = [...enter(79, 'MapA', '11', 'Example Map 1'), `${P}: ExampleChar has been slain.`, `${P}: OtherPlayer has been slain.`, `${P}[SCENE] Set Source [Example Map 1]`, `${P}: ExampleChar (Witch) is now level 82`, ...enter(1, 'HideoutFelled', '12', 'Felled Hideout'), ...enter(79, 'MapA', '11', 'Example Map 1'), ...enter(80, 'MapB', '13', 'Example Map 2'), `${P}@From Buyer: hi`, `${P}#Troll: : ExampleChar has been slain.`];
  it('seeds quietly, then starts a run on the first live zone change with splits and own deaths only', () => {
    const s = applyEvents(emptyGlog(), ev(seedLines), false);
    expect(s.data).toMatchObject({ char: 'ExampleChar', level: 81, run: null, zone: { name: 'Felled Hideout', town: true } });
    expect(s.mapStarts).toEqual([]);
    const r = applyEvents(s.data, ev(live), true);
    expect(r.data.run?.splits.map((x) => [x.zone, x.level, x.deaths, x.map])).toEqual([['Example Map 1', 79, 1, true], ['Felled Hideout', 1, 0, false], ['Example Map 1', 79, 0, true], ['Example Map 2', 80, 0, true]]);
    expect(r.data.run?.deaths).toEqual([{ at: T, zone: 'Example Map 1', level: 81 }]);
    expect([r.data.run?.from, r.data.run?.to]).toEqual([81, 82]);
    expect(r.mapStarts).toHaveLength(2);
    expect(r.whispers).toEqual([{ at: T, dir: 'from', name: 'Buyer', text: 'hi' }]);
    expect(runSummary(r.data.run!, T + 60000)).toMatchObject({ zones: 4, maps: 3, towns: 1, deaths: 1, gained: 1 });
  });
  it('counts only the name Jerry sets, and New run and Finish run keep past runs', () => {
    const own = { ...emptyGlog(), settings: { lootMaps: true, whispers: false, name: 'MyMain' } };
    const r = applyEvents(own, ev([...enter(80, 'MapA', '5', 'Example Map'), `${P}: ExampleChar has been slain.`, `${P}@From Buyer: hi`]), true);
    expect([r.data.run?.deaths.length, r.whispers.length]).toEqual([0, 0]);
    const n = newRun(r.data, T + 5000);
    expect([n.past.length, n.run?.splits.length, n.run?.start]).toEqual([1, 1, T + 5000]);
    expect(finishRun(n, T + 9000)).toMatchObject({ run: null, past: [{ end: T + 9000 }, { end: T + 5000 }] });
  });
  it('starts a Loot Tracker map per new map zone only while a session runs, reusing an empty last map', () => {
    let loot = addDrop(startSession(emptyLoot(), 'Maps', T), { name: 'Chaos Orb', qty: 1, ex: 5 }, T + 1);
    loot = lootAutoMap(loot, [T + 10], true);
    loot = lootAutoMap(addDrop(lootAutoMap(loot, [T + 20], true), { name: 'Vaal Orb', qty: 1, ex: 4 }, T + 21), [T + 30], true);
    expect(loot.current?.maps.map((m) => [m.name, m.start, m.end])).toEqual([['Map 1', T, T + 10], ['Map 2', T + 20, T + 30], ['Map 3', T + 30, null]]);
    const fresh = lootAutoMap(startSession(emptyLoot(), '', T), [T + 40], true);
    expect(fresh.current?.maps.map((m) => m.start)).toEqual([T + 40]);
    expect(lootAutoMap(newMap(emptyLoot(), T), [T + 9], false).current?.maps).toHaveLength(1);
    expect(lootAutoMap(emptyLoot(), [T + 9], true)).toEqual(emptyLoot());
  });
  it('saves with a version and reads bad data safely', () => {
    const m = mem();
    const r = applyEvents(emptyGlog(), ev(enter(80, 'MapA', '5', 'Example Map')), true).data;
    expect(saveGlog(r, m)).toBe(true);
    expect(loadGlog(m)).toEqual(r);
    expect(JSON.parse(m.getItem(GLOG_KEY) ?? '{}').version).toBe(1);
    expect(cleanGlog({ version: 2, run: {} })).toEqual(emptyGlog());
    expect(loadGlog(null)).toEqual(emptyGlog());
    m.setItem(GLOG_KEY, 'not json');
    expect(loadGlog(m)).toEqual(emptyGlog());
  });
});
