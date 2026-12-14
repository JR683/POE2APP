// GN1a: the worn-item lines, the new note text in the file, and the plan fields behind it (base, worn).
import { describe, expect, it } from 'vitest';
import { itemSlotNotes, legacySlotNotes, planFromCharacter, slotBlocks, wornOf } from './buildFileLib';
import type { GearItem } from './gear';
import { fitBlocks, noteLines, safeText, wornLines } from './gearBlocks';
import type { Character } from './pobImport';
import type { TreeData, TreeNode } from './treeDataLib';

const item = (slot: string, name: string, base: string, rarity: string, def: Partial<GearItem>, lines: string[]): GearItem => ({
  slot, name, base, rarity, quality: 0, itemLevel: 80, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, ...def,
  lines: lines.map((text) => ({ text, kind: 'explicit' as const })),
});
const helm = item('Helmet', 'Dread Crown', 'Divine Crown', 'RARE', { armour: 391, energyShield: 36 }, ['+96 to maximum Life', '+34% to Fire Resistance', '+29% to Cold Resistance']);
const ring = item('Ring 1', 'Glyph Knuckle', 'Sapphire Ring', 'RARE', {}, ['+113 to maximum Life', '+19% to Cold Resistance', '+12% to all Elemental Resistances']);
const boots = item('Boots', 'Loath Pace', 'Pelt Leggings', 'UNIQUE', { evasion: 1200 }, ['+40 to maximum Life', '-10% to Chaos Resistance']);
const mace = item('Weapon 1 Swap', "Sadist's Mercy", 'Flanged Mace', 'UNIQUE', {}, []);
const SMB = { name: "Sadist's Mercy", base: 'Flanged Mace', unique: true, skills: [{ name: 'Harbinger of Madness', supports: ['Freeze', 'Execute II', 'Heft', 'Brutality III'] }], lines: [] };
const NFB = { name: 'Nightfall', base: 'Runemastered Glacial Fortress', unique: true, lines: [], skills: [
  { name: 'Soaring Midnight', supports: ['Cold Penetration', 'Fist of War II', 'Aftershock II', 'Cooldown Recovery II'] }, { name: 'Raise Shield', supports: [] }] };
const W2 = "<silver>{Sadist's Mercy} <grey>{(Flanged Mace)}\n<gold>{Harbinger of Madness}\n<grey>{Supports: Freeze, Execute II, Heft, Brutality III}\n\n<silver>{Nightfall} <grey>{(Runemastered Glacial Fortress)}\n<gold>{Soaring Midnight}\n<grey>{Supports: Cold Penetration, Fist of War II, Aftershock II, Cooldown Recovery II}\n<gold>{Raise Shield}";

const node = (id: number, kind: TreeNode[3], name: string, key: string): TreeNode => [id, 0, 0, kind, name, [], '', -1, key];
const tree = { schema: 1, patch: '0.5.5', nodes: [node(3, 'n', 'Heavy Hits', 'mace10')] } as unknown as TreeData;
const group = (name: string, source: string, slot: string, supports: string[]) => ({ name, enabled: true, source, slot, sourceRarity: 'UNIQUE', supports, supportIds: [], level: 20, gemId: '' });
const character = (gear?: GearItem[]): Character => ({
  className: 'Warrior', ascendancy: 'Titan', level: 80, gear,
  offence: { groups: [group('Harbinger of Madness', "Item:14:Sadist's Mercy, Flanged Mace", 'Weapon 1 Swap', ['Freeze', 'Execute II', 'Heft', 'Brutality III']),
    group('Soaring Midnight', 'Item:2:Nightfall, Runemastered Glacial Fortress', 'Weapon 2 Swap', ['Cold Penetration', 'Fist of War II', 'Aftershock II', 'Cooldown Recovery II']),
    group('Raise Shield', 'Item:2:Nightfall, Runemastered Glacial Fortress', 'Weapon 2 Swap', [])] },
  tree: { version: null, classId: 6, ascendancy: 'Warrior1', nodes: [3], str: [], dex: [], int: [], sockets: [] },
} as unknown as Character);

