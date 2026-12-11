// O6a: gem data for the damage engine, shared by the app and scripts/fetch-game-data.mjs. No imports: Node runs this file directly.
// Source: Path of Building 2's Gems.lua, support and skill files (gem data (c) Grinding Gear Games), read when the data is updated, never when a page runs.

export const GEM_SOURCE = 'PathOfBuildingCommunity/PathOfBuilding-PoE2';
export const SUPPORT_FILES = ['sup_str', 'sup_dex', 'sup_int'];
export const gemsFileUrl = (): string => `https://raw.githubusercontent.com/${GEM_SOURCE}/dev/src/Data/Gems.lua`;
export const gemFileUrl = (file: string): string => `https://raw.githubusercontent.com/${GEM_SOURCE}/dev/src/Data/Skills/${file}.lua`;
export const GEMS_COMMITS_URL = `https://api.github.com/repos/${GEM_SOURCE}/commits?path=src/Data/Gems.lua&per_page=1`;

export type PerLevel = number | number[]; // one number when every level is the same, else one per level (level 1 first)
export interface GemStat { stat: string; values: PerLevel }
// id is the gem item id an imported build keeps (Metadata/Items/Gems/...).
export interface GemEntry { id: string; name: string; effect: string; support: boolean; gemType: string; tags: string[]; tier: number; req: [number, number, number]; maxLevel: number; weapons: string[] }
export interface SupportEntry { effect: string; name: string; family: string; requires: string[]; excludes: string[]; adds: string[]; stats: GemStat[]; flags: string[] }
export interface SkillSet { label: string; flags: string[]; stats: GemStat[] }
export interface ActiveEntry { effect: string; name: string; types: string[]; castTime: number | null; levels: Record<string, PerLevel>; sets: SkillSet[] }
export interface GemStamp { schema: 1; source: string; commit: string | null; gemsCommit: string | null; dataPatch: string | null; fetchedAt: string; fingerprint: string }
export interface GemData extends GemStamp { counts: { gems: number; supports: number; skills: number }; gems: GemEntry[]; supports: SupportEntry[]; prints: Record<string, string> }
export interface GemSkillData extends GemStamp { skills: ActiveEntry[] }

