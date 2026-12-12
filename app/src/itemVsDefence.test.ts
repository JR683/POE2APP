import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import { trimBases } from './gameDataLib';
import type { GearItem } from './gear';
import { parseItem } from './itemParser';
import { compareDefence } from './itemVsDefence';
import type { DefenceCharacter } from './itemVsDefence';

const pack = loadPack(JSON.parse(raw10));
const cls: [string, string][] = [['Runeforged Tasalian Greaves', 'Boots'], ['Gold Ring', 'Ring'], ['Runeforged Divine Crown', 'Helmet'], ['Tower Shield', 'Shield'], ['Iron Flask', 'Life Flask']];
const bases = trimBases(Object.fromEntries(cls.map(([name, c]) => [name, { domain: 'item', release_state: 'released', name, item_class: c, properties: {} }])));
const text = (c: string, base: string, mods: string[], props = '') => `Item Class: ${c}\nRarity: Rare\nDread Track\n${base}\n--------\n${props}Item Level: 82\n--------\n${mods.join('\n')}\n`;
const gear = (slot: string, name: string, base: string, lines: [string, string?][], armour: number | null = null): GearItem => ({
  slot, name, base, rarity: 'RARE', quality: 20, itemLevel: 82, armour, evasion: null, energyShield: armour ? 52 : null, ward: armour ? 41 : null, runes: [], corrupted: false,
  lines: lines.map(([t, k]) => ({ text: t, kind: (k ?? 'explicit') as GearItem['lines'][number]['kind'] })),
});
const rolow: DefenceCharacter = {
  level: 80, config: { enemyColdPen: 3, enemyFirePen: 3, enemyLightningPen: 3, enemyPhysicalDamage: 965 },
  defence: { Life: 1889, LifeUnreserved: 1889, LifeRecoverable: 1889, LifeRegenRecovery: 75.8, Mana: 890, ManaUnreserved: 890, ManaRegenRecovery: 35.6, EnergyShield: 1339, EnergyShieldRecoveryCap: 1339, EnergyShieldRegenRecovery: 0, Ward: 248, WardRegenRecovery: 12.4, Evasion: 2131, EvadeChance: 19, DeflectionRating: 0, DeflectChance: 0, Armour: 16977, PhysicalDamageReduction: 63, EffectiveBlockChance: 28, FireResist: 67, FireResistOverCap: 0, ColdResist: 75, ColdResistOverCap: 49, LightningResist: 57, LightningResistOverCap: 0, ChaosResist: 37, ChaosResistOverCap: 0 },
  defenceMods: [{ slot: 'Body Armour', item: 'Morior Invictus', line: '+10% of Armour also applies to Chaos Damage' }],
  gear: [
    gear('Boots', 'Loath Pace', 'Runeforged Pelt Leggings', [['Bonded: +20 to maximum Life', 'rune'], ['+18% to Fire Resistance', 'rune'], ['35% increased Movement Speed'], ['97% increased Armour and Energy Shield'], ['+113 to maximum Mana'], ['+25% to Lightning Resistance'], ['+24% to Chaos Resistance'], ['+102 to Stun Threshold']], 173),
    gear('Ring 1', 'Glyph Knuckle', 'Sapphire Ring', [['+113 to maximum Life'], ['+19% to Cold Resistance']]),
    gear('Ring 2', 'Onslaught Coil', 'Gold Ring', [['+108 to maximum Life'], ['+14% to all Elemental Resistances']]),
  ],
};
const BOOTS = text('Boots', 'Runeforged Tasalian Greaves', ['35% increased Movement Speed', '97% increased Armour and Energy Shield', '+96 to maximum Life', '+34% to Fire Resistance', '+29% to Cold Resistance', '+28 to maximum Mana'], 'Armour: 391 (augmented)\nEnergy Shield: 36 (augmented)\n');
const cmp = (t: string, c: DefenceCharacter | null = rolow, p: typeof pack | null = pack) => compareDefence({ character: c, item: parseItem(t, bases), bases, pack: p });

