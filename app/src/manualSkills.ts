// SK1a: skills and supports picked in the app (for gems Path of Building does not know yet), saved per character and merged onto the import.
import type { GearItem } from './gear';
import { supportsFor } from './offence/gemLibrary';
import type { GemSet } from './offence/gemLoader';
import type { Offence, OffenceSkill, OffenceWeapon } from './offence/skills';
import type { Character, Store } from './pobImport';

export const MANUAL_KEY = 'poe2app.manualSkills';
export const MAX_SUPPORTS = 5;
export interface ManualSetup { skill: string; level: number; supports: string[]; main: boolean }
export interface GemChoice { name: string; tags: string[]; fits: boolean }
type Saved = Record<string, ManualSetup[]>;
type Who = Pick<Character, 'className' | 'ascendancy'>;

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

// One list per class and ascendancy, so a new import of the same character keeps the picks.
export const charKey = (c: Who): string => (c.className || 'Unknown') + '|' + (c.ascendancy || '');

// Valid setups only: a skill name, level 1 to 40, at most 5 different supports, and one main skill (the first one when none is marked).
export function cleanManual(raw: unknown): ManualSetup[] {
  if (!Array.isArray(raw)) return [];
  const out: ManualSetup[] = [];
  for (const r of raw.slice(0, 12)) {
    const o = (r ?? {}) as Record<string, unknown>;
    const skill = typeof o.skill === 'string' ? o.skill.trim().slice(0, 80) : '';
    if (!skill || out.some((x) => x.skill === skill)) continue;
    const lv = Number(o.level);
    const level = Number.isFinite(lv) ? Math.min(40, Math.max(1, Math.round(lv))) : 1;
    const list = Array.isArray(o.supports) ? o.supports.filter((s): s is string => typeof s === 'string' && s.trim() !== '') : [];
    const supports = [...new Set(list.map((s) => s.trim().slice(0, 80)))].slice(0, MAX_SUPPORTS);
    out.push({ skill, level, supports, main: o.main === true && !out.some((x) => x.main) });
  }
  if (out.length && !out.some((x) => x.main)) out[0].main = true;
  return out;
}

function readAll(store: Store | null): Saved {
  try {
    const raw = JSON.parse(store?.getItem(MANUAL_KEY) ?? 'null') as unknown;
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Saved) : {};
  } catch {
    return {};
  }
}

const listeners = new Set<() => void>();
// Called after every save, so every open tab shows the new picks at once.
export function onManualChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function loadManual(c: Who | null, store: Store | null = browserStore()): ManualSetup[] {
  return c ? cleanManual(readAll(store)[charKey(c)]) : [];
}

// Saves the list (an empty list removes it) and tells the listeners.
export function saveManual(c: Who, list: ManualSetup[], store: Store | null = browserStore()): ManualSetup[] {
  const all = readAll(store);
  const clean = cleanManual(list);
  if (clean.length) all[charKey(c)] = clean;
  else delete all[charKey(c)];
  try {
    store?.setItem(MANUAL_KEY, JSON.stringify(all));
  } catch {
    return clean;
  }
  listeners.forEach((fn) => fn());
  return clean;
}

const weaponFrom = (g: GearItem | undefined): OffenceWeapon | null => (g ? { slot: g.slot, name: g.name, base: g.base, rarity: g.rarity, quality: g.quality, lines: g.lines.map((l) => l.text) } : null);
const groupOf = (m: ManualSetup): OffenceSkill => ({ name: m.skill, level: m.level, supports: m.supports, enabled: true, set1: true, set2: true, slot: null, source: 'manual' });

// The character with the picked setups first (the main one at the top, and the main skill), then the imported groups not picked again.
export function mergeManualSkills<T extends Character>(c: T, list: ManualSetup[]): T {
  const picks = cleanManual(list);
  if (!picks.length) return c;
  const sorted = [...picks.filter((m) => m.main), ...picks.filter((m) => !m.main)];
  const o: Offence = c.offence ?? { main: 1, weaponSet: 1, groups: [], weapon: weaponFrom(c.gear?.find((g) => g.slot === 'Weapon 1')), offhand: weaponFrom(c.gear?.find((g) => g.slot === 'Weapon 2')), stats: {} };
  const kept = o.groups.filter((g) => !sorted.some((m) => m.skill === g.name));
  // SK1b: exported DPS was for the old main skill.
  const same = o.groups[o.main - 1]?.name === sorted[0].skill;
  const stats = same ? o.stats : Object.fromEntries(Object.entries(o.stats).filter(([k]) => !/DPS$|^Average|^Speed$|^Cooldown$/.test(k)));
  return { ...c, mainSkill: sorted[0].skill, offence: { ...o, main: 1, pobMain: undefined, stats, groups: [...sorted.map(groupOf), ...kept] } };
}

const has = (s: string, q: string): boolean => s.toLowerCase().includes(q.trim().toLowerCase());

// Active skill gems from the app's own gem data, matched by name or tag.
export function activeChoices(set: GemSet | null | undefined, query = '', limit = 40): GemChoice[] {
  const effects = new Set((set?.skills?.skills ?? []).map((s) => s.effect));
  return (set?.gems?.gems ?? [])
    .filter((g) => !g.support && effects.has(g.effect) && (!query.trim() || has(g.name, query) || g.tags.some((t) => has(t, query))))
    .map((g) => ({ name: g.name, tags: g.tags, fits: true }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, limit);
}

// Supports for a skill: the ones that fit come first; already picked ones are left out.
export function supportChoices(set: GemSet | null | undefined, skill: string, picked: string[] = [], query = '', limit = 40): GemChoice[] {
  return supportsFor(set, skill)
    .filter((r) => !picked.includes(r.name) && (!query.trim() || has(r.name, query)))
    .map((r) => ({ name: r.name, tags: [], fits: r.fits }))
    .slice(0, limit);
}

// Small list edits for the picker.
export function addSetup(list: ManualSetup[], skill: string, level: number): ManualSetup[] {
  return cleanManual([...list, { skill, level, supports: [], main: !list.length }]);
}
export function removeSetup(list: ManualSetup[], skill: string): ManualSetup[] {
  return cleanManual(list.filter((m) => m.skill !== skill));
}
export function setLevel(list: ManualSetup[], skill: string, level: number): ManualSetup[] {
  return cleanManual(list.map((m) => (m.skill === skill ? { ...m, level } : m)));
}
// A starting gem level for the character level (about one gem level per 3.5 character levels, 1 to 20).
export const defaultLevel = (charLevel: number): number => Math.min(20, Math.max(1, Math.floor((charLevel || 1) / 3.5) + 1));
export function setMain(list: ManualSetup[], skill: string): ManualSetup[] {
  return list.map((m) => ({ ...m, main: m.skill === skill }));
}
export function toggleSupport(list: ManualSetup[], skill: string, support: string): ManualSetup[] {
  return cleanManual(list.map((m) => (m.skill !== skill ? m : { ...m, supports: m.supports.includes(support) ? m.supports.filter((s) => s !== support) : [...m.supports, support] })));
}
