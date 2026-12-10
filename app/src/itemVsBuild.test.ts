import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import { trimBases } from './gameDataLib';
import { parseItem } from './itemParser';
import { compareWeapon } from './itemVsBuild';
import { sumChanges, sumLines } from './itemStats';
import type { Offence } from './offence/skills';

const pack = loadPack(JSON.parse(raw10));
const entry = (name: string, itemClass: string, tags: string[], p: Record<string, unknown>) =>
  [name, { domain: 'item', release_state: 'released', name, item_class: itemClass, tags, properties: p }] as const;
const bases = trimBases(Object.fromEntries([
  entry('Flanged Mace', 'One Hand Mace', ['onehand'], { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 }),
  entry('Molten Hammer', 'One Hand Mace', ['onehand'], { attack_time: 690, critical_strike_chance: 500, physical_damage_min: 71, physical_damage_max: 118 }),
  entry('Wildwood Talisman', 'Talisman', ['twohand'], { attack_time: 800, critical_strike_chance: 800, physical_damage_min: 67, physical_damage_max: 112 }),
  entry('Runeforged Pelt Leggings', 'Boots', ['boots'], {}),
]));
const text = (cls: string, base: string, mods: string[]) => `Item Class: ${cls}\nRarity: Rare\nDoom Hammer\n${base}\n--------\nQuality: +20% (augmented)\n--------\nItem Level: 81\n--------\n${mods.join('\n')}\n`;
const MACE = text('One Hand Maces', 'Molten Hammer', ['175% increased Physical Damage', 'Adds 23 to 41 Physical Damage', 'Adds 19 to 33 Fire Damage',
  '+3.1% to Critical Hit Chance', '18% increased Attack Speed', '+34 to Strength']);
const PLAIN = text('One Hand Maces', 'Molten Hammer', []);
const TALISMAN = text('Talismans', 'Wildwood Talisman', ['220% increased Physical Damage', 'Adds 120 to 200 Physical Damage']);
const BOOTS = text('Boots', 'Runeforged Pelt Leggings', ['+96 to maximum Life']);
const g = (name: string, level: number, slot: string | null = null, source: string | null = null) => ({ name, level, supports: [], enabled: true, set1: true, set2: true, slot, source });
const MERCY = ['Grants Skill: Level 18 Harbinger of Madness', 'Hits with this weapon inflict 5 Gruelling Madness', '+12 to Strength',
  'Bonded: Adds 6 to 10 Physical Damage to Attacks', '298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'];
const weapon = (lines: string[]) => ({ slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, lines });
const build = (over: Partial<Offence> = {}): Offence => ({
  main: 1, weaponSet: 2, offhand: null, groups: [g('Harbinger of Madness', 18, 'Weapon 1 Swap', 'Item:14:Sadist'), g('Raise Shield', 1)], weapon: weapon(MERCY), stats: {}, ...over,
});
const free = (): Offence => build({ groups: [g('Forge Hammer', 20)], weapon: weapon(MERCY.slice(1)) });
const cmp = (t: string, o: Offence | null = build(), b = bases, p: typeof pack | null = pack) => compareWeapon({ offence: o, item: parseItem(t, b), bases: b, pack: p });

describe('P10e item lines to sums', () => {
  it('adds up life, attributes, resistances and movement speed, leaves unknown lines alone, and lists only the sums that differ', () => {
    const r = sumLines(['+96 to maximum Life', '+34 to Strength', '+10 to all Attributes (rune)', '+34% to Fire Resistance', '+29% to Fire and Cold Resistances',
      '+10% to all Elemental Resistances', '-12% to Chaos Resistance', '35% increased Movement Speed', '10% reduced Movement Speed', 'Adds 3 to 5 Fire Damage']);
    expect([r.sums.life, r.sums.str, r.sums.dex, r.sums.fire, r.sums.cold, r.sums.chaos, r.sums.movement]).toEqual([96, 44, 10, 73, 39, -12, 25]);
    expect(r.other).toEqual(['Adds 3 to 5 Fire Damage']);
    expect(r.counted).toHaveLength(9);
    const a = sumLines(['+12 to Strength', '+20% to Fire Resistance']).sums;
    const b = sumLines(['+34 to Strength', '+20% to Fire Resistance', '+5 to maximum Life']).sums;
    expect(sumChanges(a, b).map((c) => [c.key, c.diff])).toEqual([['life', 5], ['str', 22]]);
  });
});

