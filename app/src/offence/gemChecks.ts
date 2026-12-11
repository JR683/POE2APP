// O8b: the Gem checks block under Where the damage comes from (approved mockup O8-B): how many gems have matched
// Path of Building, and the status of each gem in this build. Checked only while a gem's game data is unchanged.
import { ledgerState } from '../gemRulesLib';
import type { VerifiedEntry } from '../gemRulesLib';
import { cursesFor, findSkill } from './curses';
import { enemyPower, providersAt } from './enemyPick';
import type { Basis } from './enemyPick';
import type { GemSet } from './gemLoader';
import { mergeChecks } from './gemLedger';
import { holdersOf, otherView } from './otherView';
import type { ProviderUse } from './providers';
import type { Offence } from './skills';

export type GemStatus = 'checked' | 'changed' | 'unverified' | 'nc';
export interface GemRow {
  names: string[];
  kind: string;
  status: GemStatus;
  why: string;
}
export interface GemTile {
  label: string;
  value: number;
  sub: string;
}
export interface GemChecksView {
  patch: string;
  tiles: GemTile[];
  rows: GemRow[];
}
interface Raw {
  name: string;
  id: string | null;
  kind: string;
  status: GemStatus;
  why: string;
}

const NONE = 'no build has matched it yet';
const NONE_MANY = 'no build has matched them yet';
const PLURAL: Record<string, string> = { [NONE]: NONE_MANY };

function gemId(set: GemSet, id: string | null | undefined, name: string): string | null {
  return findSkill(set, id, name)?.gem.id ?? set.gems?.gems.find((x) => x.name === name)?.id ?? null;
}
function supportId(set: GemSet, name: string): string | null {
  return set.gems?.gems.find((x) => x.support && x.name === name)?.id ?? null;
}

// The status of one gem from the shared and device checks.
function statusOf(
  id: string | null,
  set: GemSet,
  entries: VerifiedEntry[],
): { status: GemStatus; why: string } {
  const e = id ? entries.find((x) => x.gem === id) : undefined;
  const st = e && set.gems ? ledgerState(e, set.gems) : null;
  if (e && st === 'checked') return { status: 'checked', why: `matched Path of Building on ${e.checkedAt}` };
  if (st === 'changed')
    return { status: 'changed', why: 'its game data changed since it was checked; check it again' };
  return { status: 'unverified', why: NONE };
}
function raw(set: GemSet, entries: VerifiedEntry[], name: string, id: string | null, kind: string): Raw {
  return { name, id, kind, ...statusOf(id, set, entries) };
}
function kindOf(set: GemSet, name: string): string {
  const tags = (findSkill(set, null, name)?.gem.tags ?? []).map((t) => t.toLowerCase());
  if (tags.includes('warcry') || / Cry$/.test(name)) return 'warcry';
  if (tags.includes('herald') || name.startsWith('Herald')) return 'herald';
  return 'skill';
}
function counted(u: ProviderUse): boolean {
  return u.gains.length > 0 || u.events.length > 0 || !!u.own || !!u.after;
}
function providerRow(b: Basis, u: ProviderUse, entries: VerifiedEntry[]): Raw {
  const kind = kindOf(b.set, u.source);
  const id = gemId(b.set, null, u.source);
  if (!counted(u)) {
    const why = (u.later[0] ?? 'it is not worked out yet').replace(`${u.source} is `, 'it is ');
    return { name: u.source, id, kind, status: 'nc', why };
  }
  const r = raw(b.set, entries, u.source, id, kind);
  const never = u.events.filter((e) => !e.pobCounts).map((e) => e.label);
  const tail = never.map((l) => `; ${l} can never be checked (Path of Building does not count it)`).join('');
  return { ...r, why: r.why + tail };
}
// Rows next to each other with the same status and reason become one row (Blasphemy, Vulnerability).
function merge(group: Raw[]): GemRow[] {
  const out: GemRow[] = [];
  for (const r of group) {
    const last = out[out.length - 1];
    const sameWhy = last && last.status === r.status && (last.why === r.why || last.why === PLURAL[r.why]);
    if (last && sameWhy) {
      last.names.push(r.name);
      if (!last.kind.split(' and ').includes(r.kind)) last.kind = `${last.kind} and ${r.kind}`;
      last.why = PLURAL[r.why] ?? r.why;
    } else {
      out.push({ names: [r.name], kind: r.kind, status: r.status, why: r.why });
    }
  }
  return out;
}

