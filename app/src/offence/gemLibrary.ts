// G1a: the data behind the Skill & Supports browser in the Build Planner (approved mockups GEMS-G-A, the browser, and GEMS-G-C, supports that fit).
// Plain data only, no screen: the gem list with search, type and tag filters, one gem's details (its tags, colour, cast time, base damage
// by level and other numbers), and which supports fit a skill and why not. Every value comes from the saved gem data (Path of Building's
// gem files) and the gem rules; nothing is typed in. The setup compare (GEMS-G-B) and the slots (GEMS-G-C right side) come later.
import { supportFits, typesMatch } from '../gemDataLib';
import { classifyStat } from '../gemRulesLib';
import type { ActiveEntry, GemEntry, PerLevel, SupportEntry } from '../gemDataLib';
import type { GemSet } from './gemLoader';
import { statWords, supportLine } from './planSkillsView';
import { fxOf } from './supportsView';
import type { SupMark } from './planSkillsView';
import { HIT_TYPES, valueAt } from './supportMaths';
import type { HitType } from './supportMaths';

export type GemKind = 'skill' | 'support';
export type GemColour = 'str' | 'dex' | 'int' | 'white';
export interface LibRow { id: string; name: string; kind: GemKind; colour: GemColour; tags: string[]; sub: string; tier: number; maxLevel: number; effect: string }
export interface Library { rows: LibRow[]; skills: number; supports: number; patch: string | null }
export interface LibFilter { query?: string; kind?: GemKind; tags?: string[] }
export interface LibList { rows: LibRow[]; shown: number; total: number; count: string }
export interface LevelRow { level: number; min: Partial<Record<HitType, number>>; max: Partial<Record<HitType, number>>; average: number }
export interface SkillDetail { kind: 'skill'; row: LibRow; attribute: string; types: string[]; line: string; castTime: number | null; damage: HitType[]; levels: LevelRow[]; other: string[] }
export interface SupportDetail { kind: 'support'; row: LibRow; attribute: string; does: string; mark: SupMark; needs: string; notWith: string }
export interface FitRow { name: string; id: string; fits: boolean; why: string; does: string }

export const COLOUR_WORD: Record<GemColour, string> = { str: 'Strength', dex: 'Dexterity', int: 'Intelligence', white: '' };
const HIDDEN = ['support', 'grants_active_skill', 'strength', 'dexterity', 'intelligence', 'lineage'];
const TAG_WORD: Record<string, string> = { area: 'AoE', aoe: 'AoE', physical: 'Physical', critical: 'Critical', projectile: 'Projectile', duration: 'Duration' };
const DMG = /^(?:spell|secondary|attack)_(minimum|maximum)_base_(physical|fire|cold|lightning|chaos)_damage$/;
const LEVELS = [1, 10, 20];
const FX = ['more', 'inc', 'speedInc', 'speedMore', 'projectiles', 'chains', 'extraArea', 'extraUse', 'noCrit', 'noDamage', 'penetrate', 'gainAs', 'chainMore'];

// A tag key from the gem data in words (area becomes AoE, cold_skill becomes Cold Skill).
export const tagWord = (t: string): string => TAG_WORD[t] ?? t.split('_').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
// A skill type id in words (CrossbowAmmoSkill becomes Crossbow Ammo Skill).
export const typeWord = (t: string): string => t.replace(/([a-z])([A-Z])/g, '$1 $2');
// The gem colour from its attribute weights; a gem with none is white.
export function colourOf(req: [number, number, number]): GemColour {
  const top = Math.max(...req);
  if (!(top > 0)) return 'white';
  return req[0] === top ? 'str' : req[1] === top ? 'dex' : 'int';
}
// A skill type list (AND, OR and NOT after their operands, the rest joined by OR) in words, as the mockup says it: "Projectile or Chains".
export function typesText(list: string[]): string {
  const st: string[] = [];
  for (const t of list) {
    if (t === 'AND' || t === 'OR') {
      const b = st.pop() ?? '';
      const a = st.pop() ?? '';
      st.push(a + (t === 'AND' ? ' and ' : ' or ') + b);
    } else if (t === 'NOT') st.push('not ' + (st.pop() ?? ''));
    else st.push(typeWord(t));
  }
  return st.join(' or ');
}
const rowOf = (g: GemEntry): LibRow => {
  const tags = g.tags.filter((t) => !HIDDEN.includes(t)).map(tagWord);
  return { id: g.id, name: g.name, kind: g.support ? 'support' : 'skill', colour: colourOf(g.req), tags, sub: tags.join(' \u00b7 '), tier: g.tier, maxLevel: g.maxLevel, effect: g.effect };
};

