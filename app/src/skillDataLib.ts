// O5a: skill data for the DPS engine, shared by the app and scripts/fetch-game-data.mjs. No imports: Node runs this file directly.
// Source: Path of Building 2's open skill files (skill data (c) Grinding Gear Games). Read when the data is updated, never when the page runs.

export const SKILL_SOURCE = 'PathOfBuildingCommunity/PathOfBuilding-PoE2';
export const SKILL_FILES = ['act_str', 'act_dex', 'act_int', 'other'];
export const skillFileUrl = (file: string): string => `https://raw.githubusercontent.com/${SKILL_SOURCE}/dev/src/Data/Skills/${file}.lua`;
export const SKILL_COMMITS_URL = `https://api.github.com/repos/${SKILL_SOURCE}/commits?path=src/Data/Skills&per_page=1`;

export type PerLevel = number | number[]; // one number when every gem level is the same, else one per level (level 1 first)
// A skill that attacks with the equipped weapon: its first hit part, as Path of Building shows it by default.
export interface SkillEntry { name: string; part: string; weapons: string[]; mult: PerLevel; speed: PerLevel; cooldown: PerLevel; uses: number }
// P10c: skills that items grant (Harbinger of Madness, Raise Shield...) are not weapon attacks, so they are kept as their own list, read from the same files.
export type ItemSkillKind = 'attack' | 'spell' | 'buff' | 'block' | 'other';
export interface ItemSkillStat { stat: string; values: PerLevel } // a number the skill file lists per level for a stat whose name mentions damage
export interface ItemSkill {
  name: string; kind: ItemSkillKind; types: string[]; label: string; castTime: number | null;
  attackTime: PerLevel | null; mult: PerLevel | null; cooldown: PerLevel | null; crit: PerLevel | null; uses: number | null;
  constants: { stat: string; value: number }[]; stats: ItemSkillStat[];
}
export interface SkillData { schema: 1; source: string; commit: string | null; skills: SkillEntry[]; itemSkills?: ItemSkill[] }

export const levelValue = (v: PerLevel, level: number): number => (Array.isArray(v) ? v[Math.min(Math.max(Math.floor(level), 1), v.length) - 1] ?? 0 : v);

const esc = (s: string): string => s.replace(/[[\]]/g, '\\$&');
// The inside of "key = {" at a tab depth, or null.
function section(text: string, indent: number, key: string): string | null {
  const tabs = '\t'.repeat(indent);
  const m = new RegExp(`\\n${tabs}${esc(key)} = \\{\\n([\\s\\S]*?)\\n${tabs}\\},?(?:\\n|$)`).exec(text);
  return m ? m[1] : null;
}
// The level rows of a levels table, level 1 first.
function rows(sec: string | null): string[] {
  const out: string[] = [];
  for (const m of (sec ?? '').matchAll(/^\s*\[(\d+)\] = \{(.*)\},?$/gm)) out[Number(m[1]) - 1] = m[2];
  return out;
}
function pick(row: string | undefined, key: string): number | null {
  const m = row ? new RegExp(`\\b${key} = (-?\\d+(?:\\.\\d+)?)`).exec(row) : null;
  return m ? Number(m[1]) : null;
}
// A hit part's own level row wins over the skill's row (the same order Path of Building uses).
function series(top: string[], part: string[], key: string, fallback: number): PerLevel {
  const v = top.map((r, i) => pick(part[i], key) ?? pick(r, key) ?? fallback);
  return v.every((x) => x === v[0]) ? v[0] : v;
}

