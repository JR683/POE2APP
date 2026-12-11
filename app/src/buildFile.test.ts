import { describe, expect, it } from 'vitest';
import { buildFileName, buildFileText, gemNameOf, makeBuildFile, parseBuildFile, planFromCharacter } from './buildFileLib';
import { loadCharacter, saveCharacter } from './pobImport';
import type { Character, Store } from './pobImport';
import { findOffence } from './offence/skills';
import { trimTree } from './treeDataLib';
import type { TreeData, TreeNode } from './treeDataLib';

const gem = (name: string, id: string, level = 1, on = 'true') => `<Gem enabled="${on}" gemId="Metadata/Items/Gems/${id}" level="${level}" nameSpec="${name}" skillId="${id}Player"/>`;
const xml = `<PathOfBuilding2><Build mainSocketGroup="1"/><Skills activeSkillSet="1"><SkillSet id="1">
<Skill enabled="true" source="Item:14:Sadist&apos;s Mercy, Flanged Mace">${gem('Harbinger of Madness', 'SkillGemHarbinger', 18)}</Skill>
<Skill enabled="true">${gem('Forge Hammer', 'SkillGemForgeHammer', 10)}${gem('Stun II', 'SupportGemStunTwo')}${gem('Heft', 'SupportGemHeft', 1, 'false')}${gem('Fiery Death', 'SupportGemFieryDeath')}</Skill>
</SkillSet></Skills></PathOfBuilding2>`;

const node = (id: number, kind: TreeNode[3], name: string, key: string): TreeNode => [id, 0, 0, kind, name, [], '', -1, key];
const tree = { schema: 1, source: 's', patch: '0.5.5', commit: null, classes: [], starts: {}, attr: {}, edges: [], rects: [], attrIcons: {}, frames: {}, frameSheetH: 0,
  nodes: [node(1, 'c', '', 'classWarrior'), node(2, 'A', 'Titan', 'AscendancyWarrior1Start'), node(3, 'n', 'Heavy Hits', 'mace10'), node(4, 'a', 'Attribute', 'attributes51'), node(5, 's', 'Armour', 'armour7'), node(6, 'k', 'Resolute', 'resolute1')] } as unknown as TreeData;
const character = (): Character => ({
  className: 'Warrior', ascendancy: 'Titan', level: 80, offence: findOffence(xml),
  tree: { version: null, classId: 6, ascendancy: 'Warrior1', nodes: [5, 4, 3, 3, 2, 1, 99], str: [], dex: [], int: [4], sockets: [] },
} as unknown as Character);

