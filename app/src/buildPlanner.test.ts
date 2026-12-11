import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import shell from './AppShell.tsx?raw';
import css from './styles.css?raw';
import { PlannerBody } from './BuildPlanner';
import type { PlanTree } from './BuildPlanner';
import type { Plan } from './buildFileLib';
import { NAV } from './navItems';
import type { Character, Store } from './pobImport';
import { cleanPlan, loadPlan, passiveGroups, planCounts, planFileName, savePlan, withName, withPassiveNote, withSkillNote } from './planStore';
import type { TreeData } from './treeDataLib';

const P = (id: string, node: number, name: string, kind: string, auto = '', note = '') => ({ id, node, name, kind, auto, note });
const G = 'Metadata/Items/Gems/';
const PLAN: Plan = {
  schema: 1, name: 'Rolow the Titan', description: 'Titan (Warrior), level 80. Planned in POE2APP.', ascendancy: 'Warrior1', patch: '0.5.5', missing: 1,
  passives: [P('mace10', 3, 'Heavy Hits', 'n', '', 'Take this first.'), P('resolute1', 6, 'Resolute Technique', 'k'), P('armour7', 5, 'Armour', 's'), P('attributes51', 4, 'Intelligence', 'a', 'Take Intelligence here.'), P('AscendancyWarrior1Notable2', 9, 'Aftershocks', 'n'), P('AscendancyWarrior1Small1', 10, 'Asc small', 's'), P('jewel3', 11, 'Jewel socket', 'j')],
  skills: [{ id: `${G}SkillGemForgeHammer`, name: 'Forge Hammer', level: 10, note: 'Main slam.', supports: [{ id: `${G}SupportGemStunTwo`, name: 'Stun II', note: '' }, { id: `${G}SupportGemHeft`, name: 'Heft', note: 'Swap in later.' }] }],
  left: [{ name: 'Harbinger of Madness', from: 'Sadist', slot: null, rarity: null, supports: [] }],
};
const TREE = { schema: 1, patch: '0.5.5', commit: 'abc', nodes: [] } as unknown as TreeData;
const page = (plan: Plan | null, character: Character | null = null, tree: PlanTree = TREE, initialEdit = '') => renderToStaticMarkup(createElement(PlannerBody, { character, tree, initialPlan: plan, initialEdit }));

describe('P09b plan store and counts', () => {
  it('saves and loads one plan, and drops what is not a plan', () => {
    const data: Record<string, string> = {};
    const s: Store = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
    expect(savePlan(PLAN, s)).toBe(true);
    expect(loadPlan(s)).toEqual(PLAN);
    data['poe2app.plan'] = '{oops';
    expect([loadPlan(s), loadPlan(null), cleanPlan({ schema: 2, name: 'x' }), cleanPlan({ schema: 1, name: ' ' })]).toEqual([null, null, null, null]);
    const odd = cleanPlan({ schema: 1, name: 'X', passives: [{ id: 'a1', note: 'x'.repeat(500) }, { note: 'no id' }, 5], skills: [{ id: 's1', supports: [{ id: '' }, { id: 'u1' }] }], left: [{ name: '' }] })!;
    expect([odd.passives.length, odd.passives[0].note.length, odd.skills[0].supports.map((x) => x.id), odd.left]).toEqual([1, 300, ['u1'], []]);
  });
  it('changes names and notes without touching the old plan, and counts', () => {
    const a = withPassiveNote(withSkillNote(withName(PLAN, 'New name'), PLAN.skills[0].id, ''), 'armour7', 'Cheap point.');
    expect([a.name, a.passives[2].note, a.skills[0].note, PLAN.name, PLAN.passives[2].note]).toEqual(['New name', 'Cheap point.', '', 'Rolow the Titan', '']);
    expect(planCounts(PLAN)).toEqual({ points: 5, ascendancy: 2, notables: 1, small: 1, attributes: 1, skills: 1, supports: 2, notes: 3 });
    expect(passiveGroups(PLAN).map((g) => [g.key, g.items.map((p) => p.name)])).toEqual([['asc', ['Aftershocks']], ['keystones', ['Resolute Technique']], ['notables', ['Heavy Hits']], ['sockets', ['Jewel socket']]]);
    expect(planFileName(PLAN)).toBe('rolow-the-titan.build');
  });
});

describe('P09b Build Planner page', () => {
  it('explains what is missing before a plan can be made', () => {
    const c = { className: 'Warrior', ascendancy: 'Titan', level: 80 } as unknown as Character;
    expect(page(null)).toContain('Import your character on the Character page');
    expect(page(null, c, 'loading')).toContain('Loading the passive tree');
    expect(page(null, c, 'missing')).toContain('The passive tree data is not here yet.');
    expect(page(null, c)).toContain('Make a plan from my character');
    expect(page(null, c)).toContain('imported before passives were kept');
  });
  it('shows the plan: tiles, passives with notes, skills with supports, and the file card', () => {
    const html = page(PLAN);
    for (const t of ['Rolow the Titan', 'Export .build', 'Start again from my character', 'Passive points', 'Your notes', 'Heavy Hits', 'Resolute Technique', 'Aftershocks', 'Jewel socket', 'Take this first.', 'Main slam.', 'Stun II, Heft', 'Harbinger of Madness', 'not in the file', 'rolow-the-titan.build', '7 passives, 1 skills, 3 notes', 'patch 0.5.5', 'BuildPlanner', '1 allocated passive is not on this tree (patch 0.5.5)', '+ note']) expect(html).toContain(t);
  });
  it('opens one note for editing', () => {
    const html = page(PLAN, null, TREE, 'p:mace10');
    expect(html).toContain('aria-label="Note for Heavy Hits"');
    expect(html).toContain('maxLength="300"');
  });
  it('is wired in: nav ready, lazy page, and a one-column file card on phones', () => {
    expect(NAV.find((n) => n.id === 'builds')).toMatchObject({ ready: true });
    expect(shell).toContain("lazy(() => import('./BuildPlanner'))");
    expect(shell).toContain("active === 'builds'");
    expect(css).toContain('.plan .kvr { grid-template-columns: minmax(0, 1fr);');
  });
});