// Every gem of the saved data, skills first, each sorted by name. An empty library when the data is not loaded.
export function buildLibrary(set: GemSet | null | undefined): Library {
  const gems = set?.gems?.gems ?? [];
  const rows = gems.map(rowOf).sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'skill' ? -1 : 1));
  const skills = rows.filter((r) => r.kind === 'skill').length;
  return { rows, skills, supports: rows.length - skills, patch: set?.gems?.dataPatch ?? null };
}
// The rows that match: the name or a tag holds the search text, the type, and every picked tag. The count line reads "11 of 454 skills".
export function filterLibrary(lib: Library, f: LibFilter = {}): LibList {
  const q = (f.query ?? '').trim().toLowerCase();
  const want = (f.tags ?? []).map((t) => t.toLowerCase());
  const pool = f.kind ? lib.rows.filter((r) => r.kind === f.kind) : lib.rows;
  const rows = pool.filter((r) => {
    const tags = r.tags.map((t) => t.toLowerCase());
    if (q && !r.name.toLowerCase().includes(q) && !tags.some((t) => t.includes(q))) return false;
    return want.every((t) => tags.includes(t));
  });
  const word = f.kind === 'skill' ? 'skills' : f.kind === 'support' ? 'supports' : 'gems';
  const count = `${rows.length} of ${pool.length} ${word}${lib.patch ? ' \u00b7 data ' + lib.patch : ''}`;
  return { rows, shown: rows.length, total: pool.length, count };
}
// The tag chips for one type: every tag it uses, the most used first.
export function tagChips(lib: Library, kind?: GemKind): { tag: string; count: number }[] {
  const n = new Map<string, number>();
  for (const r of lib.rows) if (!kind || r.kind === kind) for (const t of r.tags) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
// The levels the detail table shows: 1, 10, 20 and the gem's top level, those the gem has.
export const tableLevels = (maxLevel: number): number[] => [...new Set([...LEVELS, maxLevel])].filter((l) => l >= 1 && l <= Math.max(1, maxLevel)).sort((a, b) => a - b);
const words = (stat: string): string => {
  const w = stat.replace(/^(base_|active_skill_|skill_)/, '').replace(/_?[+-]?%_?/g, ' ').replace(/_/g, ' ').trim();
  return w ? w[0].toUpperCase() + w.slice(1) : stat;
};
function levelRows(sk: ActiveEntry, levels: number[]): { damage: HitType[]; rows: LevelRow[] } {
  const stats = sk.sets[0]?.stats ?? [];
  const parts = stats.map((s) => ({ m: DMG.exec(s.stat), v: s.values as PerLevel })).filter((x) => !!x.m);
  const damage = HIT_TYPES.filter((t) => parts.some((p) => p.m![2] === t));
  if (!damage.length) return { damage, rows: [] };
  const rows = levels.map((level) => {
    const min: Partial<Record<HitType, number>> = {};
    const max: Partial<Record<HitType, number>> = {};
    for (const p of parts) {
      const side = p.m![1] === 'minimum' ? min : max;
      const t = p.m![2] as HitType;
      side[t] = (side[t] ?? 0) + valueAt(p.v, level);
    }
    const average = damage.reduce((n, t) => n + ((min[t] ?? 0) + (max[t] ?? 0)) / 2, 0);
    return { level, min, max, average };
  });
  return { damage, rows };
}
// One gem's details, or null when the id is not in the data.
export function gemDetail(set: GemSet | null | undefined, id: string): SkillDetail | SupportDetail | null {
  const g = set?.gems?.gems.find((x) => x.id === id);
  if (!g) return null;
  const row = rowOf(g);
  const attribute = COLOUR_WORD[row.colour];
  if (row.kind === 'support') {
    const s = set?.gems?.supports.find((x) => x.effect === g.effect || x.name === g.name);
    const l = supportLine(g.name, 1, set ?? null);
    return { kind: 'support', row, attribute, does: s ? doesText(s, set) || l.text : l.text, mark: l.mark, needs: s && s.requires.length ? typesText(s.requires) : '', notWith: s && s.excludes.length ? typesText(s.excludes) : '' };
  }
  const sk = set?.skills?.skills.find((x) => x.effect === g.effect) ?? set?.skills?.skills.find((x) => x.name === g.name);
  const types = sk ? sk.types.map(typeWord) : [];
  const lv = sk ? levelRows(sk, tableLevels(g.maxLevel)) : { damage: [], rows: [] };
  const other = sk ? [...new Set((sk.sets[0]?.stats ?? []).filter((s) => !DMG.test(s.stat)).map((s) => words(s.stat)))].slice(0, 12) : [];
  return { kind: 'skill', row, attribute, types, line: types.join(' \u00b7 '), castTime: sk?.castTime ?? null, damage: lv.damage, levels: lv.rows, other };
}
// What a support does at level 1, in the words of the supports card where the rules count the stat, else in the planner's words.
export function doesText(s: SupportEntry, set: GemSet | null | undefined, speed = 'skill'): string {
  const rules = set?.rules ?? [];
  const one = (stat: string, v: number): string => {
    const r = classifyStat(rules, stat);
    return r && FX.includes(r.effect) ? fxOf(r, v, speed).text : statWords(stat, v);
  };
  const said = s.stats.map((x) => ({ stat: x.stat, v: valueAt(x.values, 1) })).filter((x) => x.v !== 0).map((x) => one(x.stat, x.v));
  return [...said, ...s.flags.map((f) => one(f, 0))].join(', ');
}
// Why a support does not fit a skill with these types, in words; empty when it fits.
export function fitWhy(s: SupportEntry, types: string[]): string {
  if (!typesMatch(s.requires, types)) return 'needs ' + typesText(s.requires);
  if (s.excludes.length > 0 && typesMatch(s.excludes, types)) return 'does not work with ' + typesText(s.excludes);
  return '';
}
// Every support of the data for one skill (by name): those that fit first, each sorted by name, with what it does.
export function supportsFor(set: GemSet | null | undefined, skill: string): FitRow[] {
  const sk = set?.skills?.skills.find((x) => x.name === skill);
  if (!sk || !set?.gems) return [];
  const speed = sk.types.includes('Attack') ? 'attack' : sk.types.includes('Spell') ? 'cast' : 'skill';
  const ids = new Map(set.gems.gems.filter((g) => g.support).map((g) => [g.effect, g.id] as const));
  const rows = set.gems.supports.map((s) => {
    const fits = supportFits(s, sk.types);
    return { name: s.name, id: ids.get(s.effect) ?? '', fits, why: fits ? '' : fitWhy(s, sk.types), does: doesText(s, set, speed) || supportLine(s.name, 1, set).text };
  });
  return rows.sort((a, b) => (a.fits === b.fits ? a.name.localeCompare(b.name) : a.fits ? -1 : 1));
}
