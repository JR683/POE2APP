// TREE10B: a build made for another tree version than the tree data gets a plain warning, and the Build Planner page shows the older-build bar.
import { describe, expect, it } from 'vitest';
import plannerSrc from './BuildPlanner.tsx?raw';
import { planFromCharacter, treeDrift } from './buildFileLib';
import type { Character } from './pobImport';
import type { TreeData, TreeNode } from './treeDataLib';

const node = (id: number, kind: TreeNode[3], name: string, key: string): TreeNode => [id, 0, 0, kind, name, [], '', -1, key];
const tree = (patch: string) => ({ schema: 1, source: 's', patch, commit: null, classes: [], starts: {}, attr: {}, edges: [], rects: [], attrIcons: {}, frames: {}, frameSheetH: 0,
  nodes: [node(3, 'n', 'Heavy Hits', 'mace10'), node(5, 's', 'Armour', 'armour7')] } as unknown as TreeData);
const character = (treeVersion: string | null): Character => ({
  className: 'Warrior', ascendancy: 'Titan', level: 80, treeVersion,
  tree: { version: null, classId: 6, ascendancy: 'Warrior1', nodes: [3, 5], str: [], dex: [], int: [], sockets: [] },
} as unknown as Character);

describe('tree version drift', () => {
  it('warns only when major and minor differ', () => {
    expect(treeDrift('0_5', '1.0.0')).toContain('uses tree 0.5 and the app');
    expect(treeDrift('0_5', '1.0.0')).toContain('tree data is 1.0');
    expect(treeDrift('1_0', '1.0.0')).toBe('');
    expect(treeDrift('1.0', '1.0.1')).toBe('');
    expect(treeDrift(null, '1.0.0')).toBe('');
    expect(treeDrift('0_5', null)).toBe('');
  });
  it('adds the warning to a plan made from an older build', () => {
    const old = planFromCharacter(character('0_5'), tree('1.0.0'));
    expect(old.problem).toBeNull();
    expect(old.warnings).toHaveLength(1);
    expect(old.warnings[0]).toContain('some of the ones listed here may not be the ones you picked');
    expect(planFromCharacter(character('1_0'), tree('1.0.0')).warnings).toEqual([]);
    expect(planFromCharacter(character(null), tree('1.0.0')).warnings).toEqual([]);
  });
  it('shows the older-build bar on the planner page, with and without a plan', () => {
    expect(plannerSrc.split('<BuildBanner character={character} />').length - 1).toBe(2);
    expect(plannerSrc).toContain("import BuildBanner from './BuildBanner';");
  });
});
