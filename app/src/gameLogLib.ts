// GLOG1: Game Log maths. Lines come from the Client.txt Jerry picks himself; nothing is sent anywhere and nothing touches the game.
// Saved in this browser only (localStorage, version 1). Whisper text is never saved.
import type { Store } from './pobImport';
import { newMap } from './lootLib';
import type { LootData } from './lootLib';

export const GLOG_KEY = 'poe2app.gamelog';
export const LOOT_EVENT = 'poe2app-loot';
export const TAIL_BYTES = 262144;
export const MAX_READ = 1048576;
export const STALE_MS = 30 * 60000;
export const QUIET_MS = 5 * 60000;
export const MAP_MIN_LEVEL = 65;
export const MAX_RUNS = 50;
export type LogEvent =
  | { kind: 'area'; at: number; level: number; id: string; seed: string }
  | { kind: 'zone'; at: number; zone: string }
  | { kind: 'level'; at: number; name: string; cls: string; level: number }
  | { kind: 'slain'; at: number; name: string }
  | { kind: 'whisper'; at: number; dir: 'from' | 'to' | ''; name: string; text: string };
export interface Zone { name: string; id: string; level: number | null; seed: string; since: number; map: boolean; town: boolean }
export interface Split { zone: string; level: number | null; start: number; end: number | null; deaths: number; map: boolean; town: boolean }
export interface Death { at: number; zone: string; level: number | null }
export interface Run { id: string; start: number; end: number | null; splits: Split[]; deaths: Death[]; from: number | null; to: number | null }
export interface GlogSettings { lootMaps: boolean; whispers: boolean; name: string }
export interface GlogData { version: 1; settings: GlogSettings; char: string; cls: string; level: number | null; zone: Zone | null; mapSeed: string; run: Run | null; past: Run[] }
export interface Whisper { at: number; dir: 'from' | 'to' | ''; name: string; text: string }
export type GlogStatus = 'unsupported' | 'none' | 'saved' | 'live' | 'stale';
export interface GlogLive { status: GlogStatus; file: string; lastNew: number | null; lastLine?: number | null; error: string; data: GlogData; whispers: Whisper[] }
type Rec = Record<string, unknown>;

// One log line to one event, or null. Chat is checked first, so a chat message can never fake a zone, level-up or death.
const LINE = /^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)[^[]*\[[^\]]*\] ?(.*)$/;
export function parseLine(line: string): LogEvent | null {
  const m = LINE.exec(line.replace(/\r$/, ''));
  if (!m) return null;
  const at = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
  const msg = m[7];
  const w = /^@(From |To )?(?:<[^>]*> )?([^\s:]+): (.*)$/.exec(msg);
  if (w) return { kind: 'whisper', at, dir: w[1] === 'From ' ? 'from' : w[1] === 'To ' ? 'to' : '', name: w[2], text: w[3].slice(0, 300) };
  if (/^[#$&%@<]/.test(msg) || /^[^\s:[]+: /.test(msg)) return null;
  let r = /^Generating level (\d+) area "([^"]+)" with seed (\d+)/.exec(msg);
  if (r) return { kind: 'area', at, level: +r[1], id: r[2], seed: r[3] };
  r = /^\[SCENE\] Set Source \[(.+)\]$/.exec(msg);
  if (r) return r[1] === '(null)' || r[1] === '(unknown)' || /^Act \d+$/.test(r[1]) ? null : { kind: 'zone', at, zone: r[1].trim() };
  r = /^: You have entered (.+?)\.?$/.exec(msg);
  if (r) return { kind: 'zone', at, zone: r[1].trim() };
  r = /^: (\S+) \((.+?)\) is now level (\d+)$/.exec(msg);
  if (r) return { kind: 'level', at, name: r[1], cls: r[2], level: +r[3] };
  r = /^: (\S+) has been slain\.?$/.exec(msg);
  return r ? { kind: 'slain', at, name: r[1] } : null;
}

// GLOGFIX1: the time written on a log line, and the clock the page shows. The clock runs while the log gets new lines. When it has been quiet for
// QUIET_MS (the game looks closed) it stops at the last line seen, so Time in zone and the run timer do not keep counting after the game is closed.
export function lineTime(line: string): number | null {
  const m = LINE.exec(line.replace(/\r$/, ''));
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : null;
}
export function lastLineTime(lines: string[]): number | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const t = lineTime(lines[i]);
    if (t !== null) return t;
  }
  return null;
}
export function logClock(lastSeen: number | null, now: number): { at: number; quiet: boolean } {
  if (lastSeen === null || now - lastSeen <= QUIET_MS) return { at: now, quiet: false };
  return { at: lastSeen, quiet: true };
}

