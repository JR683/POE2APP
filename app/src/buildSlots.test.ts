import { describe, expect, it } from 'vitest';
import { buildFileText, makeBuildFile, parseBuildFile, planFromCharacter, plainNote, slotIdOf, slotNotes, withAlsoUses } from './buildFileLib';
import type { Plan, PlanLeft } from './buildFileLib';
import type { Character } from './pobImport';
import { findOffence } from './offence/skills';
import type { TreeData, TreeNode } from './treeDataLib';

const gem = (name: string, id: string, level = 1) => `<Gem enabled="true" gemId="Metadata/Items/Gems/${id}" level="${level}" nameSpec="${name}" skillId="${id}Player"/>`;
const skill = (extra: string, ...gems: string[]) => `<Skill enabled="true" ${extra}>${gems.join('')}</Skill>`;
const item = (id: number, rarity: string, name: string, base: string) => `<Item id="${id}">Rarity: ${rarity}\n${name}\n${base}\nQuality: 0</Item>`;
const xml = `<PathOfBuilding2><Build mainSocketGroup="1"/><Skills activeSkillSet="1"><SkillSet id="1">
${skill('slot="Weapon 1 Swap" source="Item:14:Sadist&apos;s Mercy, Flanged Mace"', gem('Harbinger of Madness', 'SkillGemHarbinger', 18), gem('Freeze', 'SupportGemFreeze'), gem('Execute II', 'SupportGemExecuteTwo'), gem('Heft', 'SupportGemHeft'), gem('Brutality III', 'SupportGemBrutalityThree'))}
${skill('slot="Weapon 2 Swap" source="Item:2:Nightfall, Tower Shield"', gem('Soaring Midnight', 'SkillGemSoaring', 3))}
${skill('slot="Weapon 2 Swap" source="Item:2:Nightfall, Tower Shield"', gem('Raise Shield', 'SkillGemRaiseShield', 3))}
${skill('slot="Helmet" source="Item:3:Crown of Embers, Iron Circlet"', gem('Fire Wall', 'SkillGemFireWall', 5))}
${skill('slot="Ring 1" source="Item:5:Glass Band, Sapphire Ring"', gem('Ice Nova', 'SkillGemIceNova', 4), gem('Chill', 'SupportGemChill'))}
${skill('slot="Ring 3" source="Item:6:Odd Ring, Gold Ring"', gem('Spark', 'SkillGemSpark', 2))}
${skill('source="Default Attack"', gem('Mace Strike', 'SkillGemMaceStrike', 1))}
${skill('', gem('Forge Hammer', 'SkillGemForgeHammer', 10), gem('Stun II', 'SupportGemStunTwo'))}
</SkillSet></Skills><Items activeItemSet="1">${item(14, 'UNIQUE', "Sadist's Mercy", 'Flanged Mace')}${item(2, 'UNIQUE', 'Nightfall', 'Tower Shield')}${item(3, 'UNIQUE', 'Crown of Embers', 'Iron Circlet')}${item(5, 'RARE', 'Glass Band', 'Sapphire Ring')}${item(6, 'RARE', 'Odd Ring', 'Gold Ring')}<ItemSet id="1"/></Items></PathOfBuilding2>`;

const node = (id: number, kind: TreeNode[3], name: string, key: string): TreeNode => [id, 0, 0, kind, name, [], '', -1, key];
const tree = { schema: 1, source: 's', patch: '0.5.5', commit: null, classes: [], starts: {}, attr: {}, edges: [], rects: [], attrIcons: {}, frames: {}, frameSheetH: 0,
  nodes: [node(1, 'c', '', 'classWarrior'), node(2, 'A', 'Titan', 'AscendancyWarrior1Start'), node(3, 'n', 'Heavy Hits', 'mace10')] } as unknown as TreeData;
const character = (): Character => ({
  className: 'Warrior', ascendancy: 'Titan', level: 80, offence: findOffence(xml),
  tree: { version: null, classId: 6, ascendancy: 'Warrior1', nodes: [3, 2, 1], str: [], dex: [], int: [], sockets: [] },
} as unknown as Character);
const plan = (): Plan => planFromCharacter(character(), tree).plan!;
const SM = "<silver>{Sadist's Mercy} <grey>{(Flanged Mace)}\n<gold>{Harbinger of Madness}\n<grey>{Supports: Freeze, Execute II, Heft, Brutality III}";

