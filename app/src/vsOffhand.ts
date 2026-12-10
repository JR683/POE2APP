// VS2: the off hand on the Versus your build card (mockups shots/P11-vs-shield-desktop.png and P11-vs-focus-quiver-desktop.png):
// the slot a shield, buckler, focus or quiver goes in, its block chance, the skills it grants and a quiver's added damage to attacks. Pure.
// The card itself (tiles) is VS3: vsOffhandCard.ts.
import type { ItemBase } from './gameDataLib';
import type { GearItem } from './gear';
import type { ParsedItem } from './itemParser';
import type { VsTone, VsVerdict } from './itemVsBuild';
import type { DefLine } from './itemVsDefence';
import { num } from './itemVsView';
import type { WeaponStats } from './offence/weapon';

export const OFFHAND = ['Shield', 'Buckler', 'Focus', 'Quiver'];
export interface OffhandView {
  place: string; note: string | null; block: { now: number; next: number | null } | null;
  skills: { now: string[]; next: string[] }; bow: { name: string; rate: number; now: number; next: number } | null;
}
export interface OffhandInput { base: ItemBase; bases: ItemBase[]; item: ParsedItem; worn: GearItem | null; slot: string; blockNow: number; blockCap: number; bow: WeaponStats | null; bowName: string }

const LABELS: Record<VsTone, string> = { better: 'Better for your build', mixed: 'Mixed', worse: 'Worse for your build', unknown: "Can't tell" };
const norm = (l: string): string => l.replace(/\(augmented\)|\(implicit\)/gi, '').replace(/\s+/g, ' ').trim();
const INC = /^(\d+)% increased Block chance$/i;
const ADDS = /^Adds (\d+) to (\d+) (Physical|Fire|Cold|Lightning|Chaos) Damage to Attacks$/i;
const GRANT = /^Grants Skill:\s*(?:Level \d+\s+)?(.+)$/i;
const SHIELDS = ['Shield', 'Buckler'];

export const offSlot = (set: number | null | undefined): string => `Weapon 2${set === 2 ? ' Swap' : ''}`;
export const placeOf = (slot: string): string => `off hand, weapon set ${/Swap$/.test(slot) ? 2 : 1}`;
export const grantsOf = (lines: string[]): string[] => lines.map((l) => GRANT.exec(norm(l))?.[1]).filter((x): x is string => !!x);
export const addedAvg = (lines: string[]): number => lines.reduce((s, l) => {
  const m = ADDS.exec(norm(l));
  return m ? s + (Number(m[1]) + Number(m[2])) / 2 : s;
}, 0);

// The item's own "Block chance: N%" header when pasted; else the base block from the game data raised by its increased Block chance
// lines, rounded down. 0 for anything that is not a shield or buckler; null when the saved game data has no base block yet.
export function blockOf(base: ItemBase | undefined, lines: string[], header?: string): number | null {
  const h = Number(/\d+/.exec(header ?? '')?.[0] ?? NaN);
  if (Number.isFinite(h)) return h;
  if (!base) return null;
  if (!SHIELDS.includes(base.itemClass)) return 0;
  if (!base.block) return null;
  const inc = lines.reduce((s, l) => s + Number(INC.exec(norm(l))?.[1] ?? 0), 0);
  return Math.floor(base.block * (1 + inc / 100));
}
// Your block now, less the worn shield's, plus the new one, kept under the cap. Only a shield or buckler blocks, so anything else ends at 0.
export function blockNext(now: number, worn: number | null, next: number | null, cap: number): number | null {
  if (next === 0) return 0;
  if (worn === null || next === null) return null;
  return Math.max(0, Math.min(Math.max(cap, now), now - worn + next));
}

