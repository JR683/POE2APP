import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from '../defence/pack';
import { parseGameIndex, trimBases } from '../gameDataLib';
import { loadBases, weaponBaseOf } from './bases';
import { weaponStats } from './weapon';

// Entries as the RePoE export has them (the real numbers of Flanged Mace and Wildwood Talisman).
const entry = (name: string, itemClass: string, p: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  domain: 'item', release_state: 'released', name, item_class: itemClass, drop_level: 60, tags: ['default', 'weapon'], requirements: { level: 60, strength: 90 },
  properties: { armour: null, attack_time: null, critical_strike_chance: null, physical_damage_min: null, physical_damage_max: null, range: null, ...p }, ...extra,
});
const RAW = {
  'Metadata/Items/Mace': entry('Flanged Mace', 'One Hand Mace', { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67, range: 13 }),
  'Metadata/Items/Talisman': entry('Wildwood Talisman', 'Talisman', { attack_time: 800, critical_strike_chance: 800, physical_damage_min: 67, physical_damage_max: 112, range: 12 }),
  'Metadata/Items/Ring': entry('Iron Ring', 'Ring', {}),
  'Metadata/Items/Wand': entry('Plain Wand', 'Wand', { attack_time: 833, critical_strike_chance: 700 }),
  'Metadata/Items/Odd': entry('Odd Blade', 'One Hand Sword', { attack_time: 0, critical_strike_chance: 500, physical_damage_min: 5, physical_damage_max: 9 }),
  'Metadata/Items/Blade1': entry('Golden Blade', 'One Hand Sword', { attack_time: 500, critical_strike_chance: 575, physical_damage_min: 10, physical_damage_max: 20 }),
  'Metadata/Items/Blade2': entry('Golden Blade', 'One Hand Sword', { attack_time: 600, critical_strike_chance: 575, physical_damage_min: 10, physical_damage_max: 20 }, { release_state: 'unique_only' }),
};

describe('O2 weapon bases in the game data', () => {
  it('trimBases keeps the weapon numbers of weapons only, with critical chance in percent', () => {
    const items = trimBases(RAW);
    const by = (n: string) => items.find((i) => i.name === n);
    expect(by('Flanged Mace')?.weapon).toEqual({ physMin: 45, physMax: 67, attackTimeMs: 645, critPct: 5, range: 13 });
    expect(by('Wildwood Talisman')?.weapon).toEqual({ physMin: 67, physMax: 112, attackTimeMs: 800, critPct: 8, range: 12 });
    for (const n of ['Iron Ring', 'Plain Wand', 'Odd Blade']) expect('weapon' in by(n)!).toBe(false);
    expect(items.filter((i) => i.weapon).map((i) => i.weapon?.critPct)).toEqual([5, 5.75, 5.75, 8]);
  });
  it('weaponBaseOf gives the base the engine needs, or null when it would have to guess', () => {
    const items = trimBases(RAW);
    expect(weaponBaseOf(items, 'Flanged Mace')).toEqual({ physMin: 45, physMax: 67, attackTimeMs: 645, critPct: 5 });
    expect([weaponBaseOf(items, 'Iron Ring'), weaponBaseOf(items, 'Nothing'), weaponBaseOf(items, 'Golden Blade'), weaponBaseOf([], 'Flanged Mace')]).toEqual([null, null, null, null]);
    expect(weaponBaseOf(items.filter((i) => i.id !== 'Metadata/Items/Blade2'), 'Golden Blade')?.attackTimeMs).toBe(500);
  });
  it('the saved weapon base feeds the weapon maths: rolow Sadist Mercy 215 to 320 and Cabrakankan Soul Chant 546.25 DPS', () => {
    const items = trimBases(RAW);
    const pack = loadPack(JSON.parse(raw10));
    const sadist = weaponStats({ quality: 20, lines: ['298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'] }, weaponBaseOf(items, 'Flanged Mace')!, pack)!;
    expect([sadist.damage.physical?.min, sadist.damage.physical?.max, sadist.attackRate, sadist.critChance]).toEqual([215, 320, 1.86, 10.48]);
    const chant = weaponStats({ quality: 20, lines: ['36% increased Physical Damage', '229% increased Physical Damage', 'Adds 33 to 57 Cold Damage'] }, weaponBaseOf(items, 'Wildwood Talisman')!, pack)!;
    expect(chant.totalDps).toBe(546.25);
  });
  it('loadBases reads our own saved copy and never throws', async () => {
    const ok = (async () => ({ ok: true, json: async () => ({ items: trimBases(RAW) }) })) as unknown as typeof fetch;
    expect((await loadBases(ok)).length).toBe(7);
    const seen: string[] = [];
    const spy = (async (u: string) => (seen.push(u), { ok: true, json: async () => ({}) })) as unknown as typeof fetch;
    expect(await loadBases(spy)).toEqual([]);
    expect(seen[0]).toMatch(/^game\/bases\.json\?ts=\d+$/);
    expect(await loadBases((async () => ({ ok: false })) as unknown as typeof fetch)).toEqual([]);
    expect(await loadBases((async () => { throw new Error('offline'); }) as unknown as typeof fetch)).toEqual([]);
  });
  it('the game data index keeps the weapon count', () => {
    expect(parseGameIndex(JSON.stringify({ schema: 1, counts: { bases: 1837, weapons: 405 } }))?.counts.weapons).toBe(405);
  });
});
