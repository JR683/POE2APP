// VS2: shared test fixtures for the off hand cards (a Titan with Nightfall in weapon set 2, and a bow build). Used by tests only.
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import { trimBases } from './gameDataLib';
import type { GearItem } from './gear';
import { parseItem } from './itemParser';
import { compareDefence } from './itemVsDefence';
import type { DefenceCharacter } from './itemVsDefence';

export const pack = loadPack(JSON.parse(raw10));
export const entry = (name: string, c: string, tags: string[], p: Record<string, unknown>) => [name, { domain: 'item', release_state: 'released', name, item_class: c, tags, properties: p }] as const;
export const bases = trimBases(Object.fromEntries([
  entry('Runemastered Glacial Fortress', 'Shield', ['shield'], { block: 26, armour: { min: 300, max: 300 } }),
  entry('Painted Tower Shield', 'Shield', ['shield'], {}),
  entry('Woven Focus', 'Focus', ['focus'], { block: null }),
  entry('Fire Quiver', 'Quiver', ['quiver'], {}),
  entry('Flanged Mace', 'One Hand Mace', ['onehand'], { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 }),
  entry('Felled Greatclub', 'Two Hand Mace', ['twohand'], { attack_time: 870, critical_strike_chance: 500, physical_damage_min: 90, physical_damage_max: 150 }),
  entry('Recurve Bow', 'Bow', ['bow', 'twohand'], { attack_time: 900, critical_strike_chance: 500, physical_damage_min: 20, physical_damage_max: 50 }),
]));
export const worn = (slot: string, name: string, base: string, lines: string[]): GearItem => ({ slot, name, base, rarity: 'RARE', quality: 20, itemLevel: 82, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, lines: lines.map((t) => ({ text: t, kind: 'explicit' as const })) });
export const NIGHTFALL = ['+25% of Armour also applies to Elemental Damage', 'Grants Skill: Raise Shield', 'Grants Skill: Level 18 Soaring Midnight', '10% increased Block chance', '430% increased Armour', '+32% to Cold Resistance'];
export const mercy = { slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, lines: ['298% increased Physical Damage'] };
export const rolow: DefenceCharacter = {
  level: 80, config: { enemyPhysicalDamage: 965 },
  defence: { Life: 1889, Mana: 890, EnergyShield: 1339, Ward: 248, Evasion: 2131, Armour: 16977, EffectiveBlockChance: 28, FireResist: 67, ColdResist: 75, ColdResistOverCap: 49, LightningResist: 57, ChaosResist: 37 },
  defenceMods: [{ slot: 'Weapon 2 Swap', item: 'Nightfall', line: '+25% of Armour also applies to Elemental Damage' }],
  gear: [worn('Weapon 1 Swap', "Sadist's Mercy", 'Flanged Mace', mercy.lines), worn('Weapon 2 Swap', 'Nightfall', 'Runemastered Glacial Fortress', NIGHTFALL)],
  offence: { weaponSet: 2, weapon: mercy },
};
export const SHIELD = 'Item Class: Shields\nRarity: Rare\nStorm Bulwark\nRunemastered Glacial Fortress\n--------\nBlock chance: 30%\nArmour: 512 (augmented)\n--------\nGrants Skill: Raise Shield\n--------\nItem Level: 82\n--------\n+120 to maximum Life\n+38% to Lightning Resistance\n+31% to Chaos Resistance\n18% increased Block chance\n';
export const FOCUS = 'Item Class: Foci\nRarity: Rare\nGloom Charm\nWoven Focus\n--------\nEnergy Shield: 84 (augmented)\n--------\nItem Level: 82\n--------\n+62 to maximum Energy Shield\n+28% to Fire Resistance\n+1 to Level of all Spell Skills\n';
export const QUIVER = 'Item Class: Quivers\nRarity: Rare\nHail Song\nFire Quiver\n--------\nItem Level: 82\n--------\nAdds 3 to 5 Fire Damage to Attacks (implicit)\n--------\n+71 to maximum Life\n+24% to Cold Resistance\n';
export const cmp = (t: string, c: DefenceCharacter = rolow) => compareDefence({ character: c, item: parseItem(t, bases), bases, pack });

export const bow = { slot: 'Weapon 1', name: 'Hawk Song', base: 'Recurve Bow', rarity: 'RARE', quality: 0, lines: [] };
export const archer: DefenceCharacter = { ...rolow, defence: { ...rolow.defence, EffectiveBlockChance: 0 }, offence: { weaponSet: 1, weapon: bow }, defenceMods: [], gear: [worn('Weapon 1', 'Hawk Song', 'Recurve Bow', []), worn('Weapon 2', 'Old Quiver', 'Fire Quiver', ['Adds 1 to 3 Physical Damage to Attacks', '+30 to maximum Life'])] };
