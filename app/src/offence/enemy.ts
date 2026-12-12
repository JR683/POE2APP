// DX2: the enemy model. Presets are rules in data/gems/dmg-rules.json (by patch); nothing here knows a patch or a number.
// Path of Building's default enemy is a pinnacle boss, so that is the default. The main numbers stay "before the enemy" until a card asks.
import { comparePatch } from '../gemRulesLib';
import { atLevel } from '../minionDataLib';

export const ELEMENTS = ['fire', 'cold', 'lightning', 'chaos'] as const;
export type Element = (typeof ELEMENTS)[number];
type Res = Partial<Record<Element, number>>;
export interface EnemyRule {
  id: string; label: string; pob?: string; patchFrom: string; patchTo?: string | null; eleRes: number; chaosRes: number; unique: boolean; power: number; level: number | null;
  armourMult: number; evasionMult: number; curseMore: number; takenMore: number; confidence: 'confirmed' | 'community-tested' | 'unverified';
}
export interface DmgSet { enemies: EnemyRule[]; defaultEnemy: string; maxEnemyLevel: number; tolerance?: number }
export interface EnemyChoice { preset: string; level?: number; power?: number; res?: Res } // what the user picked, or what the import kept
export interface OffenceEnemy { boss?: string; level?: number; power?: number; res?: Res; brokenInc?: number } // PoB's Configuration tab, as imported; brokenInc (FBA10) is set by the Offence tab, never saved
export interface Enemy { broken?: number; preset: string; label: string; level: number; res: Record<Element, number>; unique: boolean; power: number; curseEffect: number; takenMore: number; armour: number | null; evasion: number | null }

const PATCH = /^\d+\.\d+\.\d+(\.\d+)?$/;
const NUMS = ['eleRes', 'chaosRes', 'power', 'armourMult', 'evasionMult', 'curseMore', 'takenMore'] as const;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const applies = (r: { patchFrom: string; patchTo?: string | null }, patch: string | null): boolean => (patch === null ? !r.patchTo : comparePatch(patch, r.patchFrom) >= 0 && (!r.patchTo || comparePatch(patch, r.patchTo) < 0));

// Every problem with a dmg-rules.json, or an empty list when it is fine.
export function checkDmgRules(raw: unknown): string[] {
  if (!isObj(raw)) return ['not an object'];
  const e: string[] = [];
  if (raw.schema !== 1) e.push('schema must be 1');
  if (typeof raw.maxEnemyLevel !== 'number' || raw.maxEnemyLevel < 1) e.push('maxEnemyLevel must be a number');
  if (!Array.isArray(raw.enemy) || raw.enemy.length === 0) return [...e, 'enemy must be a non-empty list'];
  const list = raw.enemy as Record<string, unknown>[];
  list.forEach((r, i) => {
    const w = 'enemy ' + (isObj(r) && typeof r.id === 'string' ? r.id : String(i));
    if (!isObj(r) || typeof r.id !== 'string' || !/^[a-z]+$/.test(r.id) || typeof r.label !== 'string') return void e.push(w + ': needs an id (letters) and a label');
    if (typeof r.patchFrom !== 'string' || !PATCH.test(r.patchFrom)) e.push(w + ': patchFrom must be a patch like 0.1.0');
    if (r.patchTo != null && (typeof r.patchTo !== 'string' || !PATCH.test(r.patchTo) || comparePatch(r.patchTo, String(r.patchFrom)) <= 0)) e.push(w + ': patchTo must be a later patch or null');
    for (const k of NUMS) if (typeof r[k] !== 'number' || !Number.isFinite(r[k])) e.push(w + ': ' + k + ' must be a number');
    if (typeof r.unique !== 'boolean' || (r.level !== null && typeof r.level !== 'number')) e.push(w + ': unique must be true or false and level a number or null');
    if (!['confirmed', 'community-tested', 'unverified'].includes(String(r.confidence))) e.push(w + ': confidence must be confirmed, community-tested or unverified');
    if (typeof r.patchFrom === 'string' && list.slice(0, i).some((o) => isObj(o) && o.id === r.id && typeof o.patchFrom === 'string' && (applies(o as never, r.patchFrom as string) || applies(r as never, o.patchFrom as string)))) e.push(w + ': id is used twice for the same patches');
  });
  if (!list.some((r) => isObj(r) && r.id === raw.defaultEnemy)) e.push('defaultEnemy must be one of the enemy ids');
  return e;
}
// The presets that apply to a patch, or why the file was not used.
export function parseDmgRules(text: string, patch: string | null): { set: DmgSet | null; error: string | null } {
  try {
    const raw: unknown = JSON.parse(text);
    const bad = checkDmgRules(raw);
    if (bad.length) return { set: null, error: 'gems/dmg-rules.json was not used: ' + bad[0] };
    const j = raw as { enemy: EnemyRule[]; defaultEnemy: string; maxEnemyLevel: number; check?: { tolerancePct?: unknown } };
    const tol = Number(j.check?.tolerancePct);
    const tolerance = tol > 0 ? tol : 1;
    const enemies = j.enemy.filter((r) => applies(r, patch));
    return enemies.some((r) => r.id === j.defaultEnemy) ? { set: { enemies, defaultEnemy: j.defaultEnemy, maxEnemyLevel: j.maxEnemyLevel, tolerance }, error: null } : { set: null, error: 'gems/dmg-rules.json has no default enemy for this patch' };
  } catch {
    return { set: null, error: 'gems/dmg-rules.json is not valid JSON' };
  }
}