export function offhandView(a: OffhandInput): OffhandView {
  const w = a.worn;
  const wornBase = w ? a.bases.find((x) => x.name === w.base) : undefined;
  const wl = w ? w.lines.map((l) => l.text) : [];
  const nl = [...a.item.grantedSkills.map((g) => `Grants Skill: ${g}`), ...a.item.mods.flatMap((m) => m.text.split(' / '))];
  const head = a.item.properties.find((p) => /^Block chance$/i.test(p.name))?.value;
  const next = blockNext(a.blockNow, w ? blockOf(wornBase, wl) : 0, blockOf(a.base, nl, head), a.blockCap);
  const share = wornBase && wornBase.itemClass !== a.base.itemClass && OFFHAND.includes(wornBase.itemClass);
  const r = a.bow ? a.bow.attackRate : 0;
  return {
    place: placeOf(a.slot),
    note: share && wornBase ? `A ${a.base.itemClass.toLowerCase()} and a ${wornBase.itemClass.toLowerCase()} share the off hand.` : null,
    block: a.base.itemClass === 'Quiver' && a.blockNow === 0 ? null : { now: a.blockNow, next },
    skills: { now: grantsOf(wl), next: grantsOf(nl) },
    bow: a.bow ? { name: a.bowName, rate: r, now: a.bow.totalDps + addedAvg(wl) * r, next: a.bow.totalDps + addedAvg(nl) * r } : null,
  };
}

// Block, the skills of the slot and a quiver's bow damage join the defence verdict.
export function offhandGuard(v: VsVerdict, o: OffhandView): VsVerdict {
  const lost = o.skills.now.filter((s) => !o.skills.next.includes(s));
  const got = o.skills.next.filter((s) => !o.skills.now.includes(s));
  const b = o.block;
  const parts: string[] = [];
  if (b && b.next === null) parts.push('Block chance cannot be worked out yet: the saved game data has no base block for this shield. Run the game data fetch once.');
  else if (b && b.next !== null && b.next !== b.now) parts.push(b.next === 0 ? `You lose all block (${b.now}% now).` : `Block chance goes from ${b.now}% to ${b.next}%.`);
  if (lost.length) parts.push(`You also lose ${lost.join(', ')}.`);
  if (got.length) parts.push(`It grants ${got.join(', ')}.`);
  if (o.bow && Math.round(o.bow.next - o.bow.now) !== 0) parts.push(`Added damage to attacks: about ${o.bow.next > o.bow.now ? '+' : '-'}${num(Math.abs(o.bow.next - o.bow.now), 1)} damage a second on ${o.bow.name} (not in the defence numbers).`);
  if (!parts.length) return v;
  const blockDown = !!b && b.next !== null && b.next <= b.now - 5;
  const blockUp = !!b && b.next !== null && b.next >= b.now + 5;
  const allGone = !!b && b.next === 0 && b.now > 0;
  const text = v.tone === 'unknown' && v.headline === "Can't tell" ? parts.join(' ') : `${v.text} ${parts.join(' ')}`;
  let tone: VsTone = v.tone;
  let headline = v.headline;
  if (tone === 'unknown' && v.headline === "Can't tell") {
    tone = lost.length || blockDown ? 'worse' : blockUp || got.length ? 'better' : 'mixed';
    headline = tone === 'worse' ? 'Less block or fewer skills' : tone === 'better' ? 'More block' : 'About the same';
  } else if (allGone && lost.length) {
    tone = 'worse';
    headline = 'You lose block and a skill';
  } else if (tone === 'better' && (lost.length || blockDown)) {
    tone = 'mixed';
    headline = `Safer, but you lose ${lost.length ? lost.join(', ') : 'block'}`;
  }
  return { tone, label: LABELS[tone], headline, text };
}

// In the lines list, the off hand's block, skill and (for a bow) added damage lines point to their tile instead of saying "not worked out".
export function offNotes(off: boolean, lines: DefLine[], bow: boolean): DefLine[] {
  if (!off) return lines;
  const tile = (t: string): string | null => (GRANT.test(t) ? 'Skills from this slot' : INC.test(t) ? 'Block chance' : bow && ADDS.test(t) ? 'Bow damage a second' : null);
  return lines.map((l) => {
    const n = tile(norm(l.line));
    return n ? { ...l, note: `in the ${n} tile` } : l;
  });
}
