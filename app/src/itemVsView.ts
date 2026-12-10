// P10h: turns a weapon compare (itemVsBuild.ts) into the rows of the Versus your build card. Pure.
import type { ItemBase } from './gameDataLib';
import type { ParsedItem } from './itemParser';
import type { VsTone, WeaponCompare } from './itemVsBuild';

export interface VsTile { label: string; value: string; was: string; delta: string | null; up: boolean }
export interface VsRow { state: 'lose' | 'gain' | 'change'; text: string; note: string | null }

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

export const sumText = (c: WeaponCompare): string | null =>
  c.stats.length ? c.stats.map((s) => `${s.label} ${s.diff > 0 ? '+' : ''}${num(s.diff, Number.isInteger(s.diff) ? 0 : 1)}`).join(', ') : null;
