// P10h: turns a weapon compare (itemVsBuild.ts) into the rows of the Versus your build card. Pure.
import type { ItemBase } from './gameDataLib';
import type { ParsedItem } from './itemParser';
import type { VsTone, VsVerdict, WeaponCompare } from './itemVsBuild';
import type { DefOption } from './itemVsDefence';
import { itemKey } from './itemCheck';

export interface VsTile { label: string; value: string; was: string; delta: string | null; up: boolean }
export interface VsRow { state: 'lose' | 'gain' | 'change' | 'same'; text: string; note: string | null }

export const VERDICT_CLASS: Record<VsTone, string> = { better: 'verdict-keep', mixed: 'verdict-check', worse: 'verdict-skip', unknown: 'verdict-cannot' };
export const isWeaponItem = (item: ParsedItem, bases: ItemBase[]): boolean => !!item.baseType && bases.some((b) => b.name === item.baseType && !!b.weapon);
export const num = (n: number, d = 0): string => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export function delta(p: number | null): string | null {
  if (p === null) return null;
  const r = Math.round(p);
  return `${r > 0 ? '+' : r < 0 ? '-' : ''}${Math.abs(r)}%`;
}

export function weaponTiles(c: WeaponCompare): VsTile[] {
  const a = c.now;
  const b = c.next;
  if (!a || !b) return [];
  const t = (label: string, x: number, y: number, p: number | null, d = 0, unit = ''): VsTile =>
    ({ label, value: num(y, d) + unit, was: num(x, d) + unit, delta: delta(p), up: (p ?? 0) >= 0 });
  return [
    t('Total DPS', a.totalDps, b.totalDps, c.change.total),
    t('Physical DPS', a.physicalDps, b.physicalDps, c.change.physical),
    t('Elemental DPS', a.elementalDps, b.elementalDps, c.change.elemental),
    t('Attacks a second', a.attackRate, b.attackRate, c.change.attackRate, 2),
    t('Critical hit chance', a.critChance, b.critChance, c.change.critChance, 1, '%'),
  ];
}

// Skills first, then the lines; lines that stay the same are left out.
export function weaponRows(c: WeaponCompare): VsRow[] {
  const from = c.now ? c.now.name : 'your weapon';
  const rows: VsRow[] = c.skills.filter((s) => s.state !== 'same').map((s) => ({
    state: s.state === 'lose' ? 'lose' : 'gain',
    text: `Skill: ${s.level ? `Level ${s.level} ` : ''}${s.name}`,
    note: s.state === 'lose' ? `${s.main ? 'your main skill, ' : ''}from ${from}` : 'comes with this weapon',
  }));
  for (const l of c.lines) {
    if (l.state === 'same') continue;
    const note = [l.was ? `was ${l.was}` : '', l.note ?? ''].filter(Boolean).join('; ');
    rows.push({ state: l.state, text: l.line, note: note || null });
  }
  return rows;
}

export interface LastVs { schema: 1; name: string; baseType: string; tone: VsTone; label: string; headline: string; key?: string }
type KeyStore = Pick<Storage, 'getItem' | 'setItem'>;
const VS_KEY = 'poe2app.lastItemVs';
function local(): KeyStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

// P10i: the build verdict of the last pasted item, for the Dashboard. Matched to the last price check by name and base.
// P11c: the Dashboard shows the build verdict only for the same paste, and a ring pick belongs to the paste it was made on.
export const sameItem = (a: { key?: string }, b: { key?: string }): boolean => !!a.key && a.key === b.key;
export const ringPick = (saved: { item: ParsedItem; n: number } | null, item: ParsedItem): number | null => (saved && saved.item === item ? saved.n : null);
export function saveLastVs(item: ParsedItem, v: VsVerdict, store: KeyStore | null = local()): void {
  if (!store) return;
  const last: LastVs = { schema: 1, name: item.name.slice(0, 80), baseType: (item.baseType ?? '').slice(0, 80), tone: v.tone, label: v.label.slice(0, 40), headline: v.headline.slice(0, 120), key: itemKey(item) };
  try {
    store.setItem(VS_KEY, JSON.stringify(last));
  } catch {
    return;
  }
}
export function loadLastVs(store: KeyStore | null = local()): LastVs | null {
  if (!store) return null;
  try {
    const r = JSON.parse(store.getItem(VS_KEY) ?? 'null') as Partial<LastVs> | null;
    if (!r || r.schema !== 1 || typeof r.name !== 'string' || typeof r.baseType !== 'string' || !r.tone || !(r.tone in VERDICT_CLASS)) return null;
    const t = (x: unknown, n: number): string => (typeof x === 'string' ? x.slice(0, n) : '');
    return { schema: 1, name: r.name.slice(0, 80), baseType: r.baseType.slice(0, 80), tone: r.tone, label: t(r.label, 40), headline: t(r.headline, 120), ...(typeof r.key === 'string' ? { key: r.key.slice(0, 16) } : {}) };
  } catch {
    return null;
  }
}

export function defenceRows(o: DefOption): VsRow[] {
  return o.lines.map((l) => {
    const note = [l.was ? `was ${l.was}` : '', l.state === 'lose' && o.worn ? `from ${o.worn.name}` : '', l.kind === 'rune' && l.state !== 'gain' ? 'runes can be moved' : '', l.note ?? ''];
    return { state: l.state, text: l.line, note: note.filter(Boolean).join('; ') || null };
  });
}

export const sumText = (c: WeaponCompare): string | null =>
  c.stats.length ? c.stats.map((s) => `${s.label} ${s.diff > 0 ? '+' : ''}${num(s.diff, Number.isInteger(s.diff) ? 0 : 1)}`).join(', ') : null;
