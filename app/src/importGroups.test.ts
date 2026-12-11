// IMPORTFIX1: the import keeps every active gem of a socket group (Blasphemy plus its curse), not only the first.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { planFromCharacter } from './buildFileLib';
import { planSkillsView } from './offence/planSkillsView';
import type { PlanGame } from './offence/planSkillsView';
import { cleanOffence, findOffence } from './offence/skills';
import { buildOffenceView } from './offence/view';
import { SkillRow } from './PlanSkills';
import { loadCharacter, parsePobXml, saveCharacter } from './pobImport';
import type { Character, Store } from './pobImport';
import type { SkillData } from './skillDataLib';
import type { TreeData, TreeNode } from './treeDataLib';

const G = 'Metadata/Items/Gems/';
const gem = (name: string, id: string, skill: string, level = 1, on = 'true') => `<Gem enabled="${on}" gemId="${G}${id}" level="${level}" nameSpec="${name}" skillId="${skill}"/>`;
const BLAS = gem('Blasphemy', 'SkillGemBlasphemy', 'BlasphemyPlayer', 14);
const WEAK = gem('Elemental Weakness', 'SkillGemElementalWeakness', 'ElementalWeaknessPlayer', 12);
const AREA = gem('Magnified Area II', 'SkillGemMagnifiedAreaSupportTwo', 'SupportMagnifiedAreaPlayerTwo');
const NOVA = gem('Ice Nova', 'SkillGemIceNova', 'IceNovaPlayer', 10);
const xml = (groups: string) => `<PathOfBuilding2><Build className="Witch" level="80" mainSocketGroup="1"/><Skills activeSkillSet="1"><SkillSet id="1">${groups}</SkillSet></Skills></PathOfBuilding2>`;
const XML = xml(`<Skill enabled="true">${NOVA}</Skill><Skill enabled="true">${BLAS}${WEAK}${AREA}</Skill>`);
const node = (id: number, key: string): TreeNode => [id, 0, 0, 'n', 'Heavy Hits', [], '', -1, key];
const tree = { schema: 1, patch: '0.5.5', commit: null, nodes: [node(3, 'mace10')] } as unknown as TreeData;
const game: PlanGame = { bases: [], index: null, gems: null, pack: null, skills: { schema: 1, source: 's', commit: null, skills: [] } as unknown as SkillData };
const WHY = 'Damage not worked out for this kind of skill yet.';

describe('IMPORTFIX1 every active gem of a socket group is kept', () => {
  it('keeps Blasphemy and Elemental Weakness from one group, with the group supports, and the main skill number does not move', () => {
    const o = findOffence(XML);
    expect(o.main).toBe(1);
    expect(o.groups.map((g) => g.name)).toEqual(['Ice Nova', 'Blasphemy']);
    expect(o.groups[1]).toMatchObject({ name: 'Blasphemy', level: 14, supports: ['Magnified Area II'] });
    expect(o.groups[1].extras).toEqual([{ name: 'Elemental Weakness', level: 12, gemId: `${G}SkillGemElementalWeakness` }]);
    expect(o.groups[0]).not.toHaveProperty('extras');
  });
  it('leaves out a switched off gem, and keeps at most 8 extra gems in a group', () => {
    expect(findOffence(xml(`<Skill>${BLAS}${gem('Elemental Weakness', 'SkillGemElementalWeakness', 'ElementalWeaknessPlayer', 12, 'false')}</Skill>`)).groups[0]).not.toHaveProperty('extras');
    const many = Array.from({ length: 12 }, (_, i) => gem(`Curse ${i}`, `SkillGemCurse${i}`, `Curse${i}Player`)).join('');
    expect(findOffence(xml(`<Skill>${BLAS}${many}</Skill>`)).groups[0].extras).toHaveLength(8);
  });
  it('old saved builds load as they were; a saved extra gem is cleaned and survives saving and loading', () => {
    const old = { main: 1, groups: [{ name: 'Blasphemy', level: 14, supports: [], gemId: `${G}SkillGemBlasphemy` }] };
    expect(cleanOffence(old)?.groups[0]).not.toHaveProperty('extras');
    const bad = { main: 1, groups: [{ name: 'B', extras: [{ name: 'A', level: 'x', gemId: 5 }, null, { name: '' }, 'z'] }] };
    expect(cleanOffence(bad)?.groups[0].extras).toEqual([{ name: 'A', level: 0, gemId: null }]);
    const c = parsePobXml(XML, new Date('2026-12-11T12:00:00Z'));
    const mem: Record<string, string> = {};
    const store: Store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => void (mem[k] = v), removeItem: (k) => void delete mem[k] };
    saveCharacter(c, store);
    expect(loadCharacter(store)?.offence?.groups[1].extras?.[0].name).toBe('Elemental Weakness');
  });
  it('the Build Planner plan lists the curse as its own skill, with the same supports', () => {
    const character = { className: 'Witch', ascendancy: '', level: 80, offence: findOffence(XML), tree: { version: null, classId: 1, ascendancy: '', nodes: [3], str: [], dex: [], int: [], sockets: [] } } as unknown as Character;
    const r = planFromCharacter(character, tree);
    expect(r.problem).toBeNull();
    const skills = r.plan!.skills;
    expect(skills.map((s) => s.name)).toEqual(['Ice Nova', 'Blasphemy', 'Elemental Weakness']);
    expect(skills[2]).toMatchObject({ id: `${G}SkillGemElementalWeakness`, level: 12 });
    expect(skills[2].supports.map((x) => x.name)).toEqual(['Magnified Area II']);
  });
  it('the Offence tab lists both skills, only the first one is the main skill', () => {
    const rows = buildOffenceView({ offence: findOffence(XML) }, [], null, null).skills;
    expect(rows.map((r) => [r.name, r.level, r.main])).toEqual([['Ice Nova', 10, true], ['Blasphemy', 14, false], ['Elemental Weakness', 12, false]]);
    expect(rows[2].supports).toEqual(['Magnified Area II']);
  });
  it('the curse row says its damage is not worked out, and both rows say they share a group', () => {
    const o = findOffence(XML);
    const skills = planFromCharacter({ className: 'Witch', ascendancy: '', level: 80, offence: o, tree: { nodes: [3], str: [], dex: [], int: [] } } as unknown as Character, tree).plan!.skills;
    const views = planSkillsView(skills, o, game);
    const [nova, blas, weak] = skills.map((s) => views.get(s.id)!);
    expect(weak.stats).toBeNull();
    expect(weak.why).toBe(WHY);
    expect(blas.group).toBe('Same socket group as Elemental Weakness.');
    expect(weak.group).toBe("Same socket group as Blasphemy. It shares the group's supports.");
    expect(nova).not.toHaveProperty('group');
    const html = renderToStaticMarkup(createElement(SkillRow, { s: skills[1], v: blas, index: null, note: null }));
    expect(html).toContain('Same socket group as Elemental Weakness.');
  });
});
