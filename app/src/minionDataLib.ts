// DX1b: minion types, minion skills and game tables, shared by the app and scripts/fetch-game-data.mjs. Source: Path of Building 2's Minions.lua, minion.lua and Misc.lua
// (monster data (c) Grinding Gear Games), read when the data is updated, never when a page runs.
import { GEM_SOURCE, fingerprint, parseActiveLua } from './gemDataLib.ts';
import type { ActiveEntry } from './gemDataLib.ts';

export const MINION_PARSER = 1;
export const minionsFileUrl = (): string => `https://raw.githubusercontent.com/${GEM_SOURCE}/dev/src/Data/Minions.lua`;
export const minionSkillsUrl = (): string => `https://raw.githubusercontent.com/${GEM_SOURCE}/dev/src/Data/Skills/minion.lua`;
export const miscFileUrl = (): string => `https://raw.githubusercontent.com/${GEM_SOURCE}/dev/src/Data/Misc.lua`;
export const MINION_COMMITS_URL = `https://api.github.com/repos/${GEM_SOURCE}/commits?path=src/Data&per_page=1`;
export const MINIONS_GZ_LIMIT = 150000; // gzipped bytes
export const CONSTANTS_GZ_LIMIT = 40000;

export interface MinionType {
  id: string; name: string; tags: string[]; category: string; life: number; damage: number; spread: number; time: number; range: number; accuracy: number; crit: number; move: number;
  weapons: string[]; limit?: string; skills: string[]; res: number[]; companionRes: number[]; spectre: number; companion: number; armour?: number; evasion?: number; energyShield?: number;
  mods: [string, string, number][];
}
export interface MinionStamp { schema: 1; source: string; commit: string | null; dataPatch: string | null; fetchedAt: string; fingerprint: string; parser: number }
export interface MinionData extends MinionStamp { counts: { minions: number; skills: number }; minions: MinionType[]; skills: ActiveEntry[] }
export interface ConstantsData extends MinionStamp { tables: Record<string, number[]>; game: Record<string, number>; monster: Record<string, number>; playerMinion: Record<string, number> }

const TABLES: Record<string, string> = { allyDamage: 'monsterAllyDamageTable', allyLife: 'monsterAllyLifeTable', minionLevel: 'minionLevelTable', monsterDamage: 'monsterDamageTable', monsterLife: 'monsterLifeTable',
  monsterArmour: 'monsterArmourTable', monsterEvasion: 'monsterEvasionTable', monsterAccuracy: 'monsterAccuracyTable', ailmentThreshold: 'monsterAilmentThresholdTable', poiseThreshold: 'monsterPoiseThresholdTable' };
