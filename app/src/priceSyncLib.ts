// Pure helpers for the price sync: no network and no browser objects.
import { parsePriceFile } from './marketLib';
import { parsePriceIndex } from './pricesLib';
import type { PriceIndex } from './pricesLib';
import type { SyncResult } from './priceSource';

export const PUBLISHED_BASE = 'https://jr683.github.io/POE2APP/';
export const publishedUrl = (path: string): string => PUBLISHED_BASE + path.replace(/^\/+/, '');

// GH-3 helpers for the sync screens.
export const STALE_MINUTES = 180;
export const ACTIONS_URL = 'https://github.com/JR683/POE2APP/actions';
export const isPublishedOrigin = (href: string): boolean => href.startsWith(PUBLISHED_BASE);
// "UniqueWeapons" -> "Unique weapons"
export const listLabel = (type: string): string => type.replace(/([a-z])([A-Z])/g, (_, a: string, b: string) => `${a} ${b.toLowerCase()}`);
export function shortAge(min: number): string {
  if (min < 60) return `${min} min`;
  if (min >= 2880) return `${Math.floor(min / 1440)} days`;
  const h = Math.floor(min / 60);
  return min % 60 && h < 10 ? `${h} h ${min % 60} min` : `${h} h`;
}
export const minutesSince = (at: number, nowMs: number): number => Math.max(0, Math.round((nowMs - at) / 60000));

export interface PriceAge { minutes: number | null; newest: number | null; oldest: string | null; stale: boolean }
// The age is the OLDEST usable list's, so a list that keeps failing never looks fresh. oldest names it when it lags the others.
export function priceAge(index: PriceIndex, nowMs: number): PriceAge {
  const lists = index.files.filter((f) => f.ok && f.count > 0).map((f) => ({ type: f.type, at: Date.parse(f.fetchedAt || index.fetchedAt || '') }));
  if (lists.length === 0 || lists.some((l) => Number.isNaN(l.at))) return { minutes: null, newest: null, oldest: null, stale: true };
  lists.sort((a, b) => a.at - b.at);
  const first = lists[0];
  const last = lists[lists.length - 1];
  const minutes = minutesSince(first.at, nowMs);
  return { minutes, newest: minutesSince(last.at, nowMs), oldest: last.at - first.at > 600000 ? listLabel(first.type) : null, stale: minutes > STALE_MINUTES };
}

const FAIL_TEXT: Record<FailKind, [string, string]> = {
  network: ['Could not reach GitHub', 'Check the internet connection and try again.'],
  'not-published': ['The prices are not published yet', 'GitHub has no price files yet (it answered 404).'],
  'bad-data': ['The published prices did not pass the check', 'They were not used.'],
  incomplete: ['The download was incomplete', 'A list could not be fetched, so nothing was saved.'],
  store: ['This browser would not keep the download', 'Try a normal (not private) window.'],
};
export interface SyncMessage { status: SyncResult['status']; title: string; text: string }
export function syncMessage(r: SyncResult, before: string | null, lists: number): SyncMessage {
  if (r.status === 'same') return { status: 'same', title: 'Already the newest', text: "GitHub's copy is the one you have. It updates once an hour." };
  if (r.status === 'failed') {
    const [title, why] = FAIL_TEXT[r.kind];
    return { status: 'failed', title, text: `${why} Your saved prices are unchanged.${r.detail ? ` (Detail: ${r.detail}.)` : ''}` };
  }
  const moved = before && before !== r.league ? `New league: ${r.league} (you had ${before}). ` : '';
  return { status: 'saved', title: 'Done', text: `${moved}Downloaded ${lists} lists and saved them on this PC. Item Analyzer and Market Intel now use them.` };
}
// One row per price list for Settings: its age and whether it was updated, kept from before (its update failed) or not updated.
export interface ListRow { label: string; count: number; minutes: number | null; state: 'updated' | 'kept' | 'none'; item: boolean }
export function listRows(index: PriceIndex, nowMs: number): ListRow[] {
  const top = Date.parse(index.fetchedAt || '');
  return index.files.map((f) => {
    const at = Date.parse(f.fetchedAt || index.fetchedAt || '');
    const usable = f.ok && f.count > 0 && !Number.isNaN(at);
    return { label: listLabel(f.type), count: f.count, minutes: usable ? minutesSince(at, nowMs) : null, state: !usable ? 'none' : at < top ? 'kept' : 'updated', item: f.kind === 'item' };
  });
}
export type SourceKind = 'downloaded' | 'bundled';
// The newer price time wins; a tie, or a downloaded time that cannot be read, goes to the bundled copy.
export function chooseSource(bundledAt: string | null, downloadedAt: string | null): SourceKind {
  const b = bundledAt ? Date.parse(bundledAt) : NaN;
  const d = downloadedAt ? Date.parse(downloadedAt) : NaN;
  if (Number.isNaN(d)) return 'bundled';
  return Number.isNaN(b) || d > b ? 'downloaded' : 'bundled';
}

export type FailKind = 'network' | 'not-published' | 'bad-data' | 'incomplete' | 'store';

export type SnapshotCheck = { ok: true; index: PriceIndex } | { ok: false; kind: FailKind; detail: string };
const no = (kind: FailKind, detail: string): SnapshotCheck => ({ ok: false, kind, detail });

// All or nothing: every list the index marks ok must be present, readable and not empty, and be for the league the INDEX names
// (not the league of the copy kept before), so a league change is accepted but a mixed set never is.
export function checkSnapshot(indexText: string, fileTexts: Record<string, string | null | undefined>): SnapshotCheck {
  const index = parsePriceIndex(indexText);
  if (!index || !index.league || !index.fetchedAt) return no('bad-data', 'unreadable index');
  const wanted = index.files.filter((f) => f.ok && f.count > 0);
  if (!wanted.some((f) => f.kind === 'exchange' && f.type === 'Currency')) return no('incomplete', 'no Currency list');
  for (const entry of wanted) {
    const text = fileTexts[entry.file];
    if (typeof text !== 'string') return no('incomplete', `${entry.file} is missing`);
    const file = parsePriceFile(text);
    if (!file || file.lines.length === 0) return no('bad-data', `${entry.file} is not a usable price list`);
    if (file.league !== index.league) return no('bad-data', `${entry.file} is for ${file.league || 'no league'}, not ${index.league}`);
  }
  return { ok: true, index };
}