describe('P10a rarity, "Also uses:" and notes on the slots that grant skills', () => {
  it('reads the rarity of the item that grants a skill, and leaves it empty for gems and the default attack', () => {
    const g = findOffence(xml).groups;
    expect(g.map((x) => [x.name, x.sourceRarity])).toEqual([['Harbinger of Madness', 'UNIQUE'], ['Soaring Midnight', 'UNIQUE'], ['Raise Shield', 'UNIQUE'], ['Fire Wall', 'UNIQUE'], ['Ice Nova', 'RARE'], ['Spark', 'RARE'], ['Mace Strike', null], ['Forge Hammer', null]]);
  });
  it('keeps slot, rarity and supports on each skill the game gives you', () => {
    expect(plan().left[0]).toEqual({ name: 'Harbinger of Madness', from: "Sadist's Mercy", slot: 'Weapon 1 Swap', rarity: 'UNIQUE', supports: ['Freeze', 'Execute II', 'Heft', 'Brutality III'], base: 'Flanged Mace' });
    expect(plan().left[6]).toMatchObject({ name: 'Mace Strike', from: 'the game', slot: null, rarity: null });
  });
  it('maps PoB slots to inventory ids: both weapon hands to Weapon1, both swap hands to Weapon2', () => {
    const ids = ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Belt', 'Ring 1', 'Ring 2', 'Flask 2', 'Charm 1', 'Ring 3', 'toString', '', null];
    expect(ids.map((s) => slotIdOf(s))).toEqual(['Weapon1', 'Weapon1', 'Weapon2', 'Weapon2', 'Helm1', 'BodyArmour1', 'Gloves1', 'Boots1', 'Amulet1', 'Belt1', 'Ring1', 'Ring2', 'Flask1', 'Charm1', null, null, null, null]);
  });
  it('writes one entry per inventory id, one line per granted skill, supports after the skill, nothing for default attacks', () => {
    const s = slotNotes(plan());
    expect(s.map((x) => x.inventory_id)).toEqual(['Weapon2', 'Helm1', 'Ring1']);
    expect(s[0].additional_text).toBe(`${SM}\n\n<silver>{Nightfall} <grey>{(Tower Shield)}\n<gold>{Soaring Midnight}\n<gold>{Raise Shield}`);
    expect(s[2].additional_text).toBe('<silver>{Glass Band} <grey>{(Sapphire Ring)}\n<gold>{Ice Nova}\n<grey>{Supports: Chill}');
    expect(JSON.stringify(s)).not.toContain('Mace Strike');
    expect(JSON.stringify(s)).not.toContain('Odd Ring');
  });
  it('sets unique_name only when exactly one unique item feeds the entry', () => {
    const s = slotNotes(plan());
    expect(s[0]).not.toHaveProperty('unique_name');
    expect(s[1]).toEqual({ inventory_id: 'Helm1', unique_name: 'Crown of Embers', additional_text: '<silver>{Crown of Embers} <grey>{(Iron Circlet)}\n<gold>{Fire Wall}' });
    expect(s[2]).not.toHaveProperty('unique_name');
    const one: PlanLeft[] = [{ name: 'A', from: 'Nightfall', slot: 'Weapon 1', rarity: 'UNIQUE', supports: [] }, { name: 'B', from: 'Nightfall', slot: 'Weapon 2', rarity: 'unique', supports: [] }];
    const m = slotNotes({ ...plan(), left: one });
    expect(m).toEqual([{ inventory_id: 'Weapon1', unique_name: 'Nightfall', additional_text: '<silver>{Nightfall}\n<gold>{A}\n<gold>{B}' }]);
    expect(slotNotes({ ...plan(), left: [...one, { name: 'C', from: 'Other', slot: 'Weapon 2', rarity: 'UNIQUE', supports: [] }] })[0]).not.toHaveProperty('unique_name');
  });
  it('keeps each note short: whole lines are dropped, never cut in half', () => {
    const many: PlanLeft[] = Array.from({ length: 30 }, (_, i) => ({ name: `Skill number ${i}`, from: 'Long Item Name', slot: 'Ring 1', rarity: 'RARE', supports: ['Support one', 'Support two'] }));
    const t = slotNotes({ ...plan(), left: many })[0].additional_text;
    expect(t.length).toBeLessThanOrEqual(1000);
    expect(t.endsWith('<grey>{Supports: Support one, Support two}')).toBe(true);
  });
  it('adds a short "Also uses:" line to the description: item skills with their item, default attacks as weapon', () => {
    const p = plan();
    expect(withAlsoUses(p)).toBe(`${p.description} Also uses: Harbinger of Madness (Sadist's Mercy), Soaring Midnight (Nightfall), Raise Shield (Nightfall), Fire Wall (Crown of Embers), Ice Nova (Glass Band), Spark (Odd Ring), Mace Strike (weapon).`);
    expect(withAlsoUses({ ...p, left: [] })).toBe(p.description);
    expect(withAlsoUses({ ...p, description: 'Mine. Also uses: my own words.' })).toBe('Mine. Also uses: my own words.');
  });
  it('keeps the whole description within 400 characters and says how many it left out', () => {
    const many: PlanLeft[] = Array.from({ length: 40 }, (_, i) => ({ name: `Skill ${i}`, from: 'Some Long Item Name', slot: null, rarity: null, supports: [] }));
    const d = withAlsoUses({ ...plan(), left: many });
    expect(d.length).toBeLessThanOrEqual(400);
    expect(d).toMatch(/^Titan \(Warrior\), level 80\..* Also uses: Skill 0 \(Some Long Item Name\), Skill 1 /);
    expect(d).toMatch(/, and \d+ more\.$/);
  });
  it('puts both in the file, leaves them out when there is nothing to say, and does not repeat the line after a round trip', () => {
    const p = plan();
    const f = makeBuildFile(p);
    expect(f.description).toBe(withAlsoUses(p));
    expect(f.inventory_slots).toEqual(slotNotes(p));
    expect(JSON.parse(buildFileText(p)).inventory_slots[0].additional_text).toContain('\n');
    const bare = makeBuildFile({ ...p, left: [] });
    expect(bare).not.toHaveProperty('inventory_slots');
    expect(bare.description).toBe(p.description);
    const back = parseBuildFile(buildFileText(p), tree).plan!;
    expect(back.description.match(/Also uses:/g)).toHaveLength(1);
    expect(makeBuildFile(back).description).toBe(f.description);
  });
  it('shows a note as plain text: GGG markup tags removed, the words kept', () => {
    expect(plainNote(SM)).toBe("Sadist's Mercy (Flanged Mace)\nHarbinger of Madness\nSupports: Freeze, Execute II, Heft, Brutality III");
    expect(plainNote('<m>{<red>{Strength} is low}\n<green>{ok}')).toBe('Strength is low\nok');
    expect(plainNote('a < b } c')).toBe('a < b } c');
  });
});