// The Gem checks block for the shown skill. attack: the shown skill is a weapon attack (its supports are not counted).
export function gemChecks(b: Basis, name: string, attack: boolean, device: VerifiedEntry[], open?: string[]): GemChecksView {
  const set = b.set;
  const entries = mergeChecks(set.verified, device).entries;
  const g = b.o.groups.find((x) => x.name === name);
  const groups: Raw[][] = [[raw(set, entries, name, gemId(set, g?.gemId, name), 'skill')]];
  const sups = g?.supports ?? [];
  if (sups.length && attack && !open) {
    const why = 'supports on weapon attacks are not counted yet';
    groups.push(sups.map((s) => ({ name: s, id: supportId(set, s), kind: 'supports', status: 'nc', why })));
  } else if (sups.length) {
    // HIT5: on a weapon attack only the supports the card lists as not worked out yet are not counted here.
    const part = 'part of this support is not worked out yet, or it is not in the gem data';
    groups.push(sups.map((s) => (open?.includes(s) ? { name: s, id: supportId(set, s), kind: 'supports', status: 'nc' as const, why: part } : raw(set, entries, s, supportId(set, s), 'supports'))));
  }
  for (const u of providersAt(b, enemyPower(b))) groups.push([providerRow(b, u, entries)]);
  const found = cursesFor(b.o, set).curses;
  const extra = new Map(otherView(b).curses.map((c) => [c.gem, c.extra]));
  const curseRow = (c: (typeof found)[number]): Raw => {
    const x = extra.get(c.name) ?? '';
    const none = !c.armour && Object.keys(c.res).length === 0;
    if (x && none) {
      return {
        name: c.name,
        id: gemId(set, null, c.name),
        kind: 'curse',
        status: 'nc',
        why: x.replace(' not worked', ' is not worked'),
      };
    }
    return raw(set, entries, c.name, gemId(set, null, c.name), 'curse');
  };
  const hs = holdersOf(b, found);
  for (const h of hs)
    groups.push([
      raw(set, entries, h.g.name, gemId(set, h.g.gemId, h.g.name), 'curse aura'),
      ...h.held.map(curseRow),
    ]);
  for (const c of found.filter((c) => !hs.some((h) => h.held.includes(c)))) groups.push([curseRow(c)]);
  const rows = groups.flatMap(merge);
  const gems = set.gems;
  const states = gems ? entries.map((e) => ledgerState(e, gems)) : [];
  const checked = states.filter((s) => s === 'checked').length;
  const changed = states.filter((s) => s === 'changed').length;
  const nc = rows.filter((r) => r.status === 'nc').reduce((n, r) => n + r.names.length, 0);
  return {
    patch: gems?.dataPatch ?? 'unknown',
    tiles: [
      { label: 'Checked', value: checked, sub: 'matched Path of Building' },
      {
        label: 'Unverified',
        value: Math.max(0, (gems?.gems.length ?? 0) - checked - changed),
        sub: 'gems in the data, never matched yet',
      },
      { label: 'Changed', value: changed, sub: 're-check after a data refresh' },
      { label: 'Not counted here', value: nc, sub: 'gems in this build the app cannot count yet' },
    ],
    rows,
  };
}

// The gems a match covers: the main skill, its supports, and every other enabled skill and the curses inside them.
export function ledgerIds(o: Offence, set: GemSet, name: string): string[] {
  const ids: (string | null)[] = [];
  for (const g of o.groups) {
    if (g.name !== name && !g.enabled) continue;
    ids.push(gemId(set, g.gemId, g.name));
    if (g.name === name)
      ids.push(...(g.supportIds?.length ? g.supportIds : g.supports.map((s) => supportId(set, s))));
    for (const x of g.extras ?? []) ids.push(gemId(set, null, x.name));
  }
  return [...new Set(ids.filter((x): x is string => !!x))];
}
