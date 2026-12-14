// O7b: one mod pool from the allocated passive nodes (their text from GGG's tree export) and the worn gear, read through the line
// templates (modLinesLib.ts). Weapon lines that the weapon card counts stay there; flasks, charms and the unused weapon set are left out.
// Conditional lines count only when ticked; the ticks are saved in this browser only (localStorage key poe2app.conditions).
import { classifyLine, modApplies } from '../modLinesLib';
import type { LineResult, ModTable } from '../modLinesLib';
import { parseTree } from '../treeDataLib';
import type { CharacterTree, TreeData } from '../treeDataLib';
import type { GearItem } from '../gear';
import type { HitType, SkillKind } from './supportMaths';

export type PoolSource = 'tree' | 'gear';
export interface PoolLine extends LineResult { source: PoolSource; from: string }
export interface ModPool { lines: PoolLine[]; nodes: number; missing: number; items: number; patch: string | null; table: boolean; noTree: boolean; noGear: boolean }
export interface PoolGain { to: HitType; pct: number; from?: HitType[] } // H1-1: pct of the base hit (or of its from types) gained as to
export interface PoolMods { inc: Record<HitType, number>; more: Record<HitType, number>; speedInc: number; critInc?: number; critBonus?: number; critAdd?: number; acc?: number; accInc?: number; pen?: Partial<Record<HitType, number>>; gain?: PoolGain[]; level?: number; added?: Added } // H1-2: level = gem levels, added = flat added damage
export interface PoolInput { tree?: CharacterTree; gear?: GearItem[]; offence?: { weaponSet: 1 | 2 }; weaponClass?: string | null; dual?: boolean } // HIT2: weaponClass = the item class of the weapon (One Hand Mace); O8c: dual = an off hand weapon

export const CONDITIONS_KEY = 'poe2app.conditions';
const each = (n: number): Record<HitType, number> => ({ physical: n, fire: n, cold: n, lightning: n, chaos: n });

// The gear slots that count: no flasks or charms, and only the weapon set the main skill uses.
export function gearCounts(slot: string, weaponSet: 1 | 2): boolean {
  if (/^(Flask|Charm)/.test(slot)) return false;
  if (/^Weapon \d Swap$/.test(slot)) return weaponSet === 2;
  if (/^Weapon \d$/.test(slot)) return weaponSet === 1;
  return true;
}

// HIT2: lines that depend on the weapon ("8% increased Attack Speed with One Handed Weapons") are true or false from the weapon class, not a tick.
const ONE = /^(One Hand \w+|Claw|Dagger|Flail|Spear|Sceptre|Wand)$/;
const FAR = /^(Bow|Crossbow|Wand|Sceptre|Staff)$/;
const KINDS = /^(axe|mace|sword|bow|crossbow|dagger|claw|flail|spear|wand|sceptre|quarterstaff|staff)$/;
// true: the weapon fits; false: it does not; null: not a weapon condition.
export function weaponFits(condition: string, cls: string): boolean | null {
  const m = /^(?:with|while wielding|while using)\s+(?:an?\s+)?(.+)$/i.exec(condition.trim());
  const w = m ? m[1].toLowerCase().replace(/staves$/, 'staff').replace(/s$/, '') : '';
  const one = ONE.test(cls);
  const melee = !FAR.test(cls);
  if (w === 'one handed weapon') return one;
  if (w === 'one handed melee weapon') return one && melee;
  if (w === 'two handed weapon') return !one;
  if (w === 'two handed melee weapon') return !one && melee;
  if (w === 'melee weapon') return melee;
  return KINDS.test(w) ? new RegExp(`^(One Hand |Two Hand )?${w === 'quarterstaff' ? 'warstaff' : w}$`, 'i').test(cls) : null;
}
// O8c: a while Dual Wielding line is true or false from the off hand when the caller knows it.
const DUAL = /^while dual wielding$/i;
function byWeapon(r: LineResult, cls: string | null | undefined, dual?: boolean): LineResult {
  const dw = dual !== undefined && r.status === 'condition' && DUAL.test((r.condition ?? '').trim()) ? dual : null;
  const fits = dw ?? (cls && r.status === 'condition' ? weaponFits(r.condition ?? '', cls) : null);
  if (fits === null) return r;
  return fits ? { ...r, status: 'counted', condition: undefined, why: 'true for your weapon' } : { ...r, status: 'other', why: 'needs another weapon' };
}

export function buildModPool(c: PoolInput, tree: TreeData | null, table: ModTable | null): ModPool {
  const out: ModPool = { lines: [], nodes: 0, missing: 0, items: 0, patch: tree ? tree.patch : null, table: !!table, noTree: !c.tree, noGear: !c.gear };
  if (!table) return out;
  const byId = new Map((tree ? tree.nodes : []).map((n) => [n[0], n] as const));
  for (const id of tree && c.tree ? c.tree.nodes : []) {
    const n = byId.get(id);
    if (!n) out.missing++;
    else {
      out.nodes++;
      for (const s of n[5]) out.lines.push({ ...byWeapon(classifyLine(s, table), c.weaponClass, c.dual), source: 'tree', from: n[4] });
    }
  }
  const ws = c.offence?.weaponSet ?? 1;
  for (const g of c.gear ?? []) {
    if (!gearCounts(g.slot, ws)) continue;
    out.items++;
    const weapon = /^Weapon/.test(g.slot);
    for (const l of g.lines) out.lines.push({ ...byWeapon(classifyLine(l.text, table, weapon), c.weaponClass, c.dual), source: 'gear', from: g.name || g.slot });
  }
  return out;
}