// The enemy for a choice (or the default one) at a player level. tables = constants.json's tables, for armour and evasion (null without them).
export function buildEnemy(set: DmgSet | null | undefined, choice: EnemyChoice | undefined, playerLevel: number, tables?: Record<string, number[]>): Enemy | null {
  const r = set?.enemies.find((x) => x.id === (choice?.preset ?? set.defaultEnemy)) ?? set?.enemies.find((x) => x.id === set.defaultEnemy);
  if (!set || !r) return null;
  const level = Math.max(1, Math.min(set.maxEnemyLevel, Math.round(Math.max(r.level ?? 1, choice?.level ?? playerLevel))));
  const own = (k: Element): number => choice?.res?.[k] ?? (k === 'chaos' ? r.chaosRes : r.eleRes);
  const table = (name: string, mult: number): number | null => (tables?.[name]?.length ? Math.round(atLevel(tables[name], level) * mult) : null);
  return {
    preset: r.id, label: r.label, level, res: { fire: own('fire'), cold: own('cold'), lightning: own('lightning'), chaos: own('chaos') }, unique: r.unique, power: choice?.power ?? r.power,
    curseEffect: 1 + r.curseMore / 100, takenMore: r.takenMore, armour: table('monsterArmour', r.armourMult), evasion: table('monsterEvasion', r.evasionMult),
  };
}
// A curse stops at the enemy level its gem allows (0 = no limit in the data).
export const curseApplies = (e: Enemy, maxLevel: number): boolean => maxLevel <= 0 || e.level <= maxLevel;
// The resistance after a curse (negative lowers it; a unique enemy takes less of it) and after your penetration.
export const resistOf = (e: Enemy, t: Element, curse = 0, pen = 0): number => Math.min(100, e.res[t] + curse * e.curseEffect - pen);
// How much of a hit gets through, 1 = all of it. Physical is not resisted here (armour comes later).
export const damageTaken = (e: Enemy, t: Element | 'physical', curse = 0, pen = 0): number => (t === 'physical' ? 1 : 1 - resistOf(e, t, curse, pen) / 100) * (1 + e.takenMore / 100);

// PoB's enemy options as a choice: the boss name is matched by the rule's pob field; an unknown one gives the default enemy.
export function choiceFrom(set: DmgSet | null | undefined, oe: OffenceEnemy | undefined): EnemyChoice | undefined {
  if (!set || !oe) return undefined;
  return { preset: set.enemies.find((r) => r.pob === oe.boss)?.id ?? set.defaultEnemy, ...(oe.level ? { level: oe.level } : {}), ...(oe.power !== undefined ? { power: oe.power } : {}), ...(oe.res ? { res: oe.res } : {}) };
}
