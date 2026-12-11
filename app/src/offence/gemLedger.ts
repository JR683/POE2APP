// O8b: the gem checks kept on this device. A match against Path of Building saves the gems it covered, by fingerprint.
// Only type imports, so node scripts/apply-gem-checks.mjs can import this file as it is.
import type { VerifiedEntry } from '../gemRulesLib';

export const LEDGER_KEY = 'poe2app.gemChecks';
export const LEDGER_KIND = 'poe2app-gem-checks';
export interface LedgerStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}
export interface Merged {
  entries: VerifiedEntry[];
  added: number;
  replaced: number;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v ? v.slice(0, max) : null);

function browserStore(): LedgerStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
function entryOf(x: unknown): VerifiedEntry | null {
  if (!isObj(x)) return null;
  const gem = str(x.gem, 120);
  const fingerprint = str(x.fingerprint, 120);
  const how = str(x.how, 300);
  const checkedAt = str(x.checkedAt, 30);
  const patch = str(x.patch, 30);
  return gem && fingerprint && how && checkedAt && patch ? { gem, fingerprint, how, checkedAt, patch } : null;
}
// The entries of an exported file or of the device store: schema 1, numbers and names only. Null when it is not one.
export function parseChecks(text: string): VerifiedEntry[] | null {
  try {
    const raw: unknown = JSON.parse(text);
    if (!isObj(raw) || raw.schema !== 1 || !Array.isArray(raw.entries)) return null;
    return raw.entries.map(entryOf).filter((e): e is VerifiedEntry => !!e);
  } catch {
    return null;
  }
}
export function exportChecks(entries: VerifiedEntry[]): string {
  return JSON.stringify({ schema: 1, kind: LEDGER_KIND, entries }, null, 2) + '\n';
}
export function loadChecks(store: LedgerStore | null = browserStore()): VerifiedEntry[] {
  try {
    return parseChecks(store?.getItem(LEDGER_KEY) ?? '') ?? [];
  } catch {
    return [];
  }
}
export function saveChecks(entries: VerifiedEntry[], store: LedgerStore | null = browserStore()): void {
  try {
    store?.setItem(LEDGER_KEY, exportChecks(entries));
  } catch {
    return;
  }
}
function same(a: VerifiedEntry, b: VerifiedEntry): boolean {
  return a.fingerprint === b.fingerprint && a.how === b.how && a.checkedAt === b.checkedAt && a.patch === b.patch;
}
// One entry per gem: a new entry for a gem already there replaces it, the same entry again changes nothing.
export function mergeChecks(base: VerifiedEntry[], incoming: VerifiedEntry[]): Merged {
  const entries = [...base];
  let added = 0;
  let replaced = 0;
  for (const e of incoming) {
    const i = entries.findIndex((x) => x.gem === e.gem);
    if (i < 0) {
      entries.push(e);
      added++;
    } else if (!same(entries[i], e)) {
      entries[i] = e;
      replaced++;
    }
  }
  return { entries, added, replaced };
}
// A match: every covered gem with a fingerprint in the data is saved with how it was checked, the day and the data patch.
export function addMatch(
  entries: VerifiedEntry[],
  ids: string[],
  prints: Record<string, string>,
  how: string,
  day: string,
  patch: string,
): Merged {
  const inc = ids
    .filter((id) => !!prints[id])
    .map((gem) => ({ gem, fingerprint: prints[gem], how, checkedAt: day, patch }));
  return mergeChecks(entries, inc);
}
