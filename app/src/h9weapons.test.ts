// H9: the weapons of the import on the "Gear notes in the file" card. A weapon set holds two items (main hand and off hand); a worn weapon
// needs no item skill to show. A plan made before H9 has none of them, and one press on the card adds them without touching your notes.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import GearNotes from './GearNotes';
import { itemSlotNotes, planFromCharacter, slotBlocks, weaponsMissing, withWorn, wornOf } from './buildFileLib';
import { findGear } from './gear';
import { wornLines } from './gearBlocks';
import { gearRows } from './gearRows';
import { cleanPlan } from './planStore';
import type { Character } from './pobImport';
import type { TreeData, TreeNode } from './treeDataLib';

const NL = String.fromCharCode(10);
const MACE = `Rarity: RARE
Gloom Hammer
Flanged Mace
Item Level: 80
Implicits: 1
{rune}+8% to Fire Resistance
Adds 10 to 20 Physical Damage
+25% to Critical Damage Bonus
Gain 5 Life per Enemy Killed`;
const SHIELD = `Rarity: RARE
Rampart Wall
Heavy Buckler
Armour: 210
Item Level: 80
Implicits: 0
+80 to maximum Life`;
const SPARE = `Rarity: RARE
Spare Hammer
Flanged Mace
Item Level: 80
Implicits: 0
20% increased Physical Damage`;
const HELM = `Rarity: RARE
Dread Crown
Divine Crown
Armour: 391
Item Level: 80
Implicits: 0
+96 to maximum Life`;
// The shape of a Path of Building 2 export: the active item set names the weapon slots "Weapon 1", "Weapon 2" and the same two with "Swap".
const XML = `<PathOfBuilding2><Items activeItemSet="1">
<Item id="1">${MACE}</Item>
<Item id="2">${SHIELD}</Item>
<Item id="3">${SPARE}</Item>
<Item id="4">${HELM}</Item>
<ItemSet id="1"><Slot itemId="1" name="Weapon 1"/><Slot itemId="2" name="Weapon 2"/><Slot itemId="3" name="Weapon 1 Swap"/><Slot itemId="4" name="Helmet"/></ItemSet>
</Items></PathOfBuilding2>`;
const GEAR = findGear(XML);

const node = (id: number, kind: TreeNode[3], name: string, key: string): TreeNode => [id, 0, 0, kind, name, [], '', -1, key];
const tree = { schema: 1, patch: '0.5.5', nodes: [node(3, 'n', 'Heavy Hits', 'mace10')] } as unknown as TreeData;
const group = (name: string, source: string, slot: string, supports: string[]) => ({ name, enabled: true, source, slot, sourceRarity: 'UNIQUE', supports, supportIds: [], level: 20, gemId: '' });
const character = (gear: typeof GEAR, groups: ReturnType<typeof group>[] = []): Character => ({
  className: 'Warrior', ascendancy: 'Titan', level: 80, gear, offence: { groups },
  tree: { version: null, classId: 6, ascendancy: 'Warrior1', nodes: [3], str: [], dex: [], int: [], sockets: [] },
} as unknown as Character);
const PLAN = planFromCharacter(character(GEAR), tree).plan!;
const rowOf = (id: string) => gearRows(PLAN).find((r) => r.id === id)!;

describe('H9: the weapons of the import', () => {
  it('reads the weapons of both sets from the import', () => {
    expect(GEAR.map((g) => g.slot)).toEqual(['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Helmet']);
    expect(wornOf(GEAR).map((w) => [w.id, w.name])).toEqual([['Weapon1', 'Gloom Hammer'], ['Weapon1', 'Rampart Wall'], ['Weapon2', 'Spare Hammer'], ['Helm1', 'Dread Crown']]);
  });
  it('keeps two worn items for a weapon set and one for every other slot', () => {
    const third = { ...GEAR[1], name: 'Third', slot: 'Weapon 2' };
    expect(wornOf([...GEAR, third, { ...GEAR[3], name: 'Second helm' }]).map((w) => w.name)).toEqual(['Gloom Hammer', 'Rampart Wall', 'Spare Hammer', 'Dread Crown']);
  });
  it('a weapon says what it is in its first two lines (never the rune line), a shield by its defences', () => {
    expect(wornLines(GEAR[0])).toEqual(['Adds 10 to 20 Physical Damage', '+25% to Critical Damage Bonus']);
    expect(wornLines(GEAR[1])).toEqual(['Armour 210', 'Life +80']);
  });
});

