// GN1b: the Gear notes card as item blocks: a title, each skill indented under it, its supports as chips on the row below.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import GearNotes from './GearNotes';
import { planFromCharacter } from './buildFileLib';
import type { Plan } from './buildFileLib';
import type { GearItem } from './gear';
import { gearRows } from './gearRows';
import { cleanPlan } from './planStore';
import type { Character } from './pobImport';
import type { TreeData, TreeNode } from './treeDataLib';

const item = (slot: string, name: string, base: string, rarity: string, def: Partial<GearItem>, lines: string[]): GearItem => ({
  slot, name, base, rarity, quality: 0, itemLevel: 80, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, ...def,
  lines: lines.map((text) => ({ text, kind: 'explicit' as const })),
});
const helm = item('Helmet', 'Dread Crown', 'Divine Crown', 'RARE', { armour: 391, energyShield: 36 }, ['+96 to maximum Life', '+34% to Fire Resistance', '+29% to Cold Resistance']);
const mace = item('Weapon 1 Swap', "Sadist's Mercy", 'Flanged Mace', 'UNIQUE', {}, []);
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

describe('GN1b card and saved plan', () => {
  const p = (): Plan => planFromCharacter(character([mace, helm]), tree).plan!;
  it('marks worn rows and keeps the add button', () => {
    const rows = gearRows(p());
    expect(rows[2]).toMatchObject({ id: 'Helm1', worn: true, sub: 'from your worn item, no item skill' });
    expect(rows[1]).toMatchObject({ id: 'Weapon2', worn: false });
  });
  it('shows a title, each skill, its supports as chips, the worn lines, and no tags', () => {
    const card = renderToStaticMarkup(createElement(GearNotes, { plan: p(), onChange: () => undefined })).replace(/&#x27;/g, "'");
    expect(card).toContain("<b>Sadist's Mercy</b><span class=\"gn-base\">Flanged Mace</span>");
    expect(card).toContain('<span class="gn-sname">Harbinger of Madness</span>');
    expect(card).toContain('<span class="chip">Execute II</span>');
    expect(card).toContain('<span class="gn-none">no supports</span>');
    expect(card).toContain('<p class="gn-line">Armour 391, energy shield 36</p>');
    expect(card).toContain('+ add to this note');
    expect(card).not.toContain('&lt;silver');
    expect(card).not.toContain('once you press Start again');
    const old = renderToStaticMarkup(createElement(GearNotes, { plan: { ...p(), worn: undefined }, onChange: () => undefined }));
    expect(old).toContain('once you press Start again');
  });
  it('saves base and worn with the plan, cleaned', () => {
    const p = planFromCharacter(character([mace, helm]), tree).plan!;
    const c = cleanPlan(JSON.parse(JSON.stringify({ ...p, worn: [...(p.worn ?? []), { id: 'Flask1', name: 'x', base: '', rarity: '', lines: [] }, { id: 'Helm1', name: 'Again', lines: [] }, { id: 'Ring2', name: 'R', lines: ['a\u0001b', 5, 'c', 'd'] }] })));
    expect(c?.left[0].base).toBe('Flanged Mace');
    expect(c?.worn?.map((w) => w.id)).toEqual(['Weapon2', 'Helm1', 'Ring2']); // H9
    expect(c?.worn?.[2].lines).toEqual(['a b', 'c']);
    expect(cleanPlan({ ...p, worn: undefined })).not.toHaveProperty('worn');
  });
});
