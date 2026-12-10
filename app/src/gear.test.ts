import { describe, expect, it } from 'vitest';
import { cleanGear, findGear, GEAR_MAX_ITEMS, GEAR_MAX_LINES } from './gear';
import { loadCharacter, parsePobXml, saveCharacter } from './pobImport';

const BOOTS = `Rarity: RARE
Loath Pace
Runeforged Pelt Leggings
Armour: 173
Energy Shield: 52
Runic Ward: 41
Unique ID: 8ce4e0d1
Item Level: 82
Quality: 20
Sockets: S
Rune: Greater Desert Rune
LevelReq: 33
Implicits: 3
{enchant}{rune}Bonded: +20 to maximum Life
{enchant}{rune}Bonded: +20 to maximum Mana
{enchant}{rune}+18% to Fire Resistance
35% increased Movement Speed
+113 to maximum Mana
+25% to Lightning Resistance
<ModRange id="4" range="0.5"/>`;
const MERCY = `Rarity: UNIQUE
Sadist&apos;s Mercy
Flanged Mace
Selected Variant: 2
Item Level: 81
Quality: 20
LevelReq: 67
Implicits: 3
Grants Skill: Level 18 Harbinger of Madness
{variant:1}{range:0.5}+99 to Strength
{variant:2}{range:0.5}+12 to Strength
298% increased Physical Damage
Corrupted`;
const RING = `Rarity: MAGIC
Fine Gold Ring of the Whale
Item Level: 60
Implicits: 0
+20 to maximum Life`;
const xml = (o: { alloc?: string; items?: string } = {}) => `<PathOfBuilding2>
<Build className="Warrior" level="80" mainSocketGroup="1"></Build>
<Items activeItemSet="2">
<Item id="1">${BOOTS}</Item><Item id="2">${MERCY}</Item><Item id="3">${RING}</Item><Item id="5">Rarity: RARE
Soul Spark
Diamond
Implicits: 0
+9% increased Fire Damage</Item><Item id="4">Rarity: RARE
Old Hat
Iron Hat
Implicits: 0
+1 to maximum Life</Item>${o.items ?? ''}
<ItemSet id="1"><Slot itemId="4" name="Helmet"/></ItemSet>
<ItemSet id="2"><Slot itemId="1" name="Boots"/><Slot itemId="2" name="Weapon 1 Swap"/><Slot itemId="3" name="Ring 1"/><Slot itemId="0" name="Helmet"/><Slot itemId="9" name="Belt"/></ItemSet>
</Items>
<Tree activeSpec="1"><Spec nodes="${o.alloc ?? '100,200'}"><Sockets><Socket itemId="5" nodeId="200"/><Socket itemId="1" nodeId="300"/></Sockets></Spec></Tree>
</PathOfBuilding2>`;

describe('P10f worn items snapshot', () => {
  it('reads the active item set: slot, base, rarity, Armour, Energy Shield, Ward, runes and the lines with their kind', () => {
    const g = findGear(xml());
    expect(g.map((x) => x.slot)).toEqual(['Boots', 'Weapon 1 Swap', 'Ring 1', 'Jewel socket']);
    expect(g[0]).toEqual({
      slot: 'Boots', name: 'Loath Pace', base: 'Runeforged Pelt Leggings', rarity: 'RARE', quality: 20, itemLevel: 82,
      armour: 173, evasion: null, energyShield: 52, ward: 41, runes: ['Greater Desert Rune'], corrupted: false,
      lines: [
        { text: 'Bonded: +20 to maximum Life', kind: 'rune' }, { text: 'Bonded: +20 to maximum Mana', kind: 'rune' }, { text: '+18% to Fire Resistance', kind: 'rune' },
        { text: '35% increased Movement Speed', kind: 'explicit' }, { text: '+113 to maximum Mana', kind: 'explicit' }, { text: '+25% to Lightning Resistance', kind: 'explicit' },
      ],
    });
  });
  it('keeps the chosen variant, the unescaped name, the corrupted flag, implicit lines and a magic item whose name is its base', () => {
    const g = findGear(xml());
    expect(g[1]).toMatchObject({ name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', corrupted: true, armour: null, itemLevel: 81 });
    expect(g[1].lines).toEqual([
      { text: 'Grants Skill: Level 18 Harbinger of Madness', kind: 'implicit' }, { text: '+12 to Strength', kind: 'implicit' }, { text: '298% increased Physical Damage', kind: 'explicit' },
    ]);
    expect([g[2].name, g[2].base, g[2].rarity]).toEqual(['Fine Gold Ring of the Whale', 'Fine Gold Ring of the Whale', 'MAGIC']);
  });
  it('leaves out the other item set, empty and unknown slots, and jewels in sockets that are not allocated', () => {
    expect(findGear(xml()).some((x) => x.name === 'Old Hat')).toBe(false);
    expect(findGear(xml({ alloc: '100' })).map((x) => x.slot)).toEqual(['Boots', 'Weapon 1 Swap', 'Ring 1']);
    expect(findGear('<PathOfBuilding2></PathOfBuilding2>')).toEqual([]);
  });
  it('caps the items and the lines, and drops the Path of Building code from nothing it keeps', () => {
    const many = Array.from({ length: 40 }, (_, i) => `<Slot itemId="1" name="Flask ${i}"/>`).join('');
    expect(findGear(xml().replace('<ItemSet id="2">', `<ItemSet id="2">${many}`))).toHaveLength(GEAR_MAX_ITEMS);
    const long = Array.from({ length: 50 }, (_, i) => `+${i + 1} to Strength`).join('\n');
    expect(findGear(xml({ items: `<Item id="9">Rarity: RARE\nBig\nGold Ring\nImplicits: 0\n${long}</Item>` })).find((x) => x.slot === 'Belt')!.lines).toHaveLength(GEAR_MAX_LINES);
    expect(JSON.stringify(findGear(xml()))).not.toMatch(/eNrt|Unique ID/);
  });
  it('is saved with the imported character, comes back cleaned, and is missing from a character saved before 0.21.22', () => {
    const c = parsePobXml(xml());
    expect(c.gear!.map((x) => x.name)).toEqual(['Loath Pace', "Sadist's Mercy", 'Fine Gold Ring of the Whale', 'Soul Spark']);
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    saveCharacter(c, store);
    expect(loadCharacter(store)!.gear).toEqual(c.gear);
    store.setItem('poe2app.character', JSON.stringify({ ...c, gear: undefined }));
    expect(loadCharacter(store)!.gear).toBeUndefined();
    expect(cleanGear('x')).toBeUndefined();
    expect(cleanGear([null, 5, { slot: '' }, { slot: 'Boots', name: 7, armour: 'x', lines: [{ text: 'a', kind: 'bad' }, { text: 'ok', kind: 'rune' }, 3] }])).toEqual([
      { slot: 'Boots', name: '', base: '', rarity: '', quality: 0, itemLevel: null, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, lines: [{ text: 'ok', kind: 'rune' }] },
    ]);
  });
});
