// LOOT1: Loot Tracker data and maths. Drops are typed in by hand and kept in this browser only (localStorage, version 1).
// Values are stored in Exalted each; Divine comes from the saved price rates when they are there. Nothing is fetched here.
import type { Store } from './pobImport';
import type { PriceData } from './itemCheck';

export const LOOT_KEY = 'poe2app.loot';
export const MAX_PAST = 300;
export interface LootDrop { id: string; at: number; name: string; qty: number; ex: number; unique?: boolean }
export interface LootMap { id: string; name: string; start: number; end: number | null; drops: LootDrop[] }
export interface LootSession { id: string; name: string; start: number; end: number | null; maps: LootMap[] }
export interface LootData { version: 1; current: LootSession | null; past: LootSession[] }
export interface LootPrice { ex: number; unique: boolean }
type Rec = Record<string, unknown>;

const rec = (x: unknown): Rec => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Rec) : {});
const arr = (x: unknown): Rec[] => (Array.isArray(x) ? x.slice(0, 2000).map(rec) : []);
const str = (x: unknown, n: number): string => (typeof x === 'string' ? x.trim().slice(0, n) : '');
const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(x, 1e9) : 0);
const time = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null);
export const emptyLoot = (): LootData => ({ version: 1, current: null, past: [] });
const freshMap = (n: number, now: number): LootMap => ({ id: `m${now}`, name: `Map ${n}`, start: now, end: null, drops: [] });

function cleanDrop(o: Rec): LootDrop | null {
  const [name, at, qty] = [str(o.name, 80), time(o.at), Math.round(num(o.qty))];
  return name && at && qty >= 1 ? { id: str(o.id, 40) || `d${at}`, at, name, qty, ex: num(o.ex), ...(o.unique === true ? { unique: true } : {}) } : null;
}
function cleanSession(o: Rec): LootSession | null {
  const start = time(o.start);
  if (!start) return null;
  const maps = arr(o.maps).flatMap((m, i) => {
    const s = time(m.start);
    return s ? [{ id: str(m.id, 40) || `m${s}`, name: str(m.name, 40) || `Map ${i + 1}`, start: s, end: time(m.end), drops: arr(m.drops).map(cleanDrop).filter((d): d is LootDrop => d !== null) }] : [];
  });
  return { id: str(o.id, 40) || `s${start}`, name: str(o.name, 60) || 'Session', start, end: time(o.end), maps: maps.length ? maps : [freshMap(1, start)] };
}
// A saved record checked field by field; anything else gives an empty tracker.
export function cleanLoot(raw: unknown): LootData {
  const o = rec(raw);
  if (o.version !== 1) return emptyLoot();
  const past = arr(o.past).slice(0, MAX_PAST).map(cleanSession).filter((s): s is LootSession => s !== null && s.end !== null);
  return { version: 1, current: o.current ? cleanSession(rec(o.current)) : null, past };
}
function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
export function loadLoot(store: Store | null = browserStore()): LootData {
  try {
    return cleanLoot(JSON.parse(store?.getItem(LOOT_KEY) ?? 'null'));
  } catch {
    return emptyLoot();
  }
}
export function saveLoot(data: LootData, store: Store | null = browserStore()): boolean {
  try {
    store?.setItem(LOOT_KEY, JSON.stringify(data));
    return !!store;
  } catch {
    return false;
  }
}

// Sessions and maps: each step returns a new record.
export function stopSession(data: LootData, now: number): LootData {
  const s = data.current;
  if (!s) return data;
  const done = { ...s, end: now, maps: s.maps.map((m) => (m.end === null ? { ...m, end: now } : m)) };
  return { ...data, current: null, past: [done, ...data.past].slice(0, MAX_PAST) };
}
export function startSession(data: LootData, name: string, now: number): LootData {
  return { ...stopSession(data, now), current: { id: `s${now}`, name: name.trim().slice(0, 60) || 'Session', start: now, end: null, maps: [freshMap(1, now)] } };
}
export function newMap(data: LootData, now: number): LootData {
  const s = data.current;
  if (!s) return startSession(data, '', now);
  const maps = s.maps.map((m) => (m.end === null ? { ...m, end: now } : m));
  return { ...data, current: { ...s, maps: [...maps, freshMap(maps.length + 1, now)] } };
}
export const renameSession = (data: LootData, name: string): LootData => (data.current ? { ...data, current: { ...data.current, name: name.slice(0, 60) } } : data);
export function addDrop(data: LootData, drop: { name: string; qty: number; ex: number; unique?: boolean }, now: number): LootData {
  const d = cleanDrop({ ...drop, at: now });
  if (!d) return data;
  const s = (data.current ? data : startSession(data, '', now)).current as LootSession;
  const last = s.maps.length - 1;
  return { ...data, current: { ...s, maps: s.maps.map((m, i) => (i === last ? { ...m, drops: [...m.drops, { ...d, id: `d${now}-${m.drops.length}` }] } : m)) } };
}
export function removeDrop(data: LootData, id: string): LootData {
  const s = data.current;
  return s ? { ...data, current: { ...s, maps: s.maps.map((m) => ({ ...m, drops: m.drops.filter((d) => d.id !== id) })) } } : data;
}

