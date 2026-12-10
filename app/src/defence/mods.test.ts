import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadCharacter, parsePobXml, saveCharacter } from '../pobImport';
import { activeWeaponSet, classifyMods, cleanModLines, gearModLines } from './mods';
import type { ModLine } from './mods';
import { loadPack } from './pack';

const one = loadPack(JSON.parse(raw10));
const ea = loadPack(JSON.parse(raw05));
const L = (slot: string, item: string, line: string): ModLine => ({ slot, item, line });
// The lines gearModLines reads from rolow's real export (weapon set 2 is its main skill's set, so Nightfall counts).
const ROLOW = [
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '+25% of Armour also applies to Elemental Damage'),
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '20% of Fire damage taken as Cold damage'),
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '20% of Lightning damage taken as Cold damage'),
  L('Body Armour', 'Morior Invictus', '+10% of Armour also applies to Chaos Damage'),
];
const xml = (o: { set1: string; set2: string; useSecond?: string; variant?: string; alloc?: string }) => `<PathOfBuilding2>
<Build className="Warrior" level="80" mainSocketGroup="2" targetVersion="0_1"></Build>
<Skills activeSkillSet="1"><SkillSet id="1">
<Skill enabled="true" set1="true" set2="true"><Gem nameSpec="Boneshatter"/></Skill>
<Skill enabled="true" set1="${o.set1}" set2="${o.set2}"><Gem nameSpec="Earthquake"/></Skill>
</SkillSet></Skills>
<Items activeItemSet="1">
<Item id="1">Rarity: UNIQUE
Main Shield
Tower Shield
{enchant}{rune}+20% of Armour also applies to Cold Damage
</Item>
<Item id="2">Rarity: UNIQUE
Swap Shield
Tower Shield
{tags:resistance}30% of Lightning damage taken as Fire damage
Bonded: +50% of Armour also applies to Fire Damage
</Item>
<Item id="3">Rarity: RARE
Coat
Plate
Selected Variant: ${o.variant ?? '1'}
{variant:1}{range:0.5}15% of Physical Damage taken as Chaos Damage
{variant:2}+40% of Armour also applies to Elemental Damage
+30% of Armour also applies to Elemental Damage while on full Energy Shield
</Item>
<Item id="4">Rarity: MAGIC
Flask
Armour also applies to Fire Damage
</Item>
<Item id="5">Rarity: RARE
Jewel
Diamond
+5% of Armour also applies to Chaos Damage
</Item>
<ItemSet id="1" useSecondWeaponSet="${o.useSecond ?? 'nil'}">
<Slot itemId="1" name="Weapon 2"/><Slot itemId="2" name="Weapon 2 Swap"/><Slot itemId="3" name="Body Armour"/><Slot itemId="4" name="Flask 1"/><Slot itemId="0" name="Helmet"/>
</ItemSet>
</Items>
<Tree activeSpec="1"><Spec nodes="${o.alloc ?? '100,200'}" treeVersion="0_5"><Sockets><Socket itemId="5" nodeId="200"/></Sockets></Spec></Tree>
</PathOfBuilding2>`;

describe('D5 item mods: Armour applies to and damage taken as', () => {
  it('reads the wording Path of Building reads, with Elemental meaning Fire, Cold and Lightning', () => {
    const m = classifyMods([
      L('Body Armour', 'A', '+43% of Armour also applies to Elemental Damage'), L('Helmet', 'B', '+10% of Armour also applies to Chaos Damage'),
      L('Gloves', 'C', 'Armour also applies to Cold Damage taken from Hits'), L('Boots', 'D', '20% of Fire damage taken as Cold damage'),
      L('Boots', 'D', '10% of Elemental Damage taken as Chaos Damage'), L('Ring 1', 'E', '9% of Physical Damage from Hits taken as Damage of a Random Element'),
      L('Flask 1', 'F', '+50% of Armour also applies to Fire Damage'), L('Charm 1', 'G', '30% of Physical Damage taken as Fire Damage'),
    ], one);
    expect(m.armourAppliesTo).toEqual({ fire: 43, cold: 143, lightning: 43, chaos: 10 });
    expect(m.shift).toEqual([
      { from: 'fire', to: 'cold', pct: 20 }, { from: 'fire', to: 'chaos', pct: 10 }, { from: 'cold', to: 'chaos', pct: 10 }, { from: 'lightning', to: 'chaos', pct: 10 },
      { from: 'physical', to: 'fire', pct: 3 }, { from: 'physical', to: 'cold', pct: 3 }, { from: 'physical', to: 'lightning', pct: 3 },
    ]);
    expect(m.skipped.map((s) => s.slot)).toEqual(['Flask 1', 'Charm 1']);
    expect(m.ruleIds).toEqual(['mods.gear', 'shift.taken_as', 'armour.applies_to_other_types']);
    expect(classifyMods(undefined, one)).toMatchObject({ armourAppliesTo: {}, shift: [], found: [] });
    expect(classifyMods(ROLOW, ea).armourAppliesTo).toEqual({ fire: 25, cold: 25, lightning: 25, chaos: 10 });
  });
  it('counts only the weapon set of the main skill, jewels in allocated sockets and the chosen variant', () => {
    const lines = (o: Parameters<typeof xml>[0]) => gearModLines(xml(o)).map((m) => `${m.slot}: ${m.line}`);
    expect(activeWeaponSet(xml({ set1: 'false', set2: 'true' }), false)).toBe(2);
    expect(lines({ set1: 'true', set2: 'false' })).toEqual(['Weapon 2: +20% of Armour also applies to Cold Damage', 'Body Armour: 15% of Physical Damage taken as Chaos Damage', 'Flask 1: Armour also applies to Fire Damage', 'Jewel socket: +5% of Armour also applies to Chaos Damage']);
    expect(lines({ set1: 'false', set2: 'true' })[0]).toBe('Weapon 2 Swap, weapon set 2: 30% of Lightning damage taken as Fire damage');
    expect(lines({ set1: 'true', set2: 'true', useSecond: 'true' })[0]).toContain('Weapon 2 Swap');
    expect(lines({ set1: 'true', set2: 'true' })[0]).toContain('Weapon 2: ');
    expect(lines({ set1: 'true', set2: 'false', variant: '2' })[1]).toBe('Body Armour: +40% of Armour also applies to Elemental Damage');
    expect(lines({ set1: 'true', set2: 'false', alloc: '100' }).some((l) => l.startsWith('Jewel'))).toBe(false);
    expect(gearModLines('<PathOfBuilding2></PathOfBuilding2>')).toEqual([]);
  });
  it('keeps the lines with the imported character, never the code, and cleans a saved copy', () => {
    const c = parsePobXml(xml({ set1: 'false', set2: 'true' }));
    expect(c.defenceMods?.map((m) => m.item)).toEqual(['Swap Shield', 'Coat', 'Flask', 'Jewel']);
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    saveCharacter(c, store);
    expect(loadCharacter(store)?.defenceMods).toEqual(c.defenceMods);
    expect(cleanModLines([{ slot: 'Ring 1', item: 'X', line: 'Adds 1 to 2 Fire Damage' }, { slot: 'Ring 1', item: 'X', line: '+5% of Armour also applies to Chaos Damage', extra: 1 }, 7])).toEqual([L('Ring 1', 'X', '+5% of Armour also applies to Chaos Damage')]);
    expect(cleanModLines(undefined)).toBeUndefined();
  });
});