const SKIPPED = ['Triggered', 'Channel', 'Buff'];
// The weapon attacks in one Path of Building skill file. Skills with their own attack time or crit chance, triggered, channelled
// and buff skills are left out: the engine cannot work them out from the weapon yet.
export function parseSkillLua(text: string): SkillEntry[] {
  const out: SkillEntry[] = [];
  for (const b of text.split('\nskills["').slice(1)) {
    const name = /\n\tname = "([^"]+)"/.exec(b)?.[1];
    const types = [...(/\n\tskillTypes = \{([^\n]*)\}/.exec(b)?.[1] ?? '').matchAll(/SkillType\.(\w+)/g)].map((m) => m[1]);
    const weapons = [...(section(b, 1, 'weaponTypes') ?? '').matchAll(/\["([^"]+)"\]/g)].map((m) => m[1]).filter((w) => w !== 'None');
    const top = rows(section(b, 1, 'levels'));
    if (!name || !types.includes('Attack') || SKIPPED.some((t) => types.includes(t)) || weapons.length === 0 || top.length === 0) continue;
    if (pick(top[0], 'attackTime') !== null || pick(top[0], 'critChance') !== null) continue;
    const set = section('\n' + (section(b, 1, 'statSets') ?? '') + '\n', 2, '[1]') ?? '';
    const part = rows(section('\n' + set + '\n', 3, 'levels'));
    out.push({
      name, part: /\n\t\t\tlabel = "([^"]*)"/.exec('\n' + set)?.[1] ?? name, weapons,
      mult: series(top, part, 'baseMultiplier', 1), speed: series(top, part, 'attackSpeedMultiplier', 0),
      cooldown: series(top, part, 'cooldown', 0), uses: pick(top[0], 'storedUses') ?? 1,
    });
  }
  return out;
}

// What a skill is, from its Path of Building skill types and never typed by hand: block skills first (Raise Shield is also an Attack), then buffs, attacks and spells.
function itemKind(types: string[]): ItemSkillKind {
  if (types.includes('ActiveBlock')) return 'block';
  if (types.includes('Buff') || types.includes('Persistent')) return 'buff';
  if (types.includes('Attack')) return 'attack';
  return types.includes('Spell') ? 'spell' : 'other';
}
const optSeries = (top: string[], key: string): PerLevel | null => (top.some((r) => pick(r, key) !== null) ? series(top, [], key, 0) : null);
// The skills that items grant (flag fromItem) in one skill file, with the numbers the file gives them: attack time, multiplier, cooldown and crit chance per level,
// the constants that mention damage, conversion or piercing, and the per-level values of the stats that mention damage. Nothing is worked out here.
export function parseItemSkills(text: string): ItemSkill[] {
  const out: ItemSkill[] = [];
  for (const b of text.split('\nskills["').slice(1)) {
    const name = /\n\tname = "([^"]+)"/.exec(b)?.[1];
    if (!name || !/\n\tfromItem = true,/.test(b)) continue;
    const types = [...(/\n\tskillTypes = \{([^\n]*)\}/.exec(b)?.[1] ?? '').matchAll(/SkillType\.(\w+)/g)].map((m) => m[1]);
    const top = rows(section(b, 1, 'levels')).filter((r) => r !== undefined); // a skill that lists only one high level has a single row
    const set = '\n' + (section('\n' + (section(b, 1, 'statSets') ?? '') + '\n', 2, '[1]') ?? '') + '\n';
    const names = [...(section(set, 3, 'stats') ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const lv = rows(section(set, 3, 'levels')).filter((r) => r !== undefined).map((r) => r.split(/statInterpolation|actorLevel/)[0].split(',').map((x) => x.trim()).filter(Boolean).map(Number));
    const stats: ItemSkillStat[] = [];
    names.forEach((stat, i) => {
      const v = lv.map((r) => r[i]);
      if (/damage/i.test(stat) && v.length > 0 && v.every((x) => Number.isFinite(x))) stats.push({ stat, values: v.every((x) => x === v[0]) ? v[0] : v });
    });
    const constants = [...(section(set, 3, 'constantStats') ?? '').matchAll(/\{ "([^"]+)", (-?\d+(?:\.\d+)?) \}/g)].filter((m) => /damage|convert|pierce/i.test(m[1])).map((m) => ({ stat: m[1], value: Number(m[2]) }));
    const cast = /\n\tcastTime = (-?\d+(?:\.\d+)?),/.exec(b)?.[1];
    out.push({
      name, kind: itemKind(types), types, label: /\n\t\t\tlabel = "([^"]*)"/.exec(set)?.[1] ?? name, castTime: cast === undefined ? null : Number(cast),
      attackTime: optSeries(top, 'attackTime'), mult: optSeries(top, 'baseMultiplier'), cooldown: optSeries(top, 'cooldown'), crit: optSeries(top, 'critChance'),
      uses: pick(top[0], 'storedUses'), constants, stats,
    });
  }
  return out;
}
// Turns the skill files (their text) into the small skills.json the app loads. The first skill with a name wins.
export function trimSkills(texts: string[], commit: string | null): SkillData {
  const seen = new Set<string>();
  const skills: SkillEntry[] = [];
  for (const t of texts) for (const s of parseSkillLua(t)) if (!seen.has(s.name)) { seen.add(s.name); skills.push(s); }
  skills.sort((a, b) => a.name.localeCompare(b.name));
  const kept = new Set(skills.map((s) => s.name));
  const itemSkills: ItemSkill[] = [];
  for (const t of texts) for (const s of parseItemSkills(t)) if (!kept.has(s.name)) { kept.add(s.name); itemSkills.push(s); }
  itemSkills.sort((a, b) => a.name.localeCompare(b.name));
  return { schema: 1, source: SKILL_SOURCE, commit, skills, itemSkills };
}

