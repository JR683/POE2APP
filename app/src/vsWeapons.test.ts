import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import { trimBases } from './gameDataLib';
import type { GearItem } from './gear';
import { parseItem } from './itemParser';
import ItemVsCard from './ItemVsCard';
import type { Character } from './pobImport';
import { weaponSets, weaponView } from './vsWeapons';

const one = loadPack(JSON.parse(raw10));
const set: PackSet = { packs: [{ id: one.id, file: `${one.id}.json`, label: '1.0', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const entry = (name: string, itemClass: string, tags: string[], p: Record<string, unknown>) => [name, { domain: 'item', release_state: 'released', name, item_class: itemClass, tags, properties: p }] as const;
const bases = trimBases(Object.fromEntries([
  entry('Flanged Mace', 'One Hand Mace', ['onehand'], { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 }),
  entry('Molten Hammer', 'One Hand Mace', ['onehand'], { attack_time: 690, critical_strike_chance: 500, physical_damage_min: 71, physical_damage_max: 118 }),
  entry('Felled Greatclub', 'Two Hand Mace', ['twohand'], { attack_time: 870, critical_strike_chance: 500, physical_damage_min: 90, physical_damage_max: 150 }),
]));
const text = (cls: string, base: string, mods: string[]) => `Item Class: ${cls}\nRarity: Rare\nDoom Hammer\n${base}\n--------\nQuality: +20% (augmented)\n--------\nItem Level: 81\n--------\n${mods.join('\n')}\n`;
const MACE = parseItem(text('One Hand Maces', 'Molten Hammer', ['175% increased Physical Damage', 'Adds 19 to 33 Fire Damage', '15% increased Attack Speed']), bases);
const CLUB = parseItem(text('Two Hand Maces', 'Felled Greatclub', ['100% increased Physical Damage']), bases);
const g = (name: string, level: number, slot: string | null = null, source: string | null = null) => ({ name, level, supports: [], enabled: true, set1: true, set2: true, slot, source });
const worn = (slot: string, name: string, lines: string[]): GearItem => ({ slot, name, base: 'Flanged Mace', rarity: 'RARE', quality: 20, itemLevel: 80, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, lines: lines.map((t) => ({ text: t, kind: 'explicit' as const })) });
const MALLET = ['Adds 12 to 20 Physical Damage', '120% increased Physical Damage'];
const KNUCKLE = ['60% increased Physical Damage'];
const gear = [worn('Weapon 1', 'Brute Mallet', MALLET), worn('Weapon 2', 'Iron Knuckle', KNUCKLE)];
const mercy = { slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, lines: ['Grants Skill: Level 18 Harbinger of Madness', '298% increased Physical Damage'] };
const offence = { main: 1, weaponSet: 2 as const, offhand: null, groups: [g('Harbinger of Madness', 18, 'Weapon 1 Swap', 'Item:14:Sadist')], stats: {}, weapon: mercy };
const titan = { offence, gear } as unknown as Character;
const dualOff = { ...offence, weaponSet: 1 as const, groups: [g('Boneshatter', 20, 'Weapon 1')], weapon: { ...mercy, slot: 'Weapon 1', name: 'Brute Mallet', rarity: 'RARE', lines: MALLET }, offhand: { ...mercy, slot: 'Weapon 2', name: 'Iron Knuckle', rarity: 'RARE', lines: KNUCKLE } };
const dualChar = { offence: dualOff, gear: [] } as unknown as Character;
const input = (o: typeof offence | typeof dualOff, item = MACE) => ({ offence: o, item, bases, pack: one });
const card = (character: Character, item = MACE) => renderToStaticMarkup(createElement(ItemVsCard, { item, bases, character, set }));

describe('VS1 weapon-set picker', () => {
  it('lists both weapon sets from the worn items, marks the main skill set, and needs the worn items for the other set', () => {
    const s = weaponSets(offence, gear);
    expect(s.map((x) => [x.set, x.main.name, x.off ? x.off.name : null, x.mainSkill])).toEqual([[1, 'Brute Mallet', 'Iron Knuckle', false], [2, "Sadist's Mercy", null, true]]);
    expect(weaponSets(offence, undefined).map((x) => x.set)).toEqual([2]);
    expect(weaponSets(undefined, gear)).toEqual([]);
  });
  it('picks the main skill set first, and the other set swaps the weapon and its skills', () => {
    const a = weaponView(input(offence), gear, null, null);
    expect([a.pick, a.worn?.name, a.c.mainLost, a.dual]).toEqual([1, "Sadist's Mercy", true, null]);
    const b = weaponView(input(offence), gear, 0, 0);
    expect([b.pick, b.c.now?.name, b.c.mainLost, b.dual?.pick]).toEqual([0, 'Brute Mallet', false, 0]);
    expect(weaponView(input(offence), gear, 7, null).pick).toBe(1);
  });
  it('renders the set chips with the main skill marked and pressed, and no chips without the worn items', () => {
    const h = card(titan);
    expect(h).toContain('Compare with the weapon in:');
    expect(h).toContain('Weapon set 1: Brute Mallet');
    expect(h).toMatch(/aria-pressed="true"[^>]*>Weapon set 2: Sadist&#x27;s Mercy \(your main skill\)/);
    expect(h).toContain('the choice is kept per paste only');
    const old = card({ offence } as unknown as Character);
    expect(old).not.toContain('Compare with the weapon in:');
    expect(old).toContain('weapon set 2');
    expect(h).not.toContain('//');
  });
});

describe('VS1 dual wield', () => {
  it('averages both hands, picks the better hand first, and can show the other hand', () => {
    const v = weaponView(input(dualOff), [], null, null);
    expect(v.dual).not.toBeNull();
    const d = v.dual!;
    expect(d.tiles.map((t) => t.label)).toEqual(['Both hands DPS', 'This hand', 'Other hand', 'Attacks a second']);
    expect(d.tiles[2].delta).toBeNull();
    expect(d.pick).toBe(d.best);
    expect(d.best).toBe(1);
    expect(v.worn?.name).toBe('Iron Knuckle');
    expect(v.verdict.text).toContain('Your attacks alternate between the two weapons');
    expect(v.verdict.text).toContain('in the off hand (main hand: about');
    expect(d.maths[0]).toContain('no dual-wield attack speed rule');
    const m = weaponView(input(dualOff), [], null, 0);
    expect([m.dual?.pick, m.worn?.name, m.c.now?.name]).toEqual([0, 'Brute Mallet', 'Brute Mallet']);
    const both = Number(m.dual!.tiles[0].value.replace(/,/g, ''));
    const self = Number(m.dual!.tiles[1].value.replace(/,/g, ''));
    const other = Number(m.dual!.tiles[2].value.replace(/,/g, ''));
    expect(Math.abs(both - (self + other) / 2)).toBeLessThanOrEqual(1);
  });
  it('has no hand picker for a two-handed paste or a set with one weapon', () => {
    expect(weaponView(input(dualOff, CLUB), [], null, null).dual).toBeNull();
    expect(weaponView(input(offence), gear, 1, null).dual).toBeNull();
  });
  it('renders the hand chips, the four tiles and the averaging maths', () => {
    const h = card(dualChar);
    expect(h).toContain('You hold two weapons in weapon set 1. Pick the hand this weapon would go in.');
    expect(h).toContain('Main hand: Brute Mallet');
    expect(h).toContain('Off hand: Iron Knuckle (best)');
    expect(h).toContain('Both hands DPS');
    expect(h.match(/class="tile"/g)).toHaveLength(4);
    expect(h).toContain('Both hands: (main');
    expect(h).not.toContain('//');
  });
});