describe('P09a plan and .build file', () => {
  it('keeps the GGG passive id on each tree node and the gem ids of each skill', () => {
    const t = trimTree({ nodes: { 7: { id: 'mace10', skill: 7, x: 1, y: 2, isNotable: true, name: 'Heavy Hits' } }, edges: [], classes: [] }, {}, { patch: null, commit: null });
    expect(t.nodes[0][8]).toBe('mace10');
    const g = findOffence(xml).groups;
    expect(g[1]).toMatchObject({ gemId: 'Metadata/Items/Gems/SkillGemForgeHammer', supports: ['Stun II', 'Fiery Death'], supportIds: ['Metadata/Items/Gems/SupportGemStunTwo', 'Metadata/Items/Gems/SupportGemFieryDeath'] });
    const data: Record<string, string> = {};
    const store: Store = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
    saveCharacter({ ...(character() as Character), schema: 1, stats: {} } as unknown as Character, store);
    expect(loadCharacter(store)?.offence?.groups[1]).toMatchObject({ gemId: g[1].gemId, supportIds: g[1].supportIds });
  });
  it('makes a plan from the character: picks only, attribute choice as a note, gem skills only', () => {
    const r = planFromCharacter(character(), tree);
    expect(r.problem).toBeNull();
    const p = r.plan!;
    expect(p.passives.map((x) => [x.id, x.node])).toEqual([['mace10', 3], ['attributes51', 4], ['armour7', 5]]);
    expect(p.passives[1]).toMatchObject({ name: 'Intelligence', auto: 'Take Intelligence here.' });
    expect(p.missing).toBe(1);
    expect(r.warnings[0]).toContain('1 allocated passive (node 99) is not on this tree (patch 0.5.5)');
    expect(p.skills.map((s) => [s.id, s.level, s.supports.map((x) => x.id)])).toEqual([['Metadata/Items/Gems/SkillGemForgeHammer', 10, ['Metadata/Items/Gems/SupportGemStunTwo', 'Metadata/Items/Gems/SupportGemFieryDeath']]]);
    expect(p.left).toEqual([{ name: 'Harbinger of Madness', from: "Sadist's Mercy", slot: null, rarity: null, supports: [], base: 'Flanged Mace' }]);
    expect([p.name, p.ascendancy, p.patch, p.description]).toEqual(['Titan build, level 80', 'Warrior1', '0.5.5', 'Titan (Warrior), level 80. Planned in POE2APP from a Path of Building 2 import.']);
  });
  it('says what is missing instead of guessing', () => {
    expect(planFromCharacter(null, tree).problem).toContain('Import your character');
    expect(planFromCharacter({ ...character(), tree: undefined } as Character, tree).problem).toContain('imported before passives');
    expect(planFromCharacter(character(), null).problem).toContain('not loaded');
    const old = { ...tree, nodes: tree.nodes.map((n) => n.slice(0, 8)) } as unknown as TreeData;
    expect(planFromCharacter(character(), old).problem).toContain('no passive ids yet');
    const c = character();
    c.offence!.groups.forEach((g) => { delete g.gemId; });
    expect(planFromCharacter(c, tree).warnings.join(' ')).toContain('imported before skill ids');
  });
  it('writes the file in the shape GGG documents: bare ids, notes as additional_text, empty parts left out', () => {
    const p = planFromCharacter(character(), tree).plan!;
    p.passives[0].note = 'Take this first.';
    p.skills[0].note = 'Main slam.';
    const f = makeBuildFile(p);
    expect(f).toEqual({
      name: 'Titan build, level 80', author: 'POE2APP', description: p.description + " Also uses: Harbinger of Madness (Sadist's Mercy).", ascendancy: 'Warrior1',
      passives: [{ id: 'mace10', additional_text: 'Take this first.' }, { id: 'attributes51', additional_text: 'Take Intelligence here.' }, 'armour7'],
      skills: [{ id: 'Metadata/Items/Gems/SkillGemForgeHammer', additional_text: 'Main slam.', support_skills: ['Metadata/Items/Gems/SupportGemStunTwo', 'Metadata/Items/Gems/SupportGemFieryDeath'] }],
    });
    expect(buildFileText({ ...p, passives: [], skills: [], ascendancy: '' })).not.toMatch(/passives|skills|ascendancy/);
    expect([buildFileName('Rolow the Titan!'), buildFileName('***'), gemNameOf('Metadata/Items/Gems/SkillGemInfernalCry')]).toEqual(['rolow-the-titan.build', 'build.build', 'Infernal Cry']);
  });
  it('reads a .build file back, listing unknown ids and what it cannot keep', () => {
    const p = planFromCharacter(character(), tree).plan!;
    const back = parseBuildFile(buildFileText(p), tree);
    expect(back.problem).toBeNull();
    expect(makeBuildFile(back.plan!)).toEqual(makeBuildFile(p));
    expect(back.plan!.passives[0]).toMatchObject({ node: 3, name: 'Heavy Hits' });
    const odd = parseBuildFile(JSON.stringify({ name: 'X', passives: ['mace10', { id: 'nope1', level_interval: [1, 30] }, 5], skills: [{ id: 'a/SkillGemB', weapon_set: 1 }], inventory_slots: [{ inventory_id: 'Weapon1' }] }), tree);
    expect(odd.unknownPassives).toEqual(['nope1']);
    expect(odd.ignored.sort()).toEqual(['gear hints', 'level stages', 'weapon sets']);
    expect(parseBuildFile('{', tree).problem).toContain('not valid JSON');
    expect(parseBuildFile('{"passives":[]}', tree).problem).toContain('needs a name');
  });
});