const r4 = (x: number): number => Math.round(x * 10000) / 10000;
const numOf = (b: string, k: string): number => Number(new RegExp(`\\n\\t${k} = (-?\\d+(?:\\.\\d+)?)`).exec(b)?.[1] ?? 0);
const strOf = (b: string, k: string): string => new RegExp(`\\n\\t${k} = "([^"]*)"`).exec(b)?.[1] ?? '';
const listOf = (b: string, k: string): string[] => [...(new RegExp(`\\n\\t${k} = \\{([^}]*)\\}`).exec(b)?.[1] ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);

// Minions.lua: one MinionType per block: the numbers the damage maths uses, plus the plain number mods.
export function parseMinionsLua(text: string): MinionType[] {
  return text.split('\nminions["').slice(1).map((b) => ({ id: b.slice(0, b.indexOf('"')), b: '\n' + b })).filter((m) => strOf(m.b, 'name') !== '').map(({ id, b }) => {
    const opt = (k: string): Record<string, number> => (new RegExp(`\\n\\t${k} = `).test(b) ? { [k]: numOf(b, k) } : {});
    const mods = [...b.matchAll(/\n\s*mod\("([^"]+)", "([^"]+)", (-?\d+(?:\.\d+)?|true|false)/g)].map((m): [string, string, number] => [m[1], m[2], m[3] === 'true' ? 1 : m[3] === 'false' ? 0 : Number(m[3])]);
    const weapons = [strOf(b, 'weaponType1'), strOf(b, 'weaponType2')].filter(Boolean);
    return {
      id, name: strOf(b, 'name'), tags: listOf(b, 'monsterTags'), category: strOf(b, 'monsterCategory'), life: numOf(b, 'life'), damage: numOf(b, 'damage'), spread: numOf(b, 'damageSpread'),
      time: numOf(b, 'attackTime'), range: numOf(b, 'attackRange'), accuracy: numOf(b, 'accuracy'), crit: numOf(b, 'critChance'), move: numOf(b, 'baseMovementSpeed'), weapons,
      ...(strOf(b, 'limit') ? { limit: strOf(b, 'limit') } : {}), skills: listOf(b, 'skillList'), res: ['fire', 'cold', 'lightning', 'chaos'].map((e) => numOf(b, e + 'Resist')),
      companionRes: ['Fire', 'Cold', 'Lightning', 'Chaos'].map((e) => numOf(b, 'companion' + e + 'Resist')), spectre: numOf(b, 'spectreReservation'), companion: numOf(b, 'companionReservation'),
      ...opt('armour'), ...opt('evasion'), ...opt('energyShield'), mods,
    };
  });
}
// Misc.lua: the per-level tables (level 1 first) and the named number blocks.
export function parseMiscLua(text: string): Pick<ConstantsData, 'tables' | 'game' | 'monster' | 'playerMinion'> {
  const table = (name: string): number[] => (/\{([^}]*)\}/.exec(new RegExp(`\\ndata\\.${name} = (\\{[^\\n]*)`).exec(text)?.[1] ?? '')?.[1] ?? '').split(',').map((x) => x.trim()).filter(Boolean).map(Number).filter(Number.isFinite).map(r4);
  const named = (name: string): Record<string, number> => {
    const out: Record<string, number> = {};
    const block = new RegExp(`\\ndata\\.${name} = \\{\\n([\\s\\S]*?)\\n\\}`).exec(text)?.[1] ?? '';
    for (const m of block.matchAll(/\["([^"]+)"\] = (-?\d+(?:\.\d+)?),/g)) out[m[1]] = Number(m[2]);
    return out;
  };
  return { tables: Object.fromEntries(Object.entries(TABLES).map(([k, v]) => [k, table(v)])), game: named('gameConstants'), monster: named('monsterConstants'), playerMinion: named('playerMinionIntrinsicStats') };
}

export interface MinionInput { minionsText: string; skillText: string; miscText: string; commit: string | null; dataPatch: string | null; fetchedAt: string }
export function trimMinions(i: MinionInput): { minions: MinionData; constants: ConstantsData } {
  const types = parseMinionsLua(i.minionsText).filter((m, n, all) => all.findIndex((x) => x.id === m.id) === n).sort((a, b) => a.id.localeCompare(b.id));
  const skills = parseActiveLua(i.skillText).filter((s, n, all) => all.findIndex((x) => x.effect === s.effect) === n).sort((a, b) => a.effect.localeCompare(b.effect));
  const misc = parseMiscLua(i.miscText);
  const stamp = (print: string): MinionStamp => ({ schema: 1, source: GEM_SOURCE, commit: i.commit, dataPatch: i.dataPatch, fetchedAt: i.fetchedAt, fingerprint: print, parser: MINION_PARSER });
  return { minions: { ...stamp(fingerprint({ types, skills })), counts: { minions: types.length, skills: skills.length }, minions: types, skills }, constants: { ...stamp(fingerprint(misc)), ...misc } };
}

const isStamp = (j: Partial<MinionStamp> | null): boolean => !!j && j.schema === 1 && typeof j.fetchedAt === 'string' && typeof j.fingerprint === 'string';
export function parseMinionData(text: string): MinionData | null {
  try {
    const j = JSON.parse(text) as Partial<MinionData> | null;
    if (!j || !isStamp(j) || !Array.isArray(j.minions) || !Array.isArray(j.skills)) return null;
    return { ...(j as MinionData), minions: j.minions.filter((m) => !!m && typeof m.id === 'string'), skills: j.skills.filter((s) => !!s && typeof s.effect === 'string') };
  } catch {
    return null;
  }
}
export function parseConstants(text: string): ConstantsData | null {
  try {
    const j = JSON.parse(text) as Partial<ConstantsData> | null;
    if (!j || !isStamp(j) || !j.tables || typeof j.tables !== 'object' || !j.game || typeof j.game !== 'object') return null;
    return j as ConstantsData;
  } catch {
    return null;
  }
}
export function minionsUpToDate(m: MinionData | null, c: ConstantsData | null, commit: string | null, dataPatch: string | null): boolean {
  return !!m && !!c && !!commit && m.commit === commit && c.commit === commit && m.parser === MINION_PARSER && c.parser === MINION_PARSER && m.dataPatch === dataPatch;
}

// Minion level for a gem level (20 gives 40), and a table's value at a level (the ends repeat).
export const minionLevel = (c: Pick<ConstantsData, 'tables'>, gemLevel: number): number => c.tables.minionLevel?.[Math.min(Math.max(Math.round(gemLevel), 1), c.tables.minionLevel.length) - 1] ?? gemLevel;
export const atLevel = (table: number[] | undefined, level: number): number => (table && table.length ? table[Math.min(Math.max(Math.round(level), 1), table.length) - 1] : 0);

export function minionsGuardReason(saved: number | null, next: number): string | null {
  if (next === 0) return 'no minion types were found in Minions.lua';
  return saved !== null && saved > 0 && next < saved * 0.8 ? `it has ${next} minion types, more than 20% fewer than the saved ${saved}` : null;
}
export function constantsGuardReason(saved: ConstantsData | null, next: Pick<ConstantsData, 'tables' | 'game'>): string | null {
  if (!next.tables.allyDamage?.length || !next.tables.minionLevel?.length || Object.keys(next.game).length === 0) return 'the ally damage table, minion level table or game constants were not found in Misc.lua';
  const was = saved ? Object.keys(saved.game).length : 0;
  return was > 0 && Object.keys(next.game).length < was * 0.8 ? 'it has more than 20% fewer game constants than the saved copy' : null;
}
export const sizeGuardReason = (file: string, gzipBytes: number, limit: number): string | null => (gzipBytes > limit ? `${file} is ${gzipBytes} bytes gzipped, over the ${limit} limit` : null);