describe('P10g defence compare', () => {
  it('applies boots to the imported numbers: resistances, over the cap, the biggest hit you survive and the pools', () => {
    const r = cmp(BOOTS);
    const o = r.options[0];
    expect([r.kind, r.item, o.slot, o.worn!.name]).toEqual(['ok', { name: 'Dread Track', base: 'Runeforged Tasalian Greaves', itemClass: 'Boots' }, 'Boots', 'Loath Pace']);
    expect(o.resists.map((x) => [x.type, x.now, x.next, x.overNow, x.overNext])).toEqual([['fire', 67, 75, 0, 8], ['cold', 75, 75, 49, 78], ['lightning', 57, 32, 0, 0], ['chaos', 37, 13, 0, 0]]);
    expect(o.maxHits.map((h) => [h.type, h.change])).toEqual([['physical', 2.1], ['fire', 31.5], ['cold', 2.3], ['lightning', -33.7], ['chaos', -24.4]]);
    expect(o.maxHits.filter((h) => h.weakestNow || h.weakestNext).map((h) => h.type)).toEqual(['chaos']);
    expect([o.pools.life, o.pools.energyShield, o.pools.mana]).toEqual([[1889, 1985], [1339, 1323], [890, 805]]);
    expect(o.bases).toEqual([{ label: 'Armour', now: 173, next: 391 }, { label: 'Energy Shield', now: 52, next: 36 }, { label: 'Runic Ward', now: 41, next: null }]);
    expect(r.verdict).toEqual({ tone: 'worse', label: 'Worse for your build', headline: 'Your weakest spot gets weaker',
      text: 'Biggest hit you survive drops: Lightning 34%, Chaos 24%. Biggest hit you survive rises: Fire 32%. Weakest damage type: Chaos 4,619 before, Chaos 3,491 after. Life goes up by 96. Energy Shield goes down by 16. Mana goes down by 85. Base Armour 173 to 391: added as a flat change, without the percent bonuses of your passive tree.' });
  });
  it('lists the lines lost, gained, changed and the same, with the reason a line is not counted', () => {
    const l = cmp(BOOTS).options[0].lines.map((x) => [x.state, x.line, x.note]);
    expect(l).toEqual([
      ['lose', 'Bonded: +20 to maximum Life', 'needs the matching second item'], ['lose', '+25% to Lightning Resistance', null], ['lose', '+24% to Chaos Resistance', null], ['lose', '+102 to Stun Threshold', 'Stun Threshold 1991 to 1985, Ailment Threshold 945 to 993'],
      ['gain', '+96 to maximum Life', null], ['gain', '+29% to Cold Resistance', null], ['change', '+34% to Fire Resistance', null], ['change', '+28 to maximum Mana', null],
      ['same', '35% increased Movement Speed', null], ['same', '97% increased Armour and Energy Shield', 'in item total above'],
    ]);
    expect(cmp(BOOTS).options[0].lines[6]).toMatchObject({ was: '+18% to Fire Resistance', kind: 'explicit' });
  });
  it('compares a ring with each ring you wear and picks the better swap', () => {
    const r = cmp(text('Rings', 'Gold Ring', ['+80 to maximum Life', '+30% to Chaos Resistance']));
    expect(r.options.map((o) => [o.slot, o.worn!.name, o.verdict.tone])).toEqual([['Ring 1', 'Glyph Knuckle', 'better'], ['Ring 2', 'Onslaught Coil', 'mixed']]);
    expect([r.pick, r.verdict.label, r.verdict.headline]).toEqual([0, 'Better for your build', 'Safer']);
  });
  it("reads damage taken as lines too, and says can't tell when no line changes the numbers", () => {
    const t = cmp(text('Helmet', 'Runeforged Divine Crown', ['20% of Lightning damage taken as Cold damage']));
    expect(t.options[0].changed).toBe(true);
    expect(t.options[0].maxHits.find((h) => h.type === 'lightning')!.change!).toBeGreaterThan(5);
    const none = cmp(text('Helmet', 'Runeforged Divine Crown', ['+10 to Strength']));
    expect([none.options[0].changed, none.verdict.tone, none.verdict.label]).toEqual([false, 'unknown', "Can't tell"]);
    expect(none.verdict.text).toContain('nothing to compare');
  });
  it('compares with an empty slot as all gain, and never changes the saved character', () => {
    const before = JSON.stringify(rolow);
    const r = cmp(text('Helmet', 'Runeforged Divine Crown', ['+50 to maximum Life', '+10% to Chaos Resistance']));
    expect([r.options[0].slot, r.options[0].worn, r.options[0].lines.map((x) => x.state), r.verdict.tone]).toEqual(['Helmet', null, ['gain', 'gain'], 'better']);
    expect(JSON.stringify(rolow)).toBe(before);
  });
  it("says can't tell, with a reason, instead of guessing", () => {
    const no = (r: ReturnType<typeof cmp>, kind: string): void => {
      expect([r.kind, r.verdict.tone, r.verdict.text, r.options]).toEqual([kind, 'unknown', r.reason, []]);
    };
    no(cmp(BOOTS, null), 'no-character');
    no(cmp(BOOTS, { level: 80 }), 'no-defence');
    no(cmp(BOOTS, { ...rolow, gear: undefined }), 'no-gear');
    no(cmp(BOOTS, rolow, null), 'no-rules');
    no(cmp(text('Boots', 'Unknown Boots', [])), 'unknown-base');
    no(cmp(text('Flasks', 'Iron Flask', ['+10 to maximum Life'])), 'not-supported');
    expect(cmp(text('Flasks', 'Iron Flask', [])).reason).toContain('Life Flask items are not compared');
  });
});