// Does this line count for the skill: a counted line, or a ticked conditional line, that reaches the skill (spell or attack, skill types).
export function lineUsed(l: PoolLine, types: string[], kind: SkillKind, ticked: string[]): boolean {
  return !!l.mod && (l.status === 'counted' || (l.status === 'condition' && ticked.includes(l.line))) && modApplies(l.mod, types, kind);
}

// The mods for one skill: increased adds up, more multiplies, speed adds up.
export function pickPool(lines: PoolLine[], types: string[], kind: SkillKind, ticked: string[] = []): PoolMods {
  const p: PoolMods = { inc: each(0), more: each(1), speedInc: 0 };
  for (const l of lines) {
    const m = l.mod;
    if (!m || !lineUsed(l, types, kind, ticked)) continue;
    if (m.kind === 'inc') for (const t of m.types) p.inc[t] += m.value;
    else if (m.kind === 'more') for (const t of m.types) p.more[t] *= 1 + m.value / 100;
    else if (m.kind === 'speed') p.speedInc += m.value;
    else if (m.kind === 'crit') p.critInc = (p.critInc ?? 0) + m.value; // HIT3
    else if (m.kind === 'critBonus') p.critBonus = (p.critBonus ?? 0) + m.value;
    else if (m.kind === 'critAdd') p.critAdd = (p.critAdd ?? 0) + m.value; // H2-2
    else if (m.kind === 'acc') p.acc = (p.acc ?? 0) + m.value; // H4
    else if (m.kind === 'accInc') p.accInc = (p.accInc ?? 0) + m.value;
    else if (m.kind === 'pen') {
      const pen = (p.pen = p.pen ?? {});
      for (const t of m.types) pen[t] = (pen[t] ?? 0) + m.value; // H1-1
    } else if (m.kind === 'gain') for (const t of m.types) (p.gain = p.gain ?? []).push({ to: t, pct: m.value, ...(m.from ? { from: m.from } : {}) });
    else if (m.kind === 'level') p.level = (p.level ?? 0) + m.value; // H1-2
    else if (m.kind === 'added') {
      const ad = (p.added = p.added ?? {});
      for (const t of m.types) ad[t] = { min: (ad[t]?.min ?? 0) + m.value, max: (ad[t]?.max ?? 0) + (m.max ?? m.value) };
    }
  }
  return p;
}

// DX3a: the mods for a hit that is neither a spell nor an attack (a warcry's own hit): lines that name no spell or attack.
export function pickPlain(lines: PoolLine[], types: string[], ticked: string[] = []): PoolMods {
  return pickPool(lines.filter((l) => !l.mod?.use), types, 'spell', ticked);
}

// O7c: flat added attack damage by type.
export type Added = Partial<Record<HitType, { min: number; max: number }>>;
export function pickAdded(lines: PoolLine[], types: string[], kind: SkillKind, ticked: string[] = []): Added {
  const out: Added = {};
  for (const l of lines) {
    const m = l.mod;
    if (!m || m.kind !== 'added' || !lineUsed(l, types, kind, ticked)) continue;
    for (const t of m.types) {
      const a = out[t] ?? { min: 0, max: 0 };
      out[t] = { min: a.min + m.value, max: a.max + (m.max ?? m.value) };
    }
  }
  return out;
}

interface KeyStore { getItem(key: string): string | null; setItem(key: string, value: string): void }
function browserStore(): KeyStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
export function loadTicks(store: KeyStore | null = browserStore()): string[] {
  try {
    const v: unknown = JSON.parse(store?.getItem(CONDITIONS_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 200).map((x) => x.slice(0, 200)) : [];
  } catch {
    return [];
  }
}
export function saveTicks(list: string[], store: KeyStore | null = browserStore()): void {
  try {
    store?.setItem(CONDITIONS_KEY, JSON.stringify(list.slice(0, 200)));
  } catch {
    // Storage full or blocked: the ticks last until the page closes.
  }
}

// Our own site's tree.json, the same file the Passive tree page reads. Never throws: no tree is null.
export async function loadTree(fetchFn: (u: string, i?: { cache?: 'no-cache' }) => Promise<{ ok: boolean; text: () => Promise<string> }> = (u, i) => fetch(u, i)): Promise<TreeData | null> {
  try {
    const r = await fetchFn('game/tree.json', { cache: 'no-cache' });
    return r.ok ? parseTree(await r.text()) : null;
  } catch {
    return null;
  }
}