// Totals. Per hour is null under one minute, where it would mean nothing.
export const mapTotal = (m: LootMap): number => m.drops.reduce((t, d) => t + d.qty * d.ex, 0);
export const sessionTotal = (s: LootSession): number => s.maps.reduce((t, m) => t + mapTotal(m), 0);
export const dropCount = (s: LootSession): number => s.maps.reduce((t, m) => t + m.drops.length, 0);
export const sessionMs = (s: LootSession, now: number): number => Math.max(0, (s.end ?? now) - s.start);
export const perHour = (total: number, ms: number): number | null => (ms < 60000 ? null : (total * 3600000) / ms);
export function topDrops(s: LootSession, n = 4): { name: string; qty: number; ex: number; unique: boolean }[] {
  const by = new Map<string, { name: string; qty: number; ex: number; unique: boolean }>();
  for (const d of s.maps.flatMap((m) => m.drops)) {
    const t = by.get(d.name) ?? { name: d.name, qty: 0, ex: 0, unique: !!d.unique };
    by.set(d.name, { ...t, qty: t.qty + d.qty, ex: t.ex + d.qty * d.ex });
  }
  return [...by.values()].sort((a, b) => b.ex - a.ex || a.name.localeCompare(b.name)).slice(0, n);
}
export function duration(ms: number): string {
  const m = Math.floor(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

// Exalted per Divine from the saved rates (null when a rate is missing, never a guess), and both ways.
export function exPerDivine(p: PriceData | null): number | null {
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
  const ex = p?.primary === 'exalted' ? 1 : p?.rates.exalted;
  const div = p?.primary === 'divine' ? 1 : p?.rates.divine;
  return p?.primary && ok(ex) && ok(div) ? ex / div : null;
}
export const toDivine = (ex: number, rate: number | null): number | null => (rate ? ex / rate : null);
export const fromDivine = (div: number, rate: number | null): number | null => (rate ? div * rate : null);

// Name to Exalted each, from the saved price lists only; uniques come from the item lists.
export function lootPrices(lists: (PriceData | null)[]): Map<string, LootPrice> {
  const out = new Map<string, LootPrice>();
  for (const p of lists) {
    const ex = p?.primary === 'exalted' ? 1 : p?.rates.exalted;
    if (!p || typeof ex !== 'number' || !(ex > 0)) continue;
    for (const f of p.files) for (const l of f.lines) if (l.name && l.value > 0 && !out.has(l.name)) out.set(l.name, { ex: l.value * ex, unique: f.kind === 'item' });
    const div = exPerDivine(p);
    out.set('Exalted Orb', { ex: 1, unique: false });
    if (div) out.set('Divine Orb', { ex: div, unique: false });
  }
  return out;
}
export function suggest(prices: Map<string, LootPrice>, query: string, n = 8): string[] {
  const q = query.trim().toLowerCase();
  const starts = (s: string): number => (s.toLowerCase().startsWith(q) ? 0 : 1);
  return q.length < 2 ? [] : [...prices.keys()].filter((k) => k.toLowerCase().includes(q)).sort((a, b) => starts(a) - starts(b) || a.localeCompare(b)).slice(0, n);
}

// Backup file: the same record with a header. Loading adds the sessions it does not have yet (a running one comes in stopped).
export const backupText = (data: LootData, now: Date): string => JSON.stringify({ app: 'poe2app', kind: 'loot-backup', savedAt: now.toISOString(), ...data }, null, 2);
export function readBackup(text: string): LootData | null {
  try {
    const o = rec(JSON.parse(text));
    return o.app === 'poe2app' && o.kind === 'loot-backup' && o.version === 1 ? cleanLoot(o) : null;
  } catch {
    return null;
  }
}
export function mergeLoot(data: LootData, add: LootData): { data: LootData; added: number } {
  const have = new Set([data.current?.id, ...data.past.map((s) => s.id)]);
  const last = (s: LootSession): number => Math.max(s.start, ...s.maps.flatMap((m) => m.drops.map((d) => d.at)));
  const fresh = [...add.past, ...(add.current ? [add.current] : [])].filter((s) => !have.has(s.id)).map((s) => ({ ...s, end: s.end ?? last(s) }));
  return { data: { ...data, past: [...data.past, ...fresh].sort((a, b) => b.start - a.start).slice(0, MAX_PAST) }, added: fresh.length };
}
