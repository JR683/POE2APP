// Pure helpers for the price sync: no network and no browser objects.
import { parsePriceFile } from './marketLib';
import { parsePriceIndex } from './pricesLib';
import type { PriceIndex } from './pricesLib';

export const PUBLISHED_BASE = 'https://jr683.github.io/POE2APP/';
export const publishedUrl = (path: string): string => PUBLISHED_BASE + path.replace(/^\/+/, '');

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
