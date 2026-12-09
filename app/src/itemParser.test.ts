import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ItemDetails } from './ItemView';
import { parseItem } from './itemParser';

const RARE = `Item Class: Crossbows
Rarity: Rare
Gloom Thorn
Siege Crossbow
--------
Quality: +20% (augmented)
Physical Damage: 300-700 (augmented)
Attacks per Second: 1.90
--------
Requires: Level 79, 89 (unmet) Str, 89 Dex
--------
Sockets: S S
--------
Item Level: 82
--------
36% increased Physical Damage (rune)
--------
{ Implicit Modifier }
Grenade Skills Fire an additional Projectile
--------
{ Prefix Modifier "Merciless" (Tier: 1) \u2014 Damage, Physical, Attack }
173(170-179)% increased Physical Damage
{ Prefix Modifier "Dictator's" (Tier: 2) \u2014 Damage, Physical }
78(75-79)% increased Physical Damage
+175(150-200) to Accuracy Rating
{ Suffix Modifier "of Infamy" (Tier: 3) \u2014 Attack, Speed }
23(23-25)% increased Attack Speed (fractured)
--------
Fractured Item`;

const BASIC = `Item Class: Gloves
Rarity: Rare
Dread Grip
Iron Gauntlets
--------
Armour: 120
--------
Requires: Level 40, 50 Str
--------
Item Level: 60
--------
+8% to Fire Resistance (implicit)
--------
+45 to maximum Life
12% increased Rarity of Items found
Corrupted`;

describe('item parser', () => {
  it('reads an advanced copy with tiers, rolls, runes and flags', () => {
    const it1 = parseItem(RARE);
    expect(it1.rarity).toBe('rare');
    expect(it1.name).toBe('Gloom Thorn');
    expect(it1.baseType).toBe('Siege Crossbow');
    expect(it1.itemClass).toBe('Crossbows');
    expect(it1.itemLevel).toBe(82);
    expect(it1.quality).toBe(20);
    expect(it1.sockets).toBe(2);
    expect(it1.requires).toEqual({ level: 79, str: 89, dex: 89, int: 0 });
    expect(it1.fractured).toBe(true);
    expect(it1.advanced).toBe(true);
    expect(it1.affixes).toEqual({ prefix: 2, suffix: 1 });
    expect(it1.properties.find((p) => p.name === 'Physical Damage')).toEqual({ name: 'Physical Damage', value: '300-700', augmented: true });
    const mods = it1.mods;
    expect(mods.map((m) => m.kind)).toEqual(['rune', 'implicit', 'explicit', 'explicit', 'fractured']);
    expect(mods[2]).toMatchObject({ slot: 'prefix', name: 'Merciless', tier: 1, tags: ['Damage', 'Physical', 'Attack'], text: '173% increased Physical Damage' });
    expect(mods[2].roll).toBe(0.33);
    expect(mods[3].values.length).toBe(2);
    expect(mods[3].text).toContain(' / +175 to Accuracy Rating');
    expect(mods[4].roll).toBe(0);
  });

  it('reads a basic copy without tiers', () => {
    const g = parseItem(BASIC);
    expect(g.advanced).toBe(false);
    expect(g.affixes).toBeNull();
    expect(g.corrupted).toBe(true);
    expect(g.mods.map((m) => [m.kind, m.text])).toEqual([
      ['implicit', '+8% to Fire Resistance'],
      ['explicit', '+45 to maximum Life'],
      ['explicit', '12% increased Rarity of Items found'],
    ]);
    expect(g.mods[1].values[0].value).toBe(45);
    expect(g.mods[1].tier).toBeNull();
  });

  it('matches bases for magic and unidentified items, and reads uniques and currency', () => {
    const bases = [
      { id: 'a', name: 'Iron Greaves', itemClass: 'Boots', dropLevel: 1, level: 1, str: 0, dex: 0, int: 0, tags: [] },
      { id: 'b', name: 'Greaves', itemClass: 'Boots', dropLevel: 1, level: 1, str: 0, dex: 0, int: 0, tags: [] },
    ];
    const magic = parseItem('Item Class: Boots\nRarity: Magic\nSturdy Iron Greaves of the Bear\n--------\nItem Level: 12\n--------\n+30 to maximum Life', bases);
    expect(magic.base?.id).toBe('a');
    expect(magic.baseType).toBe('Iron Greaves');
    const unid = parseItem('Item Class: Boots\nRarity: Rare\nIron Greaves\n--------\nUnidentified', bases);
    expect(unid.unidentified).toBe(true);
    expect(unid.baseType).toBe('Iron Greaves');
    expect(unid.base?.id).toBe('a');
    const u = parseItem('Item Class: Rings\nRarity: Unique\nQuiet Drift\nSapphire Ring\n--------\n{ Unique Modifier \u2014 Mana }\n+30(20-40) to maximum Mana\n--------\nMoonlight falls on still water.');
    expect(u.rarity).toBe('unique');
    expect(u.baseType).toBe('Sapphire Ring');
    expect(u.flavour).toEqual(['Moonlight falls on still water.']);
    expect(u.mods[0].roll).toBe(0.5);
    const c = parseItem('Item Class: Stackable Currency\nRarity: Currency\nExalted Orb\n--------\nStack Size: 3/20\n--------\nAugments a Rare item with a new modifier');
    expect(c.rarity).toBe('currency');
    expect(c.properties[0]).toMatchObject({ name: 'Stack Size', value: '3/20' });
  });

  it('refuses text that is not an item', () => {
    expect(() => parseItem('')).toThrow('Paste an item first.');
    expect(() => parseItem('hello there')).toThrow('does not look like item text');
    expect(() => parseItem('x'.repeat(20_001))).toThrow('too long');
  });

  it('renders the item with tier, roll and affix counts', () => {
    const html = renderToStaticMarkup(createElement(ItemDetails, { item: parseItem(RARE) }));
    expect(html).toContain('Gloom Thorn');
    expect(html).toContain('rarity-rare');
    expect(html).toContain('Tier 1');
    expect(html).toContain('Roll 33%');
    expect(html).toContain('Prefixes 2, suffixes 1');
  });
});