const LEVEL_KEYS = ['critChance', 'baseMultiplier', 'attackSpeedMultiplier', 'attackTime', 'cooldown', 'storedUses'];
const num = (s: string | undefined): number | null => (s !== undefined && /^-?\d+(?:\.\d+)?$/.test(s) ? Number(s) : null);
const field = (b: string, key: string): string | undefined => new RegExp(`\\n\\t+${key} = "?([^",\\n]*)"?,`).exec(b)?.[1];
const flat = (v: number[]): PerLevel => (v.length > 0 && v.every((x) => x === v[0]) ? v[0] : v);
function inner(text: string, indent: number, key: string): string | null {
  const tabs = '\t'.repeat(indent);
  const m = new RegExp(`\\n${tabs}${key.replace(/[[\]]/g, '\\$&')} = \\{\\n([\\s\\S]*?)\\n${tabs}\\},?(?:\\n|$)`).exec(text);
  return m ? m[1] : null;
}
const typeList = (b: string, key: string): string[] => [...(new RegExp(`\\n\\t${key} = \\{([^\\n]*)\\}`).exec(b)?.[1] ?? '').matchAll(/SkillType\.(\w+)/g)].map((m) => m[1]);
function rows(sec: string | null): string[] {
  const out: string[] = [];
  for (const m of (sec ?? '').matchAll(/^\s*\[(\d+)\] = \{(.*)\},?$/gm)) out[Number(m[1]) - 1] = m[2];
  return out.filter((r) => r !== undefined);
}
// One stat set: constant stats, then per-level stats (numbers before statInterpolation); listed stats with no number are flags.
function readSet(set: string): SkillSet {
  const s = '\n' + set + '\n';
  const stats: GemStat[] = [...(inner(s, 3, 'constantStats') ?? '').matchAll(/\{ "([^"]+)", (-?\d+(?:\.\d+)?) \}/g)].map((m) => ({ stat: m[1], values: Number(m[2]) }));
  const names = [...(inner(s, 3, 'stats') ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const lv = rows(inner(s, 3, 'levels')).map((r) => r.split(/statInterpolation|actorLevel/)[0].split(',').map((x) => x.trim()).filter(Boolean).map(Number));
  const width = lv.length ? Math.min(...lv.map((r) => r.length)) : 0;
  names.forEach((stat, i) => {
    if (i < width && lv.every((r) => Number.isFinite(r[i]))) stats.push({ stat, values: flat(lv.map((r) => r[i])) });
  });
  const flags = [...names.slice(width), ...[...(inner(s, 3, 'baseFlags') ?? '').matchAll(/(\w+) = true/g)].map((m) => m[1])];
  return { label: /\n\t\t\tlabel = "([^"]*)"/.exec(s)?.[1] ?? '', flags, stats };
}
function sets(b: string): SkillSet[] {
  const all = '\n' + (inner(b, 1, 'statSets') ?? '') + '\n';
  return [...all.matchAll(/\n\t\t\[\d+\] = \{\n([\s\S]*?)\n\t\t\},?(?=\n)/g)].map((m) => readSet(m[1]));
}
const blocks = (text: string): { key: string; b: string }[] => text.split('\nskills["').slice(1).map((b) => ({ key: b.slice(0, b.indexOf('"')), b }));

export function parseGemsLua(text: string): GemEntry[] {
  const out: GemEntry[] = [];
  for (const m of text.matchAll(/\n\t\["([^"]+)"\] = \{\n([\s\S]*?)\n\t\},?(?=\n)/g)) {
    const b = '\n' + m[2];
    const name = field(b, 'name');
    const effect = field(b, 'grantedEffectId');
    if (!name || !effect) continue;
    const tags = [...(inner(b, 2, 'tags') ?? '').matchAll(/(\w+) = true/g)].map((t) => t[1]);
    const n = (k: string): number => num(field(b, k)) ?? 0;
    out.push({
      id: m[1], name, effect, support: tags.includes('support') || field(b, 'gemType') === 'Support', gemType: field(b, 'gemType') ?? '', tags, tier: n('Tier'),
      req: [n('reqStr'), n('reqDex'), n('reqInt')], maxLevel: n('naturalMaxLevel'), weapons: (/weaponRequirements = "([^"]*)"/.exec(b)?.[1] ?? '').split(',').map((w) => w.trim()).filter(Boolean),
    });
  }
  return out;
}
// Supports: only the first stat set counts.
export function parseSupportLua(text: string): SupportEntry[] {
  const out: SupportEntry[] = [];
  for (const { key, b } of blocks(text)) {
    const name = field(b, 'name');
    if (!name || !/\n\tsupport = true,/.test(b)) continue;
    const first = sets(b)[0] ?? { label: '', flags: [], stats: [] };
    out.push({ effect: key, name, family: /\n\tgemFamily = \{ "([^"]+)"/.exec(b)?.[1] ?? name, requires: typeList(b, 'requireSkillTypes'), excludes: typeList(b, 'excludeSkillTypes'), adds: typeList(b, 'addSkillTypes'), stats: first.stats, flags: first.flags });
  }
  return out;
}
export function parseActiveLua(text: string): ActiveEntry[] {
  const out: ActiveEntry[] = [];
  for (const { key, b } of blocks(text)) {
    const name = field(b, 'name');
    if (!name || /\n\tsupport = true,/.test(b)) continue;
    const top = rows(inner(b, 1, 'levels'));
    const levels: Record<string, PerLevel> = {};
    for (const k of LEVEL_KEYS) {
      const v = top.map((r) => num(new RegExp(`\\b${k} = (-?\\d+(?:\\.\\d+)?)`).exec(r)?.[1]));
      if (v.some((x) => x !== null)) levels[k] = flat(v.map((x) => x ?? 0));
    }
    out.push({ effect: key, name, types: [...(/\n\tskillTypes = \{([^\n]*)\}/.exec(b)?.[1] ?? '').matchAll(/SkillType\.(\w+)/g)].map((t) => t[1]), castTime: num(field(b, 'castTime')), levels, sets: sets(b) });
  }
  return out;
}

// Whether a skill type list (AND, OR and NOT written after their operands, the rest joined by OR) matches a skill's types. An empty list matches.
export function typesMatch(list: string[], types: string[]): boolean {
  if (list.length === 0) return true;
  const st: boolean[] = [];
  for (const t of list) {
    if (t === 'AND' || t === 'OR') {
      const b = st.pop() ?? false;
      const a = st.pop() ?? false;
      st.push(t === 'AND' ? a && b : a || b);
    } else if (t === 'NOT') st.push(!(st.pop() ?? false));
    else st.push(types.includes(t));
  }
  return st.some(Boolean);
}
export const supportFits = (s: SupportEntry, types: string[]): boolean => typesMatch(s.requires, types) && !(s.excludes.length > 0 && typesMatch(s.excludes, types));

// A short stable hash (cyrb53) of a value with sorted keys: the same numbers give the same fingerprint.
const stable = (v: unknown): string => (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable((v as Record<string, unknown>)[k])).join(',')}}` : JSON.stringify(v));
export function fingerprint(v: unknown): string {
  const s = stable(v);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

export interface GemInput { gemsText: string; supportTexts: string[]; skillTexts: string[]; commit: string | null; gemsCommit: string | null; dataPatch: string | null; fetchedAt: string }
// gems.json and gem-skills.json from the downloaded files. Only skills a gem grants are kept; the first entry with an id wins.
export function trimGems(i: GemInput): { gems: GemData; skills: GemSkillData } {
  const gems = parseGemsLua(i.gemsText).filter((g, n, all) => all.findIndex((x) => x.id === g.id) === n).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const wanted = new Set(gems.map((g) => g.effect));
  const pick = <T extends { effect: string }>(lists: T[][]): T[] => {
    const seen = new Map<string, T>();
    for (const l of lists) for (const x of l) if (wanted.has(x.effect) && !seen.has(x.effect)) seen.set(x.effect, x);
    return [...seen.values()].sort((a, b) => a.effect.localeCompare(b.effect));
  };
  const supports = pick(i.supportTexts.map(parseSupportLua));
  const skills = pick([...i.skillTexts, ...i.supportTexts].map(parseActiveLua));
  const byEffect = new Map<string, unknown>([...supports, ...skills].map((x) => [x.effect, x]));
  const prints: Record<string, string> = {};
  for (const g of gems) prints[g.id] = fingerprint({ g, e: byEffect.get(g.effect) ?? null });
  const base = { schema: 1 as const, source: GEM_SOURCE, commit: i.commit, gemsCommit: i.gemsCommit, dataPatch: i.dataPatch, fetchedAt: i.fetchedAt, fingerprint: fingerprint(prints) };
  return { gems: { ...base, counts: { gems: gems.length, supports: supports.length, skills: skills.length }, gems, supports, prints }, skills: { ...base, skills } };
}

const isStamp = (j: Partial<GemStamp> | null): boolean => !!j && j.schema === 1 && typeof j.fetchedAt === 'string' && typeof j.fingerprint === 'string';
// A saved gems.json, or null when it is not one.
export function parseGemData(text: string): GemData | null {
  try {
    const j = JSON.parse(text) as Partial<GemData> | null;
    if (!j || !isStamp(j) || !Array.isArray(j.gems) || !Array.isArray(j.supports) || !j.prints || typeof j.prints !== 'object') return null;
    const gems = j.gems.filter((g) => !!g && typeof g.id === 'string' && typeof g.name === 'string' && typeof g.effect === 'string' && Array.isArray(g.tags));
    const supports = j.supports.filter((s) => !!s && typeof s.effect === 'string' && Array.isArray(s.requires) && Array.isArray(s.excludes) && Array.isArray(s.stats));
    return { ...(j as GemData), gems, supports };
  } catch {
    return null;
  }
}
export const gemsUpToDate = (saved: GemData | null, commit: string | null, gemsCommit: string | null): boolean => !!saved && !!commit && !!gemsCommit && saved.commit === commit && saved.gemsCommit === gemsCommit;
// O6b: the gems added, removed or changed (per-gem fingerprint) between two saved gems.json files, as sorted names.
export function diffGems(before: Pick<GemData, 'gems' | 'prints'>, after: Pick<GemData, 'gems' | 'prints'>): { added: string[]; removed: string[]; changed: string[] } {
  const names = new Map([...before.gems, ...after.gems].map((g) => [g.id, g.name]));
  const pick = (ids: string[]): string[] => [...new Set(ids.map((id) => names.get(id) ?? id))].sort();
  const was = before.prints;
  const now = after.prints;
  return { added: pick(Object.keys(now).filter((id) => !(id in was))), removed: pick(Object.keys(was).filter((id) => !(id in now))), changed: pick(Object.keys(now).filter((id) => id in was && was[id] !== now[id])) };
}
// An empty gem list, or one more than 20% shorter than the saved one, is not used.
export function gemsGuardReason(saved: number | null, next: number): string | null {
  if (next === 0) return 'no gems were found in Gems.lua';
  if (saved !== null && saved > 0 && next < saved * 0.8) return `it has ${next} gems, more than 20% fewer than the saved ${saved}`;
  return null;
}