const okLevels = (v: unknown): boolean => (typeof v === 'number' && Number.isFinite(v)) || (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'number' && Number.isFinite(x)));
const ITEM_KINDS = ['attack', 'spell', 'buff', 'block', 'other'];
// One saved item skill checked field by field; null when it is not one (the rest of the file is still used).
function cleanItemSkill(x: unknown): ItemSkill | null {
  const s = x as Partial<ItemSkill> | null;
  if (!s || typeof s !== 'object' || typeof s.name !== 'string' || !s.name || !ITEM_KINDS.includes(s.kind as string)) return null;
  const lv = (v: unknown): PerLevel | null => (okLevels(v) ? (v as PerLevel) : null);
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    name: s.name, kind: s.kind as ItemSkillKind, types: Array.isArray(s.types) ? s.types.filter((t): t is string => typeof t === 'string') : [], label: typeof s.label === 'string' ? s.label : s.name,
    castTime: num(s.castTime), attackTime: lv(s.attackTime), mult: lv(s.mult), cooldown: lv(s.cooldown), crit: lv(s.crit), uses: num(s.uses),
    constants: Array.isArray(s.constants) ? s.constants.filter((c) => !!c && typeof c.stat === 'string' && num(c.value) !== null) : [],
    stats: Array.isArray(s.stats) ? s.stats.filter((t) => !!t && typeof t.stat === 'string' && okLevels(t.values)) : [],
  };
}
// A saved skills.json, or null when it is missing or not shaped as expected.
export function parseSkills(text: string): SkillData | null {
  try {
    const j = JSON.parse(text) as Partial<SkillData> | null;
    if (!j || j.schema !== 1 || !Array.isArray(j.skills)) return null;
    const good = j.skills.filter((s): s is SkillEntry => !!s && typeof s.name === 'string' && typeof s.part === 'string' && Array.isArray(s.weapons) && s.weapons.every((w) => typeof w === 'string') && okLevels(s.mult) && okLevels(s.speed) && okLevels(s.cooldown) && typeof s.uses === 'number');
    const items = Array.isArray(j.itemSkills) ? j.itemSkills.map(cleanItemSkill).filter((s): s is ItemSkill => s !== null) : null;
    return { schema: 1, source: typeof j.source === 'string' ? j.source : SKILL_SOURCE, commit: typeof j.commit === 'string' ? j.commit : null, skills: good, ...(items ? { itemSkills: items } : {}) };
  } catch {
    return null;
  }
}

// The newest commit on the skill files, from the commits list; null when it cannot be read.
export function parseSkillCommit(raw: unknown): string | null {
  const sha = Array.isArray(raw) ? (raw[0] as { sha?: unknown } | undefined)?.sha : undefined;
  return typeof sha === 'string' && /^[0-9a-f]{7,40}$/.test(sha) ? sha : null;
}

// The saved copy is up to date only when it is the newest commit and already has the item skills list (a file saved before P10c has none, so it is read again).
export const skillsUpToDate = (saved: SkillData | null, commit: string | null): boolean => !!saved && !!commit && saved.commit === commit && Array.isArray(saved.itemSkills);

// A new item skills list more than 20% shorter than the saved one is not used. A saved file with no list yet accepts any.
export function itemSkillsGuardReason(saved: number | null, next: number): string | null {
  if (saved !== null && saved > 0 && next < saved * 0.8) return `it has ${next} item skills, more than 20% fewer than the saved ${saved}`;
  return null;
}
// A new list that is empty, or more than 20% shorter than the saved one, is not used.
export function skillsGuardReason(saved: number | null, next: number): string | null {
  if (next === 0) return 'no skills were found in the skill files';
  if (saved !== null && saved > 0 && next < saved * 0.8) return `it has ${next} skills, more than 20% fewer than the saved ${saved}`;
  return null;
}
