// P11: a pasted weapon's header numbers come first, two-line mods are split, Unscalable Value lines count, the main-skill guard and the
// defence card's base armour, evasion and energy shield row. Frostbreath is Jerry's own Ctrl+C copy.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import DefenceVsCard from './DefenceVsCard';
import { trimBases } from './gameDataLib';
import { parseItem } from './itemParser';
import { compareWeapon, mainUsesWeapon, weaponHeader } from './itemVsBuild';
import { compareDefence } from './itemVsDefence';
import type { Offence } from './offence/skills';
import type { SkillData } from './skillDataLib';

const pack = loadPack(JSON.parse(raw10));
const set: PackSet = { packs: [{ id: pack.id, file: `${pack.id}.json`, label: '1.0', isDefault: true, patch: pack.patch, pack }], errors: [] };
const entry = (name: string, itemClass: string, tags: string[], p: Record<string, unknown>) =>
  [name, { domain: 'item', release_state: 'released', name, item_class: itemClass, tags, properties: p }] as const;
const bases = trimBases(Object.fromEntries([
  entry('Flanged Mace', 'One Hand Mace', ['onehand'], { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 }),
  entry('Runeforged Slim Mace', 'One Hand Mace', ['onehand'], { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 96, physical_damage_max: 145 }),
  entry('Runeforged Tasalian Greaves', 'Boots', ['boots'], {}),
]));
const D = '\u2014';
const FROST = ['Item Class: One Hand Maces', 'Rarity: Unique', 'Frostbreath', 'Runeforged Slim Mace', '--------', 'Quality: +20% (augmented)',
  'Physical Damage: 97-148 (augmented)', 'Cold Damage: 60-88 (cold)', 'Critical Hit Chance: 10.00% (augmented)', 'Attacks per Second: 1.55', '--------',
  'Requires: Level 38, 68 Str', '--------', 'Sockets: S ', '--------', 'Item Level: 59', '--------', `{ Corruption Enhancement ${D} Damage, Physical, Attack }`,
  '21(15-25)% increased Physical Damage', '--------', '18% increased Physical Damage (rune)', '--------', `{ Unique Modifier ${D} Damage, Physical, Attack }`,
  'Adds 10(8-12) to 17(16-20) Physical Damage', `{ Unique Modifier ${D} Damage, Elemental, Cold, Attack }`, 'Adds 12(8-12) to 16(16-20) Cold Damage', '{ Unique Modifier }',
  `All Damage from Hits with this Weapon Contributes to Freeze Buildup ${D} Unscalable Value`, '{ Unique Modifier }', `Culling Strike against Frozen Enemies ${D} Unscalable Value`,
  `{ Unique Modifier ${D} Attack, Critical }`, '+5% to Critical Hit Chance', '--------', 'A merciful murderer swept through the streets of Sarn',
  'Robbing breath from the weak and worthless.', '--------', 'Corrupted'].join('\n');
const NO_HEAD = FROST.split('\n').filter((l) => !/^(Physical|Cold) Damage:|^Critical Hit Chance:|^Attacks per Second:/.test(l)).join('\n');
const g = (name: string, level: number, slot: string | null = null, source: string | null = null) => ({ name, level, supports: [], enabled: true, set1: true, set2: true, slot, source });
const MERCY = ['Grants Skill: Level 18 Harbinger of Madness', 'Hits with this weapon inflict 5 Gruelling Madness', '+12 to Strength',
  'Bonded: Adds 6 to 10 Physical Damage to Attacks', '298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'];
const build = (over: Partial<Offence> = {}): Offence => ({
  main: 1, weaponSet: 2, offhand: null, groups: [g('Harbinger of Madness', 18, 'Weapon 1 Swap', 'Item:14:Sadist'), g('Raise Shield', 1)],
  weapon: { slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, lines: MERCY }, stats: {}, ...over,
});
const cmp = (t: string, o: Offence = build(), weaponSkill: boolean | null = null) => compareWeapon({ offence: o, item: parseItem(t, bases), bases, pack, weaponSkill });
const data = { skills: [{ name: 'Shred' }], itemSkills: [{ name: 'Harbinger of Madness', kind: 'spell' }, { name: 'Flail Strike', kind: 'attack' }] } as unknown as SkillData;

