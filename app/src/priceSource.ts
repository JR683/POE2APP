// priceFetch is a drop-in for fetch: prices/ requests are answered from the downloaded copy when it is newer than the built-in one.
// Only PUBLISHED_BASE is ever requested: no poe.ninja, GGG or trade site.
import { openPriceStore } from './priceStore';
import type { PriceStore, Snapshot } from './priceStore';
import { parsePriceIndex } from './pricesLib';
import { checkSnapshot, chooseSource, publishedUrl } from './priceSyncLib';
import type { FailKind } from './priceSyncLib';

export interface EngineDeps { fetchFn: typeof fetch; getStore: () => PriceStore | null; now?: () => number }
export type SyncResult = { status: 'saved'; fetchedAt: string; league: string } | { status: 'same' } | { status: 'failed'; kind: FailKind; detail: string };

const PRICE_PATH = /^prices\/([\w-]+\.json)(\?.*)?$/;
const SAFE_FILE = /^[\w-]+\.json$/;
const timeOf = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : NaN);
const json = (text: string): Response => new Response(text, { status: 200, headers: { 'content-type': 'application/json' } });

export function createPriceEngine(deps: EngineDeps) {
  const now = deps.now ?? Date.now;
  let store: PriceStore | null | undefined;
  let snapshot: Snapshot | null | undefined;
  let useDownloaded: boolean | null = null;
  const listeners = new Set<() => void>();
  const getStore = (): PriceStore | null => (store === undefined ? (store = deps.getStore()) : store);
  async function current(): Promise<Snapshot | null> {
    if (snapshot === undefined) {
      const s = getStore();
      snapshot = s ? await s.load().catch(() => null) : null;
    }
    return snapshot;
  }
  async function bundledAt(response?: Response): Promise<string | null> {
    try {
      const res = response ?? (await deps.fetchFn(`prices/index.json?ts=${now()}`, { cache: 'no-store' }));
      return res.ok ? (parsePriceIndex(await res.clone().text())?.fetchedAt ?? null) : null;
    } catch {
      return null;
    }
  }

  async function priceFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const match = PRICE_PATH.exec(url);
    const snap = match ? await current() : null;
    if (!match || !snap) return deps.fetchFn(input, init);
    if (match[1] === 'index.json') {
      const bundled = await deps.fetchFn(input, init);
      useDownloaded = chooseSource(await bundledAt(bundled), snap.fetchedAt) === 'downloaded';
      return useDownloaded ? json(snap.indexText) : bundled;
    }
    if (useDownloaded === null) await priceFetch('prices/index.json');
    if (!useDownloaded) return deps.fetchFn(input, init);
    // Never mix copies: a list the downloaded copy lacks is not found.
    const text = snap.files[match[1]];
    return typeof text === 'string' ? json(text) : new Response('', { status: 404 });
  }

  async function sync(): Promise<SyncResult> {
    const fail = (kind: FailKind, detail = ''): SyncResult => ({ status: 'failed', kind, detail });
    try {
      const get = (path: string) => deps.fetchFn(publishedUrl(path), { cache: 'no-store' });
      const res = await get(`prices/index.json?ts=${now()}`);
      if (res.status === 404) return fail('not-published');
      if (!res.ok) return fail('network', `HTTP ${res.status}`);
      const indexText = await res.text();
      const index = parsePriceIndex(indexText);
      if (!index || !index.fetchedAt || !index.league) return fail('bad-data');
      const times = [timeOf(await bundledAt()), timeOf((await current())?.fetchedAt)].filter((t) => !Number.isNaN(t));
      if (times.length > 0 && !(Date.parse(index.fetchedAt) > Math.max(...times))) return { status: 'same' };
      const wanted = index.files.filter((f) => f.ok && f.count > 0);
      if (wanted.some((f) => !SAFE_FILE.test(f.file))) return fail('bad-data', 'unsafe file name');
      const got = await Promise.all(wanted.map(async (f) => {
        const r = await get(`prices/${f.file}`);
        return [f.file, r.ok ? await r.text() : null] as const;
      }));
      const texts: Record<string, string | null> = Object.fromEntries(got);
      const check = checkSnapshot(indexText, texts);
      if (!check.ok) return fail(check.kind, check.detail);
      const next: Snapshot = { indexText, fetchedAt: index.fetchedAt, files: texts as Record<string, string> };
      const s = getStore();
      if (!s || !(await s.save(next))) return fail('store');
      snapshot = next;
      useDownloaded = null;
      listeners.forEach((cb) => cb());
      return { status: 'saved', fetchedAt: index.fetchedAt, league: index.league };
    } catch {
      return fail('network');
    }
  }

  const onChange = (cb: () => void): (() => void) => {
    listeners.add(cb);
    return () => void listeners.delete(cb);
  };
  return { priceFetch, sync, onChange };
}

const engine = createPriceEngine({ fetchFn: (input, init) => fetch(input, init), getStore: () => openPriceStore() });
export const priceFetch: typeof fetch = engine.priceFetch;
export const syncPrices = engine.sync;
export const onPricesChanged = engine.onChange;
