// DX4: the enemy the numbers are shown against. The pick is saved in this browser only (localStorage key poe2app.enemy).
// Also the words for an enemy, the shared basis the Offence and Build Planner views are worked out from, and the monster tables.
import { findRule } from '../defence/pack';
import type { MechanicsPack } from '../defence/types';
import { parseConstants } from '../minionDataLib';
import { buildEnemy } from './enemy';
import type { DmgSet, Enemy } from './enemy';
import type { GemSet } from './gemLoader';
import type { ModPool } from './modPool';
import { pickPlain, pickPool } from './modPool';
import { providersFor } from './providers';
import type { ProviderUse, Ranges } from './providers';
import type { Offence } from './skills';

export const ENEMY_KEY = 'poe2app.enemy';
export const DEFAULT_ENEMY = 'boss';
export interface EnemyPick {
  enemy: string;
  ticks: string[];
}
interface KeyStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const SHORT: Record<string, string> = {
  normal: 'Normal pack',
  rare: 'Rare',
  boss: 'Boss',
  pinnacle: 'Pinnacle boss',
  uber: 'Uber',
};
const WORD: Record<string, string> = {
  normal: 'normal enemy',
  rare: 'rare enemy',
  boss: 'boss',
  pinnacle: 'pinnacle boss',
  uber: 'uber boss',
};

function browserStore(): KeyStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
export function loadPick(store: KeyStore | null = browserStore()): EnemyPick {
  try {
    const v = JSON.parse(store?.getItem(ENEMY_KEY) ?? '{}') as Partial<EnemyPick>;
    const ticks = Array.isArray(v.ticks) ? v.ticks.filter((x) => typeof x === 'string').slice(0, 20) : [];
    return { enemy: typeof v.enemy === 'string' ? v.enemy.slice(0, 20) : DEFAULT_ENEMY, ticks };
  } catch {
    return { enemy: DEFAULT_ENEMY, ticks: [] };
  }
}
export function savePick(p: EnemyPick, store: KeyStore | null = browserStore()): void {
  try {
    store?.setItem(ENEMY_KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked: the pick lasts until the page closes.
  }
}

export const shortName = (id: string, set?: DmgSet | null): string => {
  return SHORT[id] ?? set?.enemies.find((r) => r.id === id)?.label ?? id;
};
export const enemyWord = (e: Enemy): string => WORD[e.preset] ?? e.label.toLowerCase();
const same = (e: Enemy, ts: Array<'fire' | 'cold' | 'lightning'>): boolean => {
  return ts.every((t) => e.res[t] === e.res.fire);
};
// level 80 · fire, cold and lightning resistance 30% · power 20 · curses 50% weaker
export function enemyLine(e: Enemy): string {
  const ele = same(e, ['cold', 'lightning'])
    ? `fire, cold and lightning resistance ${e.res.fire}%`
    : `fire ${e.res.fire}%, cold ${e.res.cold}%, lightning ${e.res.lightning}% resistance`;
  const chaos = e.res.chaos ? `, chaos ${e.res.chaos}%` : '';
  const weak = Math.round((1 - e.curseEffect) * 100);
  const curse =
    weak > 0 ? `curses ${weak}% weaker` : weak < 0 ? `curses ${-weak}% stronger` : 'curses at full effect';
  return `level ${e.level} · ${ele}${chaos} · power ${e.power} · ${curse}`;
}
// A saved pick that the rules no longer have gives the boss, else the rules' own default.
export function enemyId(set: DmgSet | null | undefined, id: string): string {
  const ok = (x: string): boolean => !!set?.enemies.some((r) => r.id === x);
  return ok(id) ? id : ok(DEFAULT_ENEMY) ? DEFAULT_ENEMY : (set?.defaultEnemy ?? id);
}

export interface Basis {
  o: Offence;
  set: GemSet;
  pool: ModPool;
  ticked: string[];
  pick: EnemyPick;
  enemy: Enemy | null;
  armourK: number;
  weapon?: Ranges;
  level?: number; // H4: the player level, for Accuracy
}
export interface BasisIn {
  o: Offence;
  set: GemSet;
  pool: ModPool;
  ticked?: string[];
  pick?: EnemyPick;
  level?: number;
  tables?: Record<string, number[]> | null;
  armourK?: number;
  weapon?: Ranges;
}
export function makeBasis(i: BasisIn): Basis {
  const pick = i.pick ?? { enemy: DEFAULT_ENEMY, ticks: [] };
  const enemy = buildEnemy(
    i.set.dmg,
    { preset: enemyId(i.set.dmg, pick.enemy) },
    i.level ?? 80,
    i.tables ?? undefined,
  );
  return {
    o: i.o,
    set: i.set,
    pool: i.pool,
    ticked: i.ticked ?? [],
    pick,
    enemy: enemy && i.o.enemy?.brokenInc ? { ...enemy, broken: i.o.enemy.brokenInc } : enemy,
    armourK: i.armourK ?? 0,
    weapon: i.weapon,
    ...(i.level !== undefined ? { level: i.level } : {}),
  };
}
// The other warcries and heralds of the build, with the power of the enemy one cry reaches.
export function providersAt(b: Basis, power: number): ProviderUse[] {
  const pool = (types: string[], attack: boolean) => {
    return attack
      ? pickPool(b.pool.lines, types, 'attack', b.ticked)
      : pickPlain(b.pool.lines, types, b.ticked);
  };
  return providersFor(b.o, b.set, { power, weapon: b.weapon, ticked: b.pick.ticks, pool });
}
// The armour rule's K from the mechanics pack (0 without it, so armour is then left out).
export const armourKOf = (pack: MechanicsPack | null): number => {
  return pack ? Number(findRule(pack, 'armour.hit_dr')?.params.k) || 0 : 0;
};
export const normalPower = (set: GemSet): number => {
  return set.dmg?.enemies.find((r) => r.id === 'normal')?.power ?? 1;
};
export const enemyPower = (b: Basis): number => b.enemy?.power ?? 20;

// The monster tables (armour and evasion by level) from our own constants.json. Never throws: no file is null.
export async function loadTables(
  fetchFn: (
    u: string,
    i?: { cache?: 'no-cache' },
  ) => Promise<{ ok: boolean; text: () => Promise<string> }> = (u, i) => fetch(u, i),
): Promise<Record<string, number[]> | null> {
  try {
    const r = await fetchFn('game/constants.json', { cache: 'no-cache' });
    return r.ok ? (parseConstants(await r.text())?.tables ?? null) : null;
  } catch {
    return null;
  }
}
