// P11a: Node Advisor maths and ranking. Ice Nova with Spell Cascade (sources.fixture.ts) on a small tree: one allocated small passive.
import { describe, expect, it } from 'vitest';
import { NOTE_MAX } from '../buildFileLib';
import { buildModPool } from '../offence/modPool';
import { mainSkillUse } from '../offence/skillMaths';
import type { MainUse } from '../offence/skillMaths';
import { A, INF, MODS, O, SET } from '../offence/sources.fixture';
import type { CharacterTree, TreeData, TreeNode } from '../treeDataLib';
import { adviseNodes, attackScorer, shortestPaths, spellScorer } from './nodeAdvisor';

const N = (id: number, k: string, name: string, stats: string[], asc = ''): TreeNode => [id, 0, 0, k, name, stats, asc, -1] as TreeNode;
const TREE = {
  schema: 1, source: 's', patch: '1.0.0', commit: null, classes: [], starts: { '3': 1 }, attr: {}, rects: [], attrIcons: {}, frames: {}, frameSheetH: 0,
  nodes: [N(1, 'c', 'Sorceress', []), N(2, 's', 'Spell Damage', ['10% increased Spell Damage']), N(3, 's', 'Cold Damage', ['12% increased Cold Damage']),
    N(4, 'n', 'Turn the Clock Forward', ['20% increased Spell Damage', '15% increased Projectile Speed for Spell Skills']), N(5, 'n', 'Cold Snap', ['8% increased Cold Damage']),
    N(6, 'k', 'Spell Focus', ['30% increased Spell Damage', '+20 to maximum Life']), N(7, 'n', 'Herald Damage', ['Herald Skills deal 20% increased Damage']),
    N(8, 'n', 'Asc notable', ['50% increased Spell Damage'], 'Sorceress1'), N(9, 'c', 'Warrior', []), N(10, 'n', 'Past a start', ['50% increased Spell Damage']),
    N(12, 'n', 'Empowering Infusions', [INF]), N(20, 's', 'a', []), N(21, 's', 'b', []), N(22, 'j', 'Jewel', []), N(11, 'n', 'Far notable', ['40% increased Spell Damage'])],
  edges: [[1, 2], [2, 3], [3, 4], [2, 5], [5, 7], [2, 8], [2, 9], [9, 10], [3, 12], [5, 6], [4, 20], [20, 21], [21, 22], [22, 11]],
} as unknown as TreeData;
const CH: CharacterTree = { version: '1_0', classId: 3, ascendancy: 'Sorceress1', nodes: [2], str: [], dex: [], int: [], sockets: [] };
const LINES = buildModPool({ tree: CH }, TREE, MODS).lines;
const USE = mainSkillUse(O, SET, A);
const advise = (ticked: string[] = [], opts = {}) => adviseNodes(TREE, CH, MODS, LINES, spellScorer(USE, SET.rules, A, ticked), opts);

describe('Node Advisor paths (P11a)', () => {
  it('finds the shortest path to each notable and keystone within the points', () => {
    const p = shortestPaths(TREE, CH);
    expect(p.map((t) => [t.id, t.points])).toEqual([[5, 1], [4, 2], [12, 2], [6, 2], [7, 2]]);
    expect(p.find((t) => t.id === 6)?.path).toEqual([5, 6]);
    expect(p.some((t) => t.id === 8 || t.id === 10)).toBe(false);
    expect(shortestPaths(TREE, CH, 6).find((t) => t.id === 11)).toEqual({ id: 11, path: [3, 4, 20, 21, 22, 11], points: 6 });
    expect(shortestPaths(TREE, CH, 5, ['j']).map((t) => t.id)).toEqual([22]);
    expect(shortestPaths(TREE, CH, 1).map((t) => t.id)).toEqual([5]);
  });
});

describe('Node Advisor ranking (P11a)', () => {
  it('scores each path with the Offence evaluators and ranks by gain a point', () => {
    const a = advise();
    expect([a.status, a.reached]).toEqual(['ok', 5]);
    expect(a.base).toBeCloseTo(125.895, 3);
    expect(a.candidates.map((c) => c.id)).toEqual([6, 4, 5, 12, 7]);
    const tc = a.candidates[1];
    expect(tc.dps).toBeCloseTo(162.519, 3);
    expect(tc.gain).toBeCloseTo(29.0909, 3);
    expect(tc.perPoint).toBeCloseTo(14.5455, 3);
    expect(tc.counted).toEqual(['12% increased Cold Damage', '20% increased Spell Damage']);
  });
  it('ranks by total gain, counts ticked conditions and stops at the limit', () => {
    const a = advise([INF], { maxPoints: 6, sort: 'gain' });
    expect(a.candidates.map((c) => c.id)).toEqual([11, 12, 6, 4, 5, 7]);
    expect(a.candidates[1].gain).toBeCloseTo(42.7273, 3);
    expect(advise([], { limit: 2 }).candidates.map((c) => c.id)).toEqual([6, 4]);
  });
  it('lists every line it did not count, with a reason and a .build note', () => {
    const c = advise().candidates;
    const by = (id: number) => c.find((x) => x.id === id)!;
    expect(by(6).uncounted).toEqual([{ line: '+20 to maximum Life', from: 'Spell Focus', why: 'not a damage line' }]);
    expect(by(12).uncounted[0].why).toBe('needs a condition: if you have consumed an Elemental Infusion Recently');
    expect(by(7).uncounted[0].why).toBe('does not reach this skill'); // H1-2
    expect(by(6).reason).toBe('Spell Focus (Keystone): +34.5% damage a second for 2 points (+17.3% a point, 1 travel node); 1 line not counted.');
    expect(by(6).note).toBe('Node Advisor: +34.5% DPS (+17.3%/pt, 2 pts) - Spell Focus; 1 line not counted');
    expect(by(5).note).toBe('Node Advisor: +7.3% DPS (+7.3%/pt, 1 pt) - Cold Snap');
    const long = { ...TREE, nodes: TREE.nodes.map((n) => (n[0] === 5 ? N(5, 'n', 'X'.repeat(400), n[5]) : n)) };
    const note = adviseNodes(long, CH, MODS, LINES, spellScorer(USE, SET.rules, A)).candidates.find((x) => x.id === 5)!.note;
    expect(note.length).toBe(NOTE_MAX);
  });
  it('says why there is nothing to rank', () => {
    const s = spellScorer(USE, SET.rules, A);
    expect(adviseNodes(null, CH, MODS, LINES, s).status).toBe('no-tree');
    expect(adviseNodes(TREE, undefined, MODS, LINES, s).status).toBe('no-tree');
    expect(adviseNodes(TREE, CH, null, LINES, s).status).toBe('no-table');
    expect(adviseNodes(TREE, CH, MODS, LINES, null).status).toBe('no-skill');
    const atk = { ...USE, status: 'attack' } as MainUse;
    expect(spellScorer(atk, SET.rules, A)).toBeNull();
    expect(attackScorer(USE, {} as never, {} as never, SET.rules, A)).toBeNull();
  });
});
