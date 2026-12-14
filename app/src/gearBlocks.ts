// GN1: the gear notes as item blocks (item, then the skills it grants, then each skill's supports) and the short lines for a worn item
// that grants no skill. Pure text work from the plan and the import: nothing is fetched, nothing is guessed.
import type { GearItem } from './gear';
import { sumLines } from './itemStats';

export interface GearSkill { name: string; supports: string[] }
export interface GearBlock { name: string; base: string; unique: boolean; skills: GearSkill[]; lines: string[] }

// Switch to false if the game ever shows the colour tags as text: the notes are then written as the same lines without tags.
export const SLOT_TAGS = true;
export const WORN_LINE_MAX = 80;

const n = (v: number): string => Math.round(v).toLocaleString('en-US');
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
// Text that goes inside a tag: no braces, angle brackets or control characters, so it can never open or close a tag.
export const safeText = (s: string): string => s.replace(/[{}<>\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();

// Two short lines for a worn item: its defences, then life, mana, spirit and resistances. A jewellery piece has no defences, so its
// first line is life, mana and spirit and its second the resistances. Empty lines are left out.
export function wornLines(g: GearItem): string[] {
  const { sums } = sumLines(g.lines.map((l) => l.text));
  const defs: [string, number | null][] = [['armour', g.armour], ['evasion', g.evasion], ['energy shield', g.energyShield], ['ward', g.ward]];
  const def = defs.filter(([, v]) => typeof v === 'number' && v > 0).map(([k, v]) => `${k} ${n(v ?? 0)}`);
  // H9: a weapon has no defences, so its first two lines say what it is (the card shows the whole item).
  if (!def.length && /^Weapon [12]/.test(g.slot)) return g.lines.filter((l) => l.kind !== 'rune').slice(0, 2).map((l) => l.text.slice(0, WORN_LINE_MAX));
  const pools: [string, number][] = [['life', sums.life], ['mana', sums.mana], ['spirit', sums.spirit]];
  if (!def.length) pools.push(['energy shield', sums.energyShield]);
  const pool = pools.filter(([, v]) => v > 0).map(([k, v]) => `${k} +${n(v)}`);
  const res = (['fire', 'cold', 'lightning', 'chaos'] as const).filter((k) => sums[k] !== 0).map((k) => `${k} ${n(sums[k])}%`);
  const rows = def.length ? [def, [...pool, ...res]] : [pool, res];
  return rows.filter((r) => r.length).map((r) => cap(r.join(', ')).slice(0, WORN_LINE_MAX)).slice(0, 2);
}

// The note lines for one slot: the item in silver with its base in grey, its own lines in grey, each skill in gold with its supports
// in grey under it, and a blank line between two items.
export function noteLines(bs: GearBlock[]): string[] {
  const out: string[] = [];
  bs.forEach((b, i) => {
    if (i) out.push('');
    const base = b.base && b.base !== b.name ? ` <grey>{(${safeText(b.base)})}` : '';
    out.push(`<silver>{${safeText(b.name)}}${base}`);
    for (const l of b.lines) out.push(`<grey>{${safeText(l)}}`);
    for (const s of b.skills) {
      out.push(`<gold>{${safeText(s.name)}}`);
      if (s.supports.length) out.push(`<grey>{Supports: ${s.supports.map(safeText).join(', ')}}`);
    }
  });
  return out;
}

// The blocks cut to fit: whole items are dropped from the end, then whole skills of a last long item. Never half a line.
export function fitBlocks(bs: GearBlock[], max: number): GearBlock[] {
  let out = bs;
  const len = (x: GearBlock[]): number => noteLines(x).join('\n').length;
  while (out.length > 1 && len(out) > max) out = out.slice(0, -1);
  while (out.length === 1 && out[0].skills.length > 1 && len(out) > max) out = [{ ...out[0], skills: out[0].skills.slice(0, -1) }];
  return out;
}