describe('GN1 worn-item lines', () => {
  it('gives defences first, then life and resistances', () => {
    expect(wornLines(helm)).toEqual(['Armour 391, energy shield 36', 'Life +96, fire 34%, cold 29%']);
    expect(wornLines(boots)).toEqual(['Evasion 1,200', 'Life +40, chaos -10%']);
  });
  it('gives jewellery its life first and its resistances second, and nothing for an empty item', () => {
    expect(wornLines(ring)).toEqual(['Life +113', 'Fire 12%, cold 31%, lightning 12%']);
    expect(wornLines(mace)).toEqual([]);
  });
});

describe('GN1 note text', () => {
  it('writes the item in silver with its base in grey, each skill in gold and its supports in grey, a blank line between items', () => {
    expect(noteLines([SMB, NFB]).join('\n')).toBe(W2);
    expect(noteLines([{ ...SMB, base: "Sadist's Mercy" }])[0]).toBe("<silver>{Sadist's Mercy}");
    expect(noteLines([{ name: 'Dread Crown', base: 'Divine Crown', unique: false, skills: [], lines: ['Armour 391'] }])).toEqual(['<silver>{Dread Crown} <grey>{(Divine Crown)}', '<grey>{Armour 391}']);
  });
  it('never lets a name open or close a tag', () => {
    expect(safeText('Bad} <red>{x\u0007')).toBe('Bad red x');
  });
  it('drops whole items, then whole skills, to fit', () => {
    expect(fitBlocks([SMB, NFB], 150)).toEqual([SMB]);
    const long = { ...NFB, skills: Array.from({ length: 30 }, (_, i) => ({ name: `Skill ${i}`, supports: ['Support one', 'Support two'] })) };
    const fit = fitBlocks([long], 1000);
    expect(noteLines(fit).join('\n').length).toBeLessThanOrEqual(1000);
    expect(fit[0].skills.length).toBeGreaterThan(5);
  });
});

describe('GN1 plan and file', () => {
  it('keeps the base of each item that grants a skill, and a snapshot of the eight other worn items', () => {
    const p = planFromCharacter(character([mace, helm, ring, boots]), tree).plan!;
    expect(p.left.map((l) => l.base)).toEqual(['Flanged Mace', 'Runemastered Glacial Fortress', 'Runemastered Glacial Fortress']);
    expect(p.worn?.map((w) => w.id)).toEqual(['Weapon2', 'Helm1', 'Ring1', 'Boots1']); // H9: the weapons are worn items too
    expect(p.worn?.[1]).toEqual({ id: 'Helm1', name: 'Dread Crown', base: 'Divine Crown', rarity: 'RARE', lines: ['Armour 391, energy shield 36', 'Life +96, fire 34%, cold 29%'] });
    expect(planFromCharacter(character(), tree).plan).not.toHaveProperty('worn');
    expect(wornOf([helm, { ...helm, name: 'Second' }, mace])).toHaveLength(2); // H9: one helmet and the weapon
  });
  it('writes the new text per slot, a worn unique with its unique name, and stays longer than the old one-line text', () => {
    const p = planFromCharacter(character([mace, helm, ring, boots]), tree).plan!;
    const s = itemSlotNotes(p);
    expect(s.map((x) => x.inventory_id)).toEqual(['Weapon2', 'Helm1', 'Ring1', 'Boots1']);
    expect(s[0]).toEqual({ inventory_id: 'Weapon2', additional_text: W2 });
    expect(s[1].additional_text).toBe('<silver>{Dread Crown} <grey>{(Divine Crown)}\n<grey>{Armour 391, energy shield 36}\n<grey>{Life +96, fire 34%, cold 29%}');
    expect(s[3]).toMatchObject({ inventory_id: 'Boots1', unique_name: 'Loath Pace' });
    expect(W2.length).toBeGreaterThan(legacySlotNotes(p)[0].additional_text.length);
    expect(slotBlocks(p)[0][1].map((b) => b.name)).toEqual(["Sadist's Mercy", 'Nightfall']);
  });
});