describe('H9: the Gear notes card', () => {
  it('shows the worn weapons of set 1 and set 2 with no item skill needed', () => {
    expect(rowOf('Weapon1').blocks.map((b) => b.name)).toEqual(['Gloom Hammer', 'Rampart Wall']);
    expect(rowOf('Weapon2').blocks.map((b) => b.name)).toEqual(['Spare Hammer']);
    expect([rowOf('Weapon1').worn, rowOf('Weapon1').sub]).toEqual([true, 'from your worn item, no item skill']);
    const html = renderToStaticMarkup(createElement(GearNotes, { plan: PLAN, onChange: () => undefined, gear: GEAR }));
    for (const name of ['Gloom Hammer', 'Rampart Wall', 'Spare Hammer', 'Dread Crown']) expect(html).toContain(name);
    expect(html).not.toContain('Add my weapons to the notes');
  });
  it('writes both weapons into the note of the set, with no unique name when two items feed it', () => {
    const s = itemSlotNotes(PLAN);
    expect(s.map((x) => x.inventory_id)).toEqual(['Weapon1', 'Weapon2', 'Helm1']);
    expect(s[0]).toEqual({
      inventory_id: 'Weapon1',
      additional_text: ['<silver>{Gloom Hammer} <grey>{(Flanged Mace)}', '<grey>{Adds 10 to 20 Physical Damage}', '<grey>{+25% to Critical Damage Bonus}', '', '<silver>{Rampart Wall} <grey>{(Heavy Buckler)}', '<grey>{Armour 210}', '<grey>{Life +80}'].join(NL),
    });
  });
  it('a weapon that grants a skill keeps its block, and the other hand joins it as a worn item', () => {
    const p = planFromCharacter(character(GEAR, [group('Harbinger of Madness', 'Item:1:Gloom Hammer, Flanged Mace', 'Weapon 1', ['Freeze'])]), tree).plan!;
    const w1 = slotBlocks(p).find(([id]) => id === 'Weapon1')![1];
    expect(w1.map((b) => [b.name, b.skills.length])).toEqual([['Gloom Hammer', 1], ['Rampart Wall', 0]]);
  });
  it('is saved with the plan: two weapons per set kept, a third dropped', () => {
    expect(cleanPlan(JSON.parse(JSON.stringify(PLAN)))?.worn?.map((w) => w.name)).toEqual(['Gloom Hammer', 'Rampart Wall', 'Spare Hammer', 'Dread Crown']);
    const more = { ...PLAN, worn: [...(PLAN.worn ?? []), { id: 'Weapon1', name: 'Third', base: '', rarity: '', lines: [] }] };
    expect(cleanPlan(JSON.parse(JSON.stringify(more)))?.worn).toHaveLength(4);
  });
});

describe('H9: a plan made before the weapons were kept', () => {
  const old = { ...PLAN, worn: PLAN.worn!.filter((w) => !w.id.startsWith('Weapon')), gear: { Helm1: 'Need fire res.' } };
  it('offers the weapons of the import, and one press adds them and changes nothing else', () => {
    expect(weaponsMissing(old, GEAR)).toBe(true);
    expect(weaponsMissing({ ...old, worn: undefined }, GEAR)).toBe(true);
    expect(renderToStaticMarkup(createElement(GearNotes, { plan: old, onChange: () => undefined, gear: GEAR }))).toContain('Add my weapons to the notes');
    const fixed = withWorn(old, GEAR);
    expect(weaponsMissing(fixed, GEAR)).toBe(false);
    expect({ ...fixed, worn: old.worn }).toEqual(old);
    expect(gearRows(fixed).find((r) => r.id === 'Weapon1')!.blocks).toHaveLength(2);
    expect(gearRows(fixed).find((r) => r.id === 'Helm1')!.mine).toBe('Need fire res.');
  });
  it('offers nothing when the import has no weapons', () => {
    expect(weaponsMissing(old, GEAR.filter((g) => g.slot === 'Helmet'))).toBe(false);
    expect(weaponsMissing(old, undefined)).toBe(false);
  });
});
