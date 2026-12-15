// D5: reads "X% of Armour also applies to <type> Damage" and "X% of <type> Damage taken as <type> Damage" from the
// equipped items and socketed jewels of an imported build, and turns them into the hit core's armourAppliesTo and shift.
// H6: the allocated passive tree and ascendancy nodes are read too (treeModLines). Which slots count follows Path of Building 2.
import type { TreeData } from '../treeDataLib';
import { findRule } from './pack';
import { DAMAGE_TYPES, RES_TYPES } from './types';
import type { DmgType, MechanicsPack, ResType } from './types';

export interface ModLine { slot: string; item: string; line: string }
export interface ModShift { from: DmgType; to: DmgType; pct: number }
export interface ModEffect extends ModLine { armour: Partial<Record<ResType, number>>; shift: ModShift[] }
export interface ModSummary {
  armourAppliesTo: Partial<Record<ResType, number>>; shift: ModShift[]; found: ModEffect[]; skipped: ModLine[]; ruleIds: string[];
  recoup: Partial<Record<DmgType, number>>; recoupFound: ModLine[]; // D6a
}

const N = '(\\d+(?:\\.\\d+)?)';
const ARMOUR = new RegExp(`^(?:\\+?${N}% of )?Armour also applies to (Elemental|Fire|Cold|Lightning|Chaos) Damage(?: taken from Hits)?$`, 'i');
const TAKEN = new RegExp(`^${N}% of (Physical|Fire|Cold|Lightning|Chaos|Elemental) Damage (?:from Hits )?taken as (Physical|Fire|Cold|Lightning|Chaos) Damage$`, 'i');
const RANDOM = new RegExp(`^${N}% of Physical Damage from Hits taken as Damage of a Random Element$`, 'i');
// Recoup: only the Life wording is read
const RECOUP = new RegExp(`^${N}% of (?:(Physical|Fire|Cold|Lightning|Chaos|Elemental) )?Damage taken Recouped as Life$`, 'i');
const MAX_LINES = 40;

export const isDefenceModLine = (line: string): boolean => ARMOUR.test(line) || TAKEN.test(line) || RANDOM.test(line) || RECOUP.test(line);
const low = (s: string) => s.toLowerCase();
const list = (v: unknown): string[] => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);

export function classifyMods(lines: ModLine[] | undefined, pack: MechanicsPack): ModSummary {
  const out: ModSummary = { armourAppliesTo: {}, shift: [], found: [], skipped: [], ruleIds: [], recoup: {}, recoupFound: [] };
  const r = findRule(pack, 'mods.gear');
  if (!r || !lines?.length) return out;
  out.ruleIds.push('mods.gear');
  const ele = list(r.params.elementalTypes).filter((t): t is ResType => RES_TYPES.includes(t as ResType));
  const skip = list(r.params.skipSlots);
  const split = typeof r.params.randomElementSplit === 'number' && r.params.randomElementSplit > 0 ? r.params.randomElementSplit : 0;
  const pairs = new Map<string, number>();
  for (const m of lines.slice(0, MAX_LINES * 2)) { // H6: up to 40 gear lines, then the passive tree lines
    const eff: ModEffect = { ...m, armour: {}, shift: [] };
    let a: RegExpExecArray | null;
    let recouped = false;
    if (skip.some((s) => m.slot.startsWith(s))) a = null;
    else if ((a = ARMOUR.exec(m.line))) {
      const pct = a[1] === undefined ? 100 : Number(a[1]);
      for (const t of low(a[2]) === 'elemental' ? ele : [low(a[2]) as ResType]) eff.armour[t] = (eff.armour[t] ?? 0) + pct;
    } else if ((a = TAKEN.exec(m.line))) {
      const to = low(a[3]) as DmgType;
      for (const from of low(a[2]) === 'elemental' ? ele : [low(a[2]) as DmgType]) if (from !== to) eff.shift.push({ from, to, pct: Number(a[1]) });
    } else if ((a = RECOUP.exec(m.line))) {
      recouped = true;
      for (const t of a[2] === undefined ? DAMAGE_TYPES : low(a[2]) === 'elemental' ? ele : [low(a[2]) as DmgType]) out.recoup[t] = (out.recoup[t] ?? 0) + Number(a[1]);
      out.recoupFound.push(m);
    } else if ((a = RANDOM.exec(m.line)) && split) {
      for (const to of ele) eff.shift.push({ from: 'physical', to, pct: Number(a[1]) / split });
    }
    if (recouped) continue;
    if (!Object.keys(eff.armour).length && !eff.shift.length) {
      out.skipped.push(m);
      continue;
    }
    out.found.push(eff);
    for (const [t, v] of Object.entries(eff.armour) as [ResType, number][]) out.armourAppliesTo[t] = (out.armourAppliesTo[t] ?? 0) + v;
    for (const s of eff.shift) pairs.set(`${s.from}>${s.to}`, (pairs.get(`${s.from}>${s.to}`) ?? 0) + s.pct);
  }
  for (const [k, pct] of pairs) {
    const [from, to] = k.split('>') as [DmgType, DmgType];
    out.shift.push({ from, to, pct });
  }
  if (out.shift.length) out.ruleIds.push('shift.taken_as');
  if (Object.keys(out.armourAppliesTo).length) out.ruleIds.push('armour.applies_to_other_types');
  return out;
}

const attr = (s: string, name: string): string | undefined => new RegExp(`\\b${name}="([^"]*)"`).exec(s)?.[1];
const unescapeXml = (s: string): string => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');