// XP rule from the community wiki, to be checked against 1.0: full XP within 3 levels, plus 1 for every 16 character levels.
export const safeRange = (level: number): number => 3 + Math.floor(level / 16);
export function xpCheck(level: number | null, area: number | null): { state: 'ok' | 'high' | 'low'; range: number; lo: number; hi: number } | null {
  if (!level || !area) return null;
  const range = safeRange(level);
  const d = area - level;
  return { state: Math.abs(d) <= range ? 'ok' : d > 0 ? 'high' : 'low', range, lo: level - range, hi: level + range };
}

// Towns, hideouts and maps. One place to change after 1.0 brings real area data.
export const isTown = (id: string, name: string): boolean => /hideout/i.test(`${id} ${name}`) || /_town$/i.test(id) || /encampment|kingsmarch/i.test(name);
export const isMapZone = (level: number | null, id: string, name: string): boolean => (level ?? 0) >= MAP_MIN_LEVEL && !isTown(id, name);

// Incremental reading: where to read from, and the whole lines in what was read.
export function nextRead(offset: number, size: number): { from: number; seed: boolean; skipFirst: boolean } {
  if (offset < 0 || size < offset) {
    const from = Math.max(0, size - (offset < 0 ? TAIL_BYTES : MAX_READ));
    return { from, seed: offset < 0, skipFirst: from > 0 };
  }
  const from = Math.max(offset, size - MAX_READ);
  return { from, seed: false, skipFirst: from > offset };
}
export function chunkLines(bytes: Uint8Array, from: number, skipFirst: boolean, decode: (b: Uint8Array) => string): { lines: string[]; offset: number } {
  const end = bytes.lastIndexOf(10) + 1;
  const lines = decode(bytes.subarray(0, end)).split('\n').map((l) => l.replace(/\r$/, ''));
  if (skipFirst) lines.shift();
  return { lines: lines.filter((l) => l.length > 0), offset: from + end };
}

export const DEFAULT_SETTINGS: GlogSettings = { lootMaps: true, whispers: true, name: '' };
export const emptyGlog = (): GlogData => ({ version: 1, settings: { ...DEFAULT_SETTINGS }, char: '', cls: '', level: null, zone: null, mapSeed: '', run: null, past: [] });
const split = (z: Zone): Split => ({ zone: z.name, level: z.level, start: z.since, end: null, deaths: 0, map: z.map, town: z.town });
const startRun = (z: Zone, level: number | null): Run => ({ id: `r${z.since}`, start: z.since, end: null, splits: [split(z)], deaths: [], from: level, to: level });
const endAt = (now: number) => (s: Split): Split => (s.end === null ? { ...s, end: now } : s);
export const finishRun = (d: GlogData, now: number): GlogData => (d.run ? { ...d, run: null, past: [{ ...d.run, end: now, splits: d.run.splits.map(endAt(now)) }, ...d.past].slice(0, MAX_RUNS) } : d);
export function newRun(d: GlogData, now: number): GlogData {
  const f = finishRun(d, now);
  return f.zone ? { ...f, run: startRun({ ...f.zone, since: now }, f.level) } : f;
}
export const deathName = (d: GlogData): string => d.settings.name.trim() || d.char;

// Events in order. Seed events (the file's tail when connecting) only fill in the zone, level and name.
// A live zone change starts a run when none is running. A new map zone (not the same map entered again) goes into mapStarts for the Loot Tracker.
export function applyEvents(data: GlogData, events: LogEvent[], live: boolean): { data: GlogData; mapStarts: number[]; whispers: Whisper[] } {
  let d = data;
  let area: { level: number; id: string; seed: string } | null = null;
  const mapStarts: number[] = [];
  const whispers: Whisper[] = [];
  for (const e of events) {
    if (e.kind === 'area') area = { level: e.level, id: e.id, seed: e.seed };
    else if (e.kind === 'zone') {
      if (!area && d.zone?.name === e.zone) continue;
      const a = area ?? { level: null, id: '', seed: '' };
      area = null;
      const z: Zone = { name: e.zone, id: a.id, level: a.level, seed: a.seed, since: e.at, map: isMapZone(a.level, a.id, e.zone), town: isTown(a.id, e.zone) };
      if (live && z.map && !(z.seed && z.seed === d.mapSeed)) mapStarts.push(e.at);
      const run = !live ? d.run : d.run ? { ...d.run, splits: [...d.run.splits.map(endAt(e.at)), split(z)] } : startRun(z, d.level);
      d = { ...d, zone: z, mapSeed: z.map ? z.seed : d.mapSeed, run };
    } else if (e.kind === 'level') {
      const own = d.settings.name.trim();
      if (own && own !== e.name) continue;
      const run = live && d.run ? { ...d.run, from: d.run.from ?? e.level - 1, to: e.level } : d.run;
      d = { ...d, char: e.name, cls: e.cls, level: e.level, run };
    } else if (e.kind === 'slain') {
      const r = d.run;
      if (!live || !r || !deathName(d) || e.name !== deathName(d)) continue;
      const last = r.splits.length - 1;
      d = { ...d, run: { ...r, deaths: [...r.deaths, { at: e.at, zone: d.zone?.name ?? '?', level: d.level }], splits: r.splits.map((s, i) => (i === last ? { ...s, deaths: s.deaths + 1 } : s)) } };
    } else if (live && d.settings.whispers && e.dir !== 'to') whispers.push({ at: e.at, dir: e.dir, name: e.name, text: e.text });
  }
  return { data: d, mapStarts, whispers };
}

