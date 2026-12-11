// GLOG1: the Client.txt Jerry picks with the browser's file picker. Read only: every 1.5 seconds only the new bytes are read.
// The file handle is kept in IndexedDB so reconnecting is one click (the browser asks again). Nothing is sent anywhere.
import { useSyncExternalStore } from 'react';
import { pickError } from './gameLogHelp';
import { LOOT_EVENT, STALE_MS, applyEvents, chunkLines, finishRun, lastLineTime, loadGlog, lootAutoMap, newRun, nextRead, parseLine, saveGlog } from './gameLogLib';
import type { GlogLive, GlogSettings, LogEvent } from './gameLogLib';
import { loadLoot, saveLoot } from './lootLib';

interface PickHandle { name: string; getFile(): Promise<File>; queryPermission?(o: { mode: 'read' }): Promise<string>; requestPermission?(o: { mode: 'read' }): Promise<string> }
interface PickerWindow { showOpenFilePicker?: (o: object) => Promise<PickHandle[]> }

const supported = (): boolean => typeof window !== 'undefined' && typeof (window as unknown as PickerWindow).showOpenFilePicker === 'function';
let snap: GlogLive | null = null;
let handle: PickHandle | null = null;
let offset = -1;
let timer: number | undefined;
let busy = false;
const subs = new Set<() => void>();
const first = (): GlogLive => ({ status: supported() ? 'none' : 'unsupported', file: '', lastNew: null, error: '', data: loadGlog(), whispers: [] });
function set(next: Partial<GlogLive>) {
  snap = { ...(snap ?? first()), ...next };
  if (next.data) saveGlog(next.data);
  subs.forEach((f) => f());
}
export const glogSnapshot = (): GlogLive => (snap ??= first());
export function subscribeGlog(f: () => void): () => void {
  subs.add(f);
  if (subs.size === 1 && supported() && !handle) void savedHandle();
  return () => void subs.delete(f);
}
export const useGameLog = (): GlogLive => useSyncExternalStore(subscribeGlog, glogSnapshot, glogSnapshot);

function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | undefined): Promise<T | undefined> {
  return new Promise((done) => {
    try {
      const open = indexedDB.open('poe2app-gamelog', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('h');
      open.onerror = () => done(undefined);
      open.onsuccess = () => {
        try {
          const req = run(open.result.transaction('h', mode).objectStore('h'));
          if (!req) return done(undefined);
          req.onsuccess = () => done(req.result);
          req.onerror = () => done(undefined);
        } catch {
          done(undefined);
        }
      };
    } catch {
      done(undefined);
    }
  });
}
async function savedHandle() {
  const h = await idb<PickHandle>('readonly', (s) => s.get('client') as IDBRequest<PickHandle>);
  if (h && !handle) {
    handle = h;
    set({ status: 'saved', file: h.name });
  }
}

async function tick() {
  if (!handle || busy) return;
  busy = true;
  try {
    const f = await handle.getFile();
    const plan = nextRead(offset, f.size);
    const s = glogSnapshot();
    if (plan.from >= f.size) {
      if (s.lastNew !== null && Date.now() - s.lastNew > STALE_MS && s.status === 'live') set({ status: 'stale', error: '' });
      return;
    }
    const got = chunkLines(new Uint8Array(await f.slice(plan.from, f.size).arrayBuffer()), plan.from, plan.skipFirst, (b) => new TextDecoder().decode(b));
    offset = got.offset;
    const events = got.lines.map(parseLine).filter((e): e is LogEvent => e !== null);
    const r = applyEvents(s.data, events, !plan.seed);
    if (r.mapStarts.length && r.data.settings.lootMaps) {
      saveLoot(lootAutoMap(loadLoot(), r.mapStarts, true));
      window.dispatchEvent(new Event(LOOT_EVENT));
    }
    const lastNew = got.lines.length && !plan.seed ? Date.now() : (s.lastNew ?? Date.now());
    const lastLine = lastLineTime(got.lines) ?? s.lastLine ?? null;
    set({ status: 'live', error: '', data: r.data, lastNew, lastLine, whispers: [...r.whispers.reverse(), ...s.whispers].slice(0, 5) });
  } catch {
    set({ status: 'stale', error: 'The file could not be read. It may have moved, or the browser took back permission.' });
  } finally {
    busy = false;
  }
}
function start(h: PickHandle) {
  handle = h;
  offset = -1;
  set({ status: 'live', file: h.name, error: '', lastNew: null, lastLine: null });
  window.clearInterval(timer);
  timer = window.setInterval(() => void tick(), 1500);
  void tick();
}

// Buttons. Each one is pressed by Jerry; nothing here runs by itself except the 1.5 second re-read while connected.
export async function pickLog() {
  const w = window as unknown as PickerWindow;
  if (!w.showOpenFilePicker) return;
  try {
    const [h] = await w.showOpenFilePicker({ multiple: false, startIn: 'documents', types: [{ description: 'Path of Exile 2 log', accept: { 'text/plain': ['.txt'] } }] }).catch((e: unknown) => {
      set({ error: pickError(e) });
      return [] as PickHandle[];
    });
    if (!h) return;
    await idb('readwrite', (s) => s.put(h, 'client'));
    start(h);
  } catch {
    set({});
  }
}
export async function reconnectLog() {
  if (!handle) return pickLog();
  const ok = (await handle.requestPermission?.({ mode: 'read' })) ?? 'granted';
  if (ok === 'granted') start(handle);
  else set({ error: 'The browser did not allow reading the file. Press Reconnect again, or pick the file.' });
}
export async function disconnectLog() {
  window.clearInterval(timer);
  handle = null;
  offset = -1;
  await idb('readwrite', (s) => s.delete('client'));
  set({ status: supported() ? 'none' : 'unsupported', file: '', lastNew: null, lastLine: null, error: '', whispers: [] });
}
export const startNewRun = () => set({ data: newRun(glogSnapshot().data, Date.now()) });
export const stopRun = () => set({ data: finishRun(glogSnapshot().data, Date.now()) });
export const setGlogSettings = (s: Partial<GlogSettings>) => set({ data: { ...glogSnapshot().data, settings: { ...glogSnapshot().data.settings, ...s } } });
export const dismissWhisper = (at: number) => set({ whispers: glogSnapshot().whispers.filter((w) => w.at !== at) });