// The weapon set Path of Building 2 calculates with: the set of the main skill's socket group, else the item set's own choice.
export function activeWeaponSet(xml: string, useSecond: boolean): 1 | 2 {
  const build = /<Build\b([^>]*)>/.exec(xml);
  const main = Number(build ? attr(build[1], 'mainSocketGroup') : 1) || 1;
  const skills = /<Skills\b([^>]*)>([\s\S]*?)<\/Skills>/.exec(xml);
  let text = skills ? skills[2] : '';
  const sets = [...text.matchAll(/<SkillSet\b([^>]*)>([\s\S]*?)<\/SkillSet>/g)];
  const set = sets.find((m) => attr(m[1], 'id') === attr(skills?.[1] ?? '', 'activeSkillSet')) ?? sets[0];
  if (set) text = set[2];
  const g = [...text.matchAll(/<Skill\s([^>]*)>/g)][main - 1];
  const s1 = g ? attr(g[1], 'set1') : undefined;
  const s2 = g ? attr(g[1], 'set2') : undefined;
  if (!g || (s1 !== 'false' && s2 !== 'false')) return useSecond ? 2 : 1;
  return s2 === 'true' ? 2 : 1;
}

// The mod lines that matter to D5, from the active item set: worn items, the active weapon set, and jewels in allocated sockets.
export function gearModLines(xml: string): ModLine[] {
  const items = /<Items\b([^>]*)>([\s\S]*?)<\/Items>/.exec(xml);
  if (!items) return [];
  const byId = new Map<string, { name: string; lines: string[] }>();
  for (const m of items[2].matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)) {
    const rows = unescapeXml(m[2].replace(/<[^>]*>/g, '')).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const variant = rows.find((l) => l.startsWith('Selected Variant:'))?.split(':')[1]?.trim();
    const lines: string[] = [];
    for (const row of rows) {
      const tags = row.match(/^(\{[^}]*\})*/)?.[0] ?? '';
      const v = /\{variant:([\d,]+)\}/.exec(tags);
      if (v && !(variant && v[1].split(',').includes(variant))) continue;
      const line = row.slice(tags.length).trim();
      if (isDefenceModLine(line)) lines.push(line.slice(0, 120));
    }
    byId.set(attr(m[1], 'id') ?? '', { name: (rows[1] ?? 'Item').slice(0, 60), lines });
  }
  const sets = [...items[2].matchAll(/<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/g)];
  const set = sets.find((m) => attr(m[1], 'id') === attr(items[1], 'activeItemSet')) ?? sets[0];
  if (!set) return [];
  const ws = activeWeaponSet(xml, attr(set[1], 'useSecondWeaponSet') === 'true');
  const out: ModLine[] = [];
  const add = (slot: string, id: string | undefined) => {
    for (const line of (id && id !== '0' && byId.get(id)?.lines) || []) if (out.length < MAX_LINES) out.push({ slot, item: byId.get(id!)!.name, line });
  };
  for (const m of set[2].matchAll(/<Slot\b([^>]*?)\/?>/g)) {
    const slot = unescapeXml(attr(m[1], 'name') ?? '');
    const swap = /^Weapon \d Swap$/.test(slot);
    if (/^Weapon \d/.test(slot) && (swap ? ws !== 2 : ws !== 1)) continue;
    add(swap ? `${slot}, weapon set 2` : slot, attr(m[1], 'itemId'));
  }
  const tree = /<Tree\b([^>]*)>/.exec(xml);
  const specs = [...xml.matchAll(/<Spec\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Spec>)/g)];
  const spec = specs[(Number(tree ? attr(tree[1], 'activeSpec') : 1) || 1) - 1] ?? specs[0];
  if (spec) {
    const alloc = new Set((attr(spec[1], 'nodes') ?? '').split(','));
    for (const s of (spec[2] ?? '').matchAll(/<Socket\b([^>]*?)\/?>/g)) if (alloc.has(attr(s[1], 'nodeId') ?? '-')) add('Jewel socket', attr(s[1], 'itemId'));
  }
  return out;
}

// H6: the defence lines of the allocated passive tree and ascendancy nodes, in tree order. Lines the readers above know go in lines;
// other lines about Armour applying, damage taken as, Recoup or Guard (with a condition, Mana or Energy Shield Recoup, minions,
// Nightguard) go in notCounted, so the Defence tab can name them.
export const TREE_SLOT = 'Passive tree';
const TREE_NEAR = /Armour also applies|taken as|Recouped as|Guard/i;
export function treeModLines(tree: TreeData | null | undefined, nodes: number[] | undefined): { lines: ModLine[]; notCounted: ModLine[] } {
  const out: { lines: ModLine[]; notCounted: ModLine[] } = { lines: [], notCounted: [] };
  if (!tree || !nodes?.length) return out;
  const want = new Set(nodes);
  const nl = String.fromCharCode(10);
  for (const n of tree.nodes) {
    if (!want.has(n[0])) continue;
    for (const row of (n[5] ?? []).join(nl).split(nl)) {
      const line = row.trim().slice(0, 120);
      const m: ModLine = { slot: TREE_SLOT, item: (n[4] || 'Passive').slice(0, 60), line };
      if (isDefenceModLine(line)) out.lines.push(m);
      else if (line && TREE_NEAR.test(line)) out.notCounted.push(m);
    }
  }
  return out;
}

// A saved character's lines, cleaned: only short text that still matches. Missing means saved before D5 (undefined).
export function cleanModLines(raw: unknown): ModLine[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const ok = (v: unknown, n: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= n;
  return raw.filter((m): m is ModLine => !!m && ok(m.slot, 60) && ok(m.item, 60) && ok(m.line, 120) && isDefenceModLine(m.line)).slice(0, MAX_LINES).map((m) => ({ slot: m.slot, item: m.item, line: m.line }));
}
