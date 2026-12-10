// P11b: the hidden share of base damage that is cold, fire, lightning or chaos (game data, RePoE mods file), and the wording for a base
// name with several versions.
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import fetchScript from '../scripts/fetch-game-data.mjs?raw';
import { loadPack } from './defence/pack';
import { hiddenSplits, parseGameIndex, readSplits, trimBases, weaponImplicits } from './gameDataLib';
import { parseItem } from './itemParser';
import { compareWeapon } from './itemVsBuild';
import { weaponBaseOf } from './offence/bases';
import type { Offence } from './offence/skills';
import { buildOffenceView } from './offence/view';
import { weaponStats } from './offence/weapon';

const pack = loadPack(JSON.parse(raw10));
const w = (name: string, implicits: string[], lo: number, hi: number, ms = 645, id = name) => [
  id, { domain: 'item', release_state: 'released', name, item_class: 'One Hand Mace', tags: ['onehand'], implicits, properties: { attack_time: ms, critical_strike_chance: 500, physical_damage_min: lo, physical_damage_max: hi } }] as const;
const RAW = Object.fromEntries([w('Runeforged Slim Mace', ['FrostCold50'], 96, 145), w('Molten Hammer', ['MaceFire50'], 71, 118, 690), w('Flanged Mace', [], 45, 67),
  w('Golden Blade', ['Attr1'], 3, 28, 909, 'GB1'), w('Golden Blade', [], 6, 9, 645, 'GB2'), ['Ring', { domain: 'item', release_state: 'released', name: 'Gold Ring', item_class: 'Ring', implicits: ['RingImp'], properties: {} }]]);
const stat = (id: string, v: number) => ({ id, min: v, max: v });
const MODS = { FrostCold50: { stats: [stat('local_weapon_implicit_hidden_%_base_damage_is_cold', 50)] }, MaceFire50: { stats: [stat('local_weapon_implicit_hidden_%_base_damage_is_fire', 50)] },
  Attr1: { stats: [stat('additional_all_attributes', 5)] }, RingImp: { stats: [stat('base_maximum_life', 10)] } };
const SPLITS = hiddenSplits(MODS, weaponImplicits(RAW));
const bases = trimBases(RAW, SPLITS);
const FROST = ['21% increased Physical Damage', '18% increased Physical Damage', 'Adds 10 to 17 Physical Damage', 'Adds 12 to 16 Cold Damage', '+5% to Critical Hit Chance'];
const worn = (base: string, lines: string[]): Offence => ({
  main: 1, weaponSet: 1, offhand: null, groups: [{ name: 'Armour Breaker', level: 20, supports: [], enabled: true, set1: true, set2: true, slot: null, source: null }],
  weapon: { slot: 'Weapon 1', name: 'Frostbreath', base, rarity: 'UNIQUE', quality: 20, lines }, stats: {},
});
const index = parseGameIndex(JSON.stringify({ schema: 1, source: 's', fetchedAt: 't', dataPatch: '0.5.5.10', currentPatch: '0.5.5.10', counts: { bases: 6, weapons: 5 }, errors: [] }));

describe('P11b hidden base damage', () => {
  it('reads the split from the mods file for weapon implicits only, and keeps it with the base', () => {
    expect(weaponImplicits(RAW)).toEqual(['Attr1', 'FrostCold50', 'MaceFire50']);
    expect(SPLITS).toEqual({ Attr1: {}, FrostCold50: { cold: 50 }, MaceFire50: { fire: 50 } });
    expect(hiddenSplits(null, ['Gone'])).toEqual({ Gone: {} });
    expect([readSplits(SPLITS), readSplits('junk'), readSplits({ a: { cold: 'x' } })]).toEqual([SPLITS, {}, { a: {} }]);
    expect(weaponBaseOf(bases, 'Runeforged Slim Mace')).toEqual({ physMin: 96, physMax: 145, attackTimeMs: 645, critPct: 5, split: { cold: 50 } });
    expect(weaponBaseOf(bases, 'Flanged Mace')).toEqual({ physMin: 45, physMax: 67, attackTimeMs: 645, critPct: 5 });
  });
  it('splits the base before the mods, rounded down like Path of Building, so Frostbreath matches its header', () => {
    const s = weaponStats({ quality: 20, lines: FROST }, weaponBaseOf(bases, 'Runeforged Slim Mace')!, pack)!;
    expect([s.damage.physical, s.damage.cold].map((r) => [r!.min, r!.max])).toEqual([[97, 148], [60, 88]]);
    expect(s.totalDps).toBeCloseTo(304.575, 3);
    const m = weaponStats({ quality: 0, lines: [] }, weaponBaseOf(bases, 'Molten Hammer')!, pack)!;
    expect([m.damage.physical, m.damage.fire].map((r) => [r!.min, r!.max])).toEqual([[35, 59], [35, 59]]);
  });
  it('uses it for the weapon you wear: the Versus card and the Offence tab', () => {
    const t = 'Item Class: One Hand Maces\nRarity: Rare\nX\nFlanged Mace\n--------\nItem Level: 80\n--------\nAdds 1 to 2 Physical Damage\n';
    expect(compareWeapon({ offence: worn('Runeforged Slim Mace', FROST), item: parseItem(t, bases), bases, pack }).now!.totalDps).toBeCloseTo(304.575, 3);
    const v = buildOffenceView({ offence: worn('Runeforged Slim Mace', FROST) }, bases, index, pack).weapon;
    expect(v.maths.join(' ')).toContain('Hidden base damage (game data): 50% cold of the 96-145 base');
    expect(v.rows.map((r) => r.label)).toEqual(['Physical damage', 'Cold damage', 'Attacks per second', 'Critical hit chance']);
  });
  it('names a base with several versions instead of saying old game data', () => {
    const c = compareWeapon({ offence: worn('Golden Blade', []), item: parseItem('Item Class: One Hand Maces\nRarity: Rare\nX\nFlanged Mace\n--------\nItem Level: 80\n', bases), bases, pack });
    expect([c.kind, c.reason]).toEqual(['ambiguous-base', 'The game data has 2 versions of Golden Blade with different base numbers (one per unique), so the app cannot tell which one you wear.']);
    const p = compareWeapon({ offence: worn('Flanged Mace', []), item: parseItem('Item Class: One Hand Swords\nRarity: Rare\nX\nGolden Blade\n--------\nItem Level: 80\n', bases), bases, pack });
    expect(p.reason).toContain('which one this is. Copy it in the game with Ctrl+C so its damage lines come along.');
  });
  it('the fetch script downloads the mods file only when a weapon implicit is new, and saves the list', () => {
    for (const s of ['async function updateSplits(', 'ids.every((id) => id in saved)', 'getText(modsUrl())', 'splits, items: bases', 'trimBases(rawBases, splits)']) expect(fetchScript).toContain(s);
  });
});
