import { describe, expect, it } from 'vitest';
import { createPriceEngine } from './priceSource';
import type { PriceStore, Snapshot } from './priceStore';
import { PUBLISHED_BASE } from './priceSyncLib';

const OLD = '2026-12-11T18:00:00Z';
const NEW = '2026-12-11T20:00:00Z';
const L = 'Conquerors of Wraeclast';
const list = (league: string) => JSON.stringify({ schema: 1, kind: 'exchange', type: 'Currency', league, lines: [{ id: 'a', name: 'A', value: 1 }] });
const set = (league: string, at: string): Record<string, string> => ({
  'prices/index.json': JSON.stringify({ schema: 1, fetchedAt: at, league, files: ['Currency', 'Runes'].map((type) => ({ kind: 'exchange', type, file: `${type}.json`, count: 1, ok: true })) }),
  'prices/Currency.json': list(league),
  'prices/Runes.json': list(league),
});
const snap = (league: string, at: string): Snapshot => {
  const f = set(league, at);
  return { indexText: f['prices/index.json'], fetchedAt: at, files: { 'Currency.json': f['prices/Currency.json'], 'Runes.json': f['prices/Runes.json'] } };
};
const mem = (value: Snapshot | null = null, failSave = false) => {
  const st = { value, saves: 0 };
  const store: PriceStore = { load: async () => st.value, save: async (s) => (failSave ? false : ((st.value = s), st.saves++, true)), clear: async () => true };
  return { st, store };
};
// published = files under PUBLISHED_BASE, bundled = relative files; a missing key is a 404.
const net = (published: Record<string, string>, bundled: Record<string, string> = {}) => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const text = (url.startsWith(PUBLISHED_BASE) ? published : bundled)[url.replace(PUBLISHED_BASE, '').split('?')[0]];
    return typeof text === 'string' ? new Response(text) : new Response('', { status: 404 });
  }) as typeof fetch;
  return { fetchFn, calls };
};
const make = (n: ReturnType<typeof net>, store: PriceStore | null) => createPriceEngine({ fetchFn: n.fetchFn, getStore: () => store, now: () => Date.parse('2026-12-11T21:00:00Z') });
const leagueOf = async (e: ReturnType<typeof make>, path: string) => {
  const r = await e.priceFetch(path);
  return r.ok ? (JSON.parse(await r.text()) as { league: string }).league : r.status;
};

describe('sync', () => {
  it('saves everything in one write, tells listeners, and accepts a league change', async () => {
    const { st, store } = mem(snap('Standard', OLD));
    const e = make(net(set(L, NEW)), store);
    let told = 0;
    e.onChange(() => told++);
    expect(await e.sync()).toEqual({ status: 'saved', fetchedAt: NEW, league: L });
    expect([st.saves, Object.keys(st.value!.files).length, told, JSON.parse(st.value!.indexText).league]).toEqual([1, 2, 1, L]);
  });

  it('saves nothing and keeps the old copy when a list is bad, missing or for another league', async () => {
    const old = snap('Standard', OLD);
    const gone = set(L, NEW);
    delete gone['prices/Runes.json'];
    for (const [published, kind] of [[{ ...set(L, NEW), 'prices/Runes.json': '{oops' }, 'bad-data'], [gone, 'incomplete'], [{ ...set(L, NEW), 'prices/Runes.json': list('Standard') }, 'bad-data']] as const) {
      const { st, store } = mem(old);
      expect(await make(net(published), store).sync()).toMatchObject({ status: 'failed', kind });
      expect([st.saves, st.value]).toEqual([0, old]);
    }
  });

  it('says same and writes nothing when the published prices are not newer than either copy', async () => {
    const a = mem(snap(L, NEW));
    expect(await make(net(set(L, NEW)), a.store).sync()).toEqual({ status: 'same' });
    expect(a.st.saves).toBe(0);
  });

  it('reports not published, network trouble and a store that will not save', async () => {
    expect(await make(net({}), mem().store).sync()).toMatchObject({ kind: 'not-published' });
    const offline = { fetchFn: (async () => { throw new TypeError('offline'); }) as typeof fetch, calls: [] };
    expect(await make(offline, mem().store).sync()).toMatchObject({ kind: 'network' });
    expect(await make(net(set(L, NEW)), mem(null, true).store).sync()).toMatchObject({ kind: 'store' });
  });

  it('requests only its own published files, with no custom headers, and refuses an unsafe file name', async () => {
    const n = net(set(L, NEW));
    await make(n, mem().store).sync();
    const own = n.calls.filter((c) => c.url.startsWith(PUBLISHED_BASE));
    expect(own.length).toBe(3);
    for (const c of own) expect(Object.keys(c.init ?? {})).toEqual(['cache']);
    expect(n.calls.filter((c) => !c.url.startsWith(PUBLISHED_BASE)).map((c) => c.url.split('?')[0])).toEqual(['prices/index.json']);
    const evil = JSON.stringify({ schema: 1, fetchedAt: NEW, league: L, files: [{ kind: 'exchange', type: 'Currency', file: '../x.json', count: 1, ok: true }] });
    expect(await make(net({ 'prices/index.json': evil }), mem().store).sync()).toMatchObject({ kind: 'bad-data' });
  });
});

describe('priceFetch', () => {
  const bundled = (at: string) => ({ ...set('Standard', at), 'prices/Other.json': list('Standard'), 'game/x.json': '{}' });
  it('serves the downloaded copy when it is newer, the bundled one when it is not', async () => {
    const down = make(net({}, bundled(OLD)), mem(snap(L, NEW)).store);
    expect([await leagueOf(down, 'prices/index.json?ts=1'), await leagueOf(down, 'prices/Currency.json?ts=1')]).toEqual([L, L]);
    const built = make(net({}, bundled(NEW)), mem(snap(L, OLD)).store);
    expect([await leagueOf(built, 'prices/index.json'), await leagueOf(built, 'prices/Currency.json')]).toEqual(['Standard', 'Standard']);
  });

  it('never mixes copies, passes other addresses through, and uses the bundled copy without a store', async () => {
    const e = make(net({}, bundled(OLD)), mem(snap(L, NEW)).store);
    expect(await leagueOf(e, 'prices/Other.json')).toBe(404);
    expect(await (await e.priceFetch('game/x.json')).text()).toBe('{}');
    expect(await leagueOf(make(net({}, bundled(OLD)), null), 'prices/index.json')).toBe('Standard');
  });

  it('GH-3: reports progress, stamps the save time and says where prices come from', async () => {
    const { st, store } = mem();
    const e = make(net(set(L, NEW), bundled(OLD)), store);
    expect(await e.source()).toEqual({ downloaded: false, savedAt: null, bundledAt: OLD });
    const steps: string[] = [];
    await e.sync((done, all) => steps.push(`${done}/${all}`));
    expect([steps, st.value!.savedAt]).toEqual([['0/2', '1/2', '2/2'], '2026-12-11T21:00:00.000Z']);
    expect(await e.source()).toEqual({ downloaded: true, savedAt: '2026-12-11T21:00:00.000Z', bundledAt: OLD });
  });

  it('GH-3: goes back to the built-in prices and tells listeners', async () => {
    const e = make(net({}, bundled(OLD)), mem(snap(L, NEW)).store);
    let told = 0;
    e.onChange(() => told++);
    expect(await leagueOf(e, 'prices/index.json')).toBe(L);
    expect(await e.clearDownloaded()).toBe(true);
    expect([await leagueOf(e, 'prices/index.json'), await leagueOf(e, 'prices/Currency.json'), told]).toEqual(['Standard', 'Standard', 1]);
  });
});
