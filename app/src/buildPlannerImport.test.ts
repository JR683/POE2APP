import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from './styles.css?raw';
import { PlannerBody } from './BuildPlanner';
import type { PlanTree } from './BuildPlanner';
import { parseBuildFile } from './buildFileLib';
import Dashboard from './Dashboard';
import { filePreview, importMessage } from './planStore';
import type { Character } from './pobImport';
import type { TreeData, TreeNode } from './treeDataLib';
import YourBuildsCard from './YourBuildsCard';

const G = 'Metadata/Items/Gems/';
const node = (id: number, kind: TreeNode[3], name: string, key: string): TreeNode => [id, 0, 0, kind, name, [], '', -1, key];
const TREE = { schema: 1, patch: '0.5.5', commit: 'abc', nodes: [node(3, 'n', 'Heavy Hits', 'mace10'), node(6, 'k', 'Resolute Technique', 'resolute1')] } as unknown as TreeData;
const FILE = JSON.stringify({ name: 'Imported Titan', passives: ['mace10', { id: 'resolute1', additional_text: 'Key piece.' }, 'zzz9', { id: 'x', level_interval: [1, 2] }], skills: [{ id: `${G}SkillGemForgeHammer`, support_skills: [`${G}SupportGemHeft`] }], inventory_slots: [{ inventory_id: 'Weapon1' }] });
const result = parseBuildFile(FILE, TREE);
const plan = result.plan!;
const page = (tree: PlanTree = TREE, c: Character | null = null) => renderToStaticMarkup(createElement(PlannerBody, { character: c, tree, initialPlan: plan }));
const go = () => undefined;

describe('P09c import, show the file and the Dashboard card', () => {
  it('says what an import read, what it kept as it was and what it left out', () => {
    expect(importMessage(result)).toBe('Read Imported Titan: 4 passives and 1 skills. 2 passive ids are not on this tree and are kept as they are (zzz9, x). Not kept: level stages, gear hints.');
    expect(importMessage(parseBuildFile('nope', TREE))).toContain('not valid JSON');
    expect(importMessage(parseBuildFile('{"name":"A"}', null))).toBe('Read A: 0 passives and 0 skills.');
    expect(importMessage(parseBuildFile(JSON.stringify({ name: 'B', passives: ['a', 'b', 'c', 'd', 'e'] }), TREE))).toContain('(a, b, c, ...)');
  });
  it('shows the start of the real file, and says how many lines more', () => {
    const text = filePreview(plan, 6);
    expect(text.split('\n')).toHaveLength(7);
    expect(text).toContain('"name": "Imported Titan"');
    expect(text).toMatch(/\n {2}\.\.\. \d+ more lines$/);
    expect(filePreview(plan, 500)).not.toContain('more lines');
  });
  it('the planner offers Import .build, Show the file, and names a tree that moved on', () => {
    const html = page();
    for (const t of ['Import .build', 'type="file"', 'Show the file', 'Imported Titan', 'Key piece.', 'Heavy Hits', 'Forge Hammer', 'Heft']) expect(html).toContain(t);
    expect(html).not.toContain('The tree is now patch');
    expect(page({ ...TREE, patch: '0.6.0' } as TreeData)).toContain('The tree is now patch 0.6.0');
    const empty = renderToStaticMarkup(createElement(PlannerBody, { character: null, tree: TREE, initialPlan: null }));
    expect(empty).toContain('Import .build');
    expect(empty).toContain('Import your character on the Character page');
  });
  it('the Dashboard card shows the saved plan or how to make one, and the stale line is fixed', () => {
    expect(renderToStaticMarkup(createElement(YourBuildsCard, { plan, onNavigate: go }))).toContain('Imported Titan');
    expect(renderToStaticMarkup(createElement(YourBuildsCard, { plan, onNavigate: go }))).toContain('4 passives, 1 skills, 1 notes, tree patch 0.5.5');
    expect(renderToStaticMarkup(createElement(YourBuildsCard, { plan: null, onNavigate: go }))).toContain('Open Build Planner');
    const html = renderToStaticMarkup(createElement(Dashboard, { onNavigate: go, plan }));
    expect(html).toContain('Open in Build Planner');
    expect(renderToStaticMarkup(createElement(Dashboard, { onNavigate: go, plan: null }))).toContain('Your saved builds appear here.');
    expect(html).toContain('Suggests passives to take or swap.');
    expect(html).not.toContain('passive tree viewer (milestone M2)');
    expect(css).toContain('.plan .plan-file');
  });
});