describe('P10e weapon compare', () => {
  it("works out Sadist's Mercy against a rare Molten Hammer with the Offence tab numbers (497.6 and 758.4)", () => {
    const r = cmp(MACE);
    expect(r.kind).toBe('ok');
    expect([r.now!.totalDps, r.next!.totalDps].map((v) => Math.round(v * 10) / 10)).toEqual([497.6, 758.4]);
    expect([r.now!.attackRate, r.next!.attackRate, r.next!.critChance]).toEqual([1.86, 1.71, 8.1]);
    expect([r.change.total, r.change.physical, r.change.elemental]).toEqual([52.4, 43.5, null]);
    expect(r.next!.ranges.map((x) => [x.type, x.min, x.max])).toEqual([['physical', 310, 525], ['fire', 19, 33]]);
    expect(r.maths[1]).toContain('758.4 damage a second');
  });
  it('says more damage but you lose your main skill, never gives Harbinger a DPS, and lists the lines and stats', () => {
    const r = cmp(MACE);
    expect(r.skills).toEqual([{ name: 'Harbinger of Madness', level: 18, state: 'lose', main: true }]);
    expect(r.mainLost).toBe(true);
    expect(r.verdict).toEqual({ tone: 'mixed', label: 'Mixed', headline: 'More damage, but you lose your main skill',
      text: "This weapon hits 52% harder on paper. Harbinger of Madness only comes with Sadist's Mercy." });
    expect(r.lines).toEqual([
      { state: 'lose', line: 'Hits with this weapon inflict 5 Gruelling Madness', was: null, note: 'not worked out' },
      { state: 'lose', line: 'Bonded: Adds 6 to 10 Physical Damage to Attacks', was: null, note: 'needs the matching second item' },
      { state: 'change', line: '+34 to Strength', was: '+12 to Strength', note: null },
    ]);
    expect(r.stats.map((c) => [c.key, c.now, c.next])).toEqual([['str', 12, 34]]);
  });
  it('says worse when the pasted weapon is weaker and the skill is lost', () => {
    const r = cmp(PLAIN);
    expect(r.change.total!).toBeLessThan(0);
    expect([r.verdict.tone, r.verdict.label, r.verdict.headline]).toEqual(['worse', 'Worse for your build', 'Less damage, and you lose your main skill']);
  });
  it('says better when nothing is lost, and mixed when a skill that is not the main one goes', () => {
    const b = cmp(MACE, free());
    expect([b.skills, b.verdict.tone, b.verdict.label, b.verdict.headline]).toEqual([[], 'better', 'Better for your build', 'More damage']);
    const m = cmp(MACE, build({ groups: [g('Forge Hammer', 20), g('Harbinger of Madness', 18, 'Weapon 1 Swap', 'Item:14:Sadist')] }));
    expect(m.mainSkill).toBe('Forge Hammer');
    expect(m.mainLost).toBe(false);
    expect(m.verdict.headline).toBe('More damage, but you lose a skill');
    expect(m.verdict.text).toBe('This weapon hits 52% harder on paper. You would also lose Harbinger of Madness.');
  });
  it('notes a two-handed weapon taking the off hand, and a one-handed one freeing it', () => {
    const shield = { slot: 'Weapon 2 Swap', name: 'Nightfall', base: 'Tower Shield', rarity: 'UNIQUE', quality: 0, lines: [] };
    const two = cmp(TALISMAN, { ...free(), offhand: shield });
    expect([two.now!.twoHanded, two.next!.twoHanded, two.offhandLost]).toEqual([false, true, true]);
    expect(two.handNote).toBe('This weapon is two-handed, so Nightfall would have to go. Its numbers are not counted here.');
    expect([two.verdict.tone, two.verdict.headline]).toEqual(['mixed', 'More damage, but it takes your off hand']);
    expect(two.verdict.text).toContain('It takes both hands, so Nightfall would have to go.');
    const bare = cmp(TALISMAN, free());
    expect([bare.offhandLost, bare.handNote]).toEqual([false, 'This weapon is two-handed. You have no off hand now, so nothing is lost.']);
    const chant = build({ groups: [g('Shred', 18)], weapon: { ...weapon([]), base: 'Wildwood Talisman' } });
    expect(cmp(MACE, chant).handNote).toBe('This weapon is one-handed, so you could add an off hand. That gain is not counted here.');
  });
  it("says can't tell, with a reason, instead of guessing", () => {
    const no = (r: ReturnType<typeof cmp>, kind: string): void => {
      expect([r.kind, r.verdict.tone, r.verdict.label, r.now]).toEqual([kind, 'unknown', "Can't tell", null]);
      expect(r.verdict.text).toBe(r.reason);
    };
    no(cmp(MACE, null), 'no-character');
    no(cmp(MACE, build({ weapon: null })), 'no-weapon');
    no(cmp(MACE, build(), []), 'no-game-data');
    no(cmp(BOOTS), 'not-a-weapon');
    no(cmp(text('One Hand Maces', 'Unknown Mace', [])), 'unknown-base');
    no(cmp(MACE, build({ weapon: { ...weapon([]), base: 'Gone Mace' } })), 'unknown-base');
    no(cmp(MACE, build(), bases, null), 'no-rules');
  });
});
