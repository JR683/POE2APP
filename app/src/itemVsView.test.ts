import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import { trimBases } from './gameDataLib';
import { parseItem } from './itemParser';
import ItemVsCard from './ItemVsCard';
import { compareWeapon } from './itemVsBuild';
import { delta, isWeaponItem, weaponRows, weaponTiles } from './itemVsView';
import type { Character } from './pobImport';

const one = loadPack(JSON.parse(raw10));
const set: PackSet = { packs: [{ id: one.id, file: `${one.id}.json`, label: '1.0', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const entry = (name: string, itemClass: string, tags: string[], p: Record<string, unknown>) =>
  [name, { domain: 'item', release_state: 'released', name, item_class: itemClass, tags, properties: p }] as const;
const bases = trimBases(Object.fromEntries([
  entry('Flanged Mace', 'One Hand Mace', ['onehand'], { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 }),
  entry('Molten Hammer', 'One Hand Mace', ['onehand'], { attack_time: 690, critical_strike_chance: 500, physical_damage_min: 71, physical_damage_max: 118 }),
  entry('Runeforged Pelt Leggings', 'Boots', ['boots'], {}),
]));
const text = (cls: string, base: string, mods: string[]) => `Item Class: ${cls}\nRarity: Rare\nDoom Hammer\n${base}\n--------\nQuality: +20% (augmented)\n--------\nItem Level: 81\n--------\n${mods.join('\n')}\n`;
const MACE = parseItem(text('One Hand Maces', 'Molten Hammer', ['175% increased Physical Damage', 'Adds 23 to 41 Physical Damage', 'Adds 19 to 33 Fire Damage',
  '+3.1% to Critical Hit Chance', '18% increased Attack Speed', '+34 to Strength']), bases);
const BOOTS = parseItem(text('Boots', 'Runeforged Pelt Leggings', ['+96 to maximum Life']), bases);
const g = (name: string, level: number, slot: string | null = null, source: string | null = null) => ({ name, level, supports: [], enabled: true, set1: true, set2: true, slot, source });
const MERCY = ['Grants Skill: Level 18 Harbinger of Madness', 'Hits with this weapon inflict 5 Gruelling Madness', '+12 to Strength',
  'Bonded: Adds 6 to 10 Physical Damage to Attacks', '298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'];
const character = {
  offence: { main: 1, weaponSet: 2, offhand: null, groups: [g('Harbinger of Madness', 18, 'Weapon 1 Swap', 'Item:14:Sadist'), g('Raise Shield', 1)], stats: {},
    weapon: { slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, lines: MERCY } },
} as unknown as Character;
const card = (over: Partial<Parameters<typeof ItemVsCard>[0]> = {}) =>
  renderToStaticMarkup(createElement(ItemVsCard, { item: MACE, bases, character, set, ...over }));

describe('Versus your build card (P10h)', () => {
  const c = compareWeapon({ offence: character.offence, item: MACE, bases, pack: one });

  it('formats the five tiles with was and a signed change', () => {
    expect(delta(51.6)).toBe('+52%');
    expect(delta(-8.2)).toBe('-8%');
    expect(delta(null)).toBeNull();
    const t = weaponTiles(c);
    expect(t.map((x) => x.label)).toEqual(['Total DPS', 'Physical DPS', 'Elemental DPS', 'Attacks a second', 'Critical hit chance']);
    expect(t[0].up).toBe(true);
    expect(t[2].was).toBe('0');
    expect(t[2].delta).toBeNull();
    expect(t[4].value.endsWith('%')).toBe(true);
  });

  it('lists the lost main skill first, then lines lost and gained, never the same ones', () => {
    const rows = weaponRows(c);
    expect(rows[0]).toEqual({ state: 'lose', text: 'Skill: Level 18 Harbinger of Madness', note: "your main skill, from Sadist's Mercy" });
    expect(rows.find((r) => r.text.startsWith('Hits with this weapon'))?.note).toBe('not worked out');
    expect(rows.find((r) => r.text.startsWith('Bonded'))?.note).toBe('needs the matching second item');
    expect(rows).toContainEqual({ state: 'change', text: '+34 to Strength', note: 'was +12 to Strength' });
    expect(rows.some((r) => r.state === 'gain' && r.text.startsWith('Adds 19 to 33 Fire'))).toBe(false);
  });

  it('renders the card for a weapon, with verdict, tiles, maths and the not-counted hint', () => {
    const h = card();
    expect(h).toContain('Versus your build');
    expect(h).toContain('weapon set 2');
    expect(h).toContain('verdict-check');
    expect(h).toContain('More damage, but you lose your main skill');
    expect(h.match(/class="tile"/g)).toHaveLength(5);
    expect(h).toContain('Show the maths');
    expect(h).toContain('Not counted, in both numbers');
    expect(h).not.toContain('//');
  });

  it('shows nothing for a non-weapon and a plain message without a character or packs', () => {
    expect(isWeaponItem(BOOTS, bases)).toBe(false);
    expect(card({ item: BOOTS })).not.toContain('Total DPS');
    expect(card({ character: null })).toContain('Import your character');
    expect(card({ set: null })).toContain('Loading the rule packs');
    const old = card({ character: {} as Character });
    expect(old).toContain('verdict-cannot');
    expect(old).toContain('Import it again');
  });
});