describe('P11 weapon header first', () => {
  it('reads Frostbreath: flavour and Corrupted are not mods, Unscalable Value lines count without the suffix', () => {
    const item = parseItem(FROST, bases);
    const mods = item.mods.map((m) => m.text);
    expect(mods).toContain('All Damage from Hits with this Weapon Contributes to Freeze Buildup');
    expect(mods).toContain('Culling Strike against Frozen Enemies');
    expect(mods.some((m) => /merciful|Robbing|Unscalable/.test(m))).toBe(false);
    const h = weaponHeader(item)!;
    expect(h.ranges).toEqual([{ type: 'physical', min: 97, max: 148 }, { type: 'cold', min: 60, max: 88 }]);
    expect([h.attackRate, h.critChance]).toEqual([1.55, 10]);
    expect(h.totalDps).toBeCloseTo(304.575, 3);
  });
  it('uses the header numbers, not a rebuild from the base, and says so in the maths', () => {
    const c = cmp(FROST);
    expect([c.kind, c.source]).toEqual(['ok', 'header']);
    expect(c.next!.totalDps).toBeCloseTo(304.575, 3);
    expect(c.next!.physicalDps).toBeCloseTo(189.875, 3);
    expect(c.next!.elementalDps).toBeCloseTo(114.7, 3);
    expect(c.next!.critChance).toBe(10);
    expect(c.change.total).toBe(-38.8);
    expect(c.maths[1]).toContain("read from the item's own header");
    expect(c.lines.some((l) => /increased Physical Damage|Adds 10 to 17/.test(l.line))).toBe(false);
    expect(c.verdict.headline).toBe('Less damage, and you lose your main skill');
    expect(c.verdict.text).toContain('39% softer');
  });
  it('falls back to the mod lines when there is no header, and says that too', () => {
    const c = cmp(NO_HEAD);
    expect([c.kind, c.source]).toEqual(['ok', 'lines']);
    expect(c.next!.totalDps).toBeGreaterThan(330);
    expect(c.maths[1]).toContain('worked out from its mod lines');
  });
  it('reads other header forms: one Elemental line with commas, and Fire with its tag', () => {
    const t = (p: string) => weaponHeader(parseItem(`Item Class: One Hand Maces\nRarity: Rare\nX\nRuneforged Slim Mace\n--------\n${p}\nAttacks per Second: 2.00\n--------\nItem Level: 80\n`, bases));
    const e = t('Elemental Damage: 10-20 (augmented), 5-9 (augmented)\nChaos Damage: 3-7 (augmented)')!;
    expect(e.ranges.map((r) => r.type)).toEqual(['chaos', 'elemental', 'elemental']);
    expect([e.elementalDps, e.totalDps]).toEqual([44, 54]);
    expect(t('Elemental Damage: 5-10 (fire), 1-3 (cold)')!.ranges.map((r) => r.type)).toEqual(['fire', 'cold']);
    expect(t('Fire Damage: 5-10 (fire)')!.ranges).toEqual([{ type: 'fire', min: 5, max: 10 }]);
    expect(t('Quality: +20% (augmented)')).toBeNull();
  });
});

describe('P11 main skill guard', () => {
  it('knows weapon attacks, item spells and what it does not know', () => {
    expect(mainUsesWeapon(build(), data)).toBe(false);
    expect(mainUsesWeapon(build({ groups: [g('Shred', 20)] }), data)).toBe(true);
    expect(mainUsesWeapon(build({ groups: [g('Flail Strike', 20)] }), data)).toBeNull();
    expect(mainUsesWeapon(build(), null)).toBeNull();
  });
  it('says weapon damage may not matter instead of a damage verdict', () => {
    const lost = cmp(FROST, build(), false).verdict;
    expect([lost.tone, lost.headline]).toEqual(['worse', 'You lose your main skill']);
    expect(lost.text.startsWith('Harbinger of Madness is not one of the weapon attacks the app knows')).toBe(true);
    const kept = cmp(FROST, build({ groups: [g('Spark', 20)] }), false).verdict;
    expect([kept.tone, kept.headline]).toEqual(['unknown', 'Weapon damage may not matter for your main skill']);
    expect(cmp(FROST, build({ groups: [g('Spark', 20)] }), true).verdict.headline).not.toContain('main skill');
  });
});

const BOOTS = ['Item Class: Boots', 'Rarity: Rare', 'Dread Track', 'Runeforged Tasalian Greaves', '--------', 'Armour: 391 (augmented)', '--------', 'Item Level: 82', '--------',
  '{ Prefix Modifier "Hale" (Tier: 3) }', '+120(110-129) to maximum Life', '{ Suffix Modifier "Two" (Tier: 1) }', '+20(15-25)% to Cold Resistance', '+10(8-12) to Strength'].join('\n');
const character = {
  level: 80, config: { enemyColdPen: 3, enemyFirePen: 3, enemyLightningPen: 3, enemyPhysicalDamage: 965 },
  defence: { Life: 1889, Mana: 890, EnergyShield: 1339, Evasion: 2131, Armour: 16977, FireResist: 67, ColdResist: 70, LightningResist: 57, ChaosResist: 37 },
  gear: [{ slot: 'Boots', name: 'Old Boots', base: 'Runeforged Tasalian Greaves', rarity: 'RARE', quality: 20, itemLevel: 82, armour: 4000, evasion: null, energyShield: 900,
    ward: null, runes: [], corrupted: false, lines: [] }],
};

describe('P11 defence: two-line mods and base defences', () => {
  it('splits a two-line mod, and a big base armour drop is never Better', () => {
    const r = compareDefence({ character, item: parseItem(BOOTS, bases), bases, pack });
    const o = r.options[0];
    expect(o.lines.map((l) => [l.state, l.line])).toEqual([['gain', '+120 to maximum Life'], ['gain', '+20% to Cold Resistance'], ['gain', '+10 to Strength']]);
    expect(o.resists.find((x) => x.type === 'cold')!.next).toBe(75);
    expect([o.verdict.tone, o.verdict.headline]).toEqual(['worse', 'Less safe']);
    expect(o.verdict.text).toContain('Base Armour 4,000 to 391, Energy Shield 900 to 0: added as a flat change, without the percent bonuses of your passive tree.');
  });
  it('shows the base defences row on the card', () => {
    const html = renderToStaticMarkup(createElement(DefenceVsCard, { item: parseItem(BOOTS, bases), bases, character: character as never, set }));
    expect(html).toContain('Base defences of the item, added to your numbers as flat changes (no passive tree percent bonuses): Armour 4,000 \u2192 391, Energy Shield 900 \u2192 none');
  });
});
