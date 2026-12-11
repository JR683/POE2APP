// DX4a: the saved enemy pick, the words for an enemy, the shared basis, and the damage skill the card picks.
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from '../defence/pack';
import type { Enemy } from './enemy';
import {
  DEFAULT_ENEMY,
  ENEMY_KEY,
  armourKOf,
  enemyId,
  enemyLine,
  enemyWord,
  loadPick,
  loadTables,
  makeBasis,
  normalPower,
  providersAt,
  savePick,
  shortName,
} from './enemyPick';
import { damageUse } from './skillMaths';
import { OFFENCE, POOL, SET } from './other.fixture';

const store = (init: string | null) => {
  const m = new Map<string, string>(init === null ? [] : [[ENEMY_KEY, init]]);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const boss: Enemy = {
  preset: 'boss',
  label: 'Standard boss',
  level: 80,
  res: { fire: 30, cold: 30, lightning: 30, chaos: 0 },
  unique: true,
  power: 20,
  curseEffect: 0.5,
  takenMore: 0,
  armour: null,
  evasion: null,
};

describe('DX4a: the enemy pick', () => {
  it('is saved under its own key and read back; bad or missing data gives the boss', () => {
    const s = store(null);
    savePick({ enemy: 'rare', ticks: ['enemy is heavy-stunned'] }, s);
    expect(loadPick(s)).toEqual({ enemy: 'rare', ticks: ['enemy is heavy-stunned'] });
    expect(ENEMY_KEY).toBe('poe2app.enemy');
    for (const bad of [null, 'not json', '{"enemy":5,"ticks":"x"}']) {
      expect(loadPick(store(bad))).toEqual({ enemy: DEFAULT_ENEMY, ticks: [] });
    }
    expect(loadPick(null)).toEqual({ enemy: 'boss', ticks: [] });
    expect(() => savePick({ enemy: 'boss', ticks: [] }, null)).not.toThrow();
  });
  it('words for the enemy: short names, the line under the buttons, and an unknown pick falls back', () => {
    expect([shortName('normal'), shortName('pinnacle'), shortName('zzz')]).toEqual([
      'Normal pack',
      'Pinnacle boss',
      'zzz',
    ]);
    expect(enemyWord(boss)).toBe('boss');
    expect(enemyLine(boss)).toBe(
      'level 80 · fire, cold and lightning resistance 30% · power 20 · curses 50% weaker',
    );
    const odd = { ...boss, res: { fire: 30, cold: 10, lightning: 30, chaos: -20 }, curseEffect: 1 };
    expect(enemyLine(odd)).toBe(
      'level 80 · fire 30%, cold 10%, lightning 30% resistance, chaos -20% · power 20 · curses at full effect',
    );
    expect([enemyId(SET.dmg, 'rare'), enemyId(SET.dmg, 'gone'), enemyId(null, 'x')]).toEqual([
      'rare',
      'boss',
      'x',
    ]);
    expect(normalPower(SET)).toBe(1);
  });
  it('the basis is the boss at level 80 by default; the armour K comes from the pack; no tables file is null', async () => {
    const b = makeBasis({ o: OFFENCE, set: SET, pool: POOL });
    expect([b.enemy?.preset, b.enemy?.level, b.pick, b.armourK]).toEqual([
      'boss',
      80,
      { enemy: 'boss', ticks: [] },
      0,
    ]);
    expect(armourKOf(loadPack(JSON.parse(raw10)))).toBe(10);
    expect(armourKOf(null)).toBe(0);
    expect(
      await loadTables(() => Promise.resolve({ ok: false, text: () => Promise.resolve('') })),
    ).toBeNull();
    expect(await loadTables(() => Promise.reject(new Error('offline')))).toBeNull();
  });
});

describe('DX4a: the damage card skips cries, heralds, curses and marks', () => {
  it('shows Forge Hammer when the main skill has no DPS, and never an Infernal Cry', () => {
    const o = { ...OFFENCE, main: 2, stats: { Life: 100 } };
    const pick = damageUse(o, SET);
    expect([pick.use.name, pick.use.status]).toEqual(['Forge Hammer', 'attack']);
    expect(pick.why).toContain('Showing Forge Hammer');
  });
  it('the events of a cry or herald now say what damage type they are', () => {
    const ev = providersAt(makeBasis({ o: OFFENCE, set: SET, pool: POOL }), 20).flatMap((u) => u.events);
    expect(ev.map((e) => e.types)).toEqual(expect.arrayContaining(['fire']));
    expect(ev.every((e) => typeof e.types === 'string')).toBe(true);
  });
});