// Run totals for the summary.
export function runSummary(r: Run, now: number): { ms: number; zones: number; maps: number; towns: number; deaths: number; gained: number | null } {
  const gained = r.from !== null && r.to !== null ? r.to - r.from : null;
  return { ms: Math.max(0, (r.end ?? now) - r.start), zones: r.splits.length, maps: r.splits.filter((s) => s.map).length, towns: r.splits.filter((s) => s.town).length, deaths: r.deaths.length, gained };
}

// The Loot Tracker link: each new map zone starts a new map in the running session. An empty last map is reused, not left behind.
export function lootAutoMap(loot: LootData, starts: number[], on: boolean): LootData {
  let d = loot;
  for (const t of on ? starts : []) {
    const s = d.current;
    if (!s) break;
    const last = s.maps[s.maps.length - 1];
    d = last && !last.drops.length ? { ...d, current: { ...s, maps: s.maps.map((m) => (m === last ? { ...m, start: t } : m)) } } : newMap(d, t);
  }
  return d;
}

// Saved record, checked field by field; anything else gives an empty log.
const rec = (x: unknown): Rec => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Rec) : {});
const arr = (x: unknown, n: number): Rec[] => (Array.isArray(x) ? x.slice(0, n).map(rec) : []);
const str = (x: unknown, n: number): string => (typeof x === 'string' ? x.slice(0, n) : '');
const int = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x) : null);
function cleanRun(o: Rec): Run | null {
  const start = int(o.start);
  if (!start) return null;
  const splits = arr(o.splits, 2000).flatMap((s) => (int(s.start) ? [{ zone: str(s.zone, 80) || '?', level: int(s.level), start: int(s.start) as number, end: int(s.end), deaths: int(s.deaths) ?? 0, map: s.map === true, town: s.town === true }] : []));
  const deaths = arr(o.deaths, 2000).flatMap((x) => (int(x.at) ? [{ at: int(x.at) as number, zone: str(x.zone, 80) || '?', level: int(x.level) }] : []));
  return { id: str(o.id, 40) || `r${start}`, start, end: int(o.end), splits, deaths, from: int(o.from), to: int(o.to) };
}
export function cleanGlog(raw: unknown): GlogData {
  const o = rec(raw);
  if (o.version !== 1) return emptyGlog();
  const s = rec(o.settings);
  const z = rec(o.zone);
  const zone = str(z.name, 80) && int(z.since) ? { name: str(z.name, 80), id: str(z.id, 80), level: int(z.level), seed: str(z.seed, 30), since: int(z.since) as number, map: z.map === true, town: z.town === true } : null;
  const past = arr(o.past, MAX_RUNS).map(cleanRun).filter((r): r is Run => r !== null && r.end !== null);
  const settings = { lootMaps: s.lootMaps !== false, whispers: s.whispers !== false, name: str(s.name, 40).trim() };
  return { version: 1, settings, char: str(o.char, 40), cls: str(o.cls, 40), level: int(o.level), zone, mapSeed: str(o.mapSeed, 30), run: o.run ? cleanRun(rec(o.run)) : null, past };
}
function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
export function loadGlog(store: Store | null = browserStore()): GlogData {
  try {
    return cleanGlog(JSON.parse(store?.getItem(GLOG_KEY) ?? 'null'));
  } catch {
    return emptyGlog();
  }
}
export function saveGlog(data: GlogData, store: Store | null = browserStore()): boolean {
  try {
    store?.setItem(GLOG_KEY, JSON.stringify(data));
    return !!store;
  } catch {
    return false;
  }
}
