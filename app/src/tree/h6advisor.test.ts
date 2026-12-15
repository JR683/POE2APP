// H6: Node Advisor defence. Lines the Defence tab reads are scored by the biggest max hit change; Guard lines are named as not counted.
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import rolow from '../defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from '../defence/pack';
import { buildModPool } from '../offence/modPool';
import { mainSkillUse } from '../offence/skillMaths';
import { A, MODS, O, SET } from '../offence/sources.fixture';
import type { Character } from '../pobImport';
import type { CharacterTree, TreeData, TreeNode } from '../treeDataLib';
import { defenceScorer } from './advisorView';
import { adviseNodes, spellScorer } from './nodeAdvisor';
import type { DefenceScorer } from './nodeAdvisor';

const N = (id: number, k: string, name: string, stats: string[]): TreeNode => [id, 0, 0, k, name, stats, '', -1] as TreeNode;
const TREE = {
  schema: 1, source: 's', patch: '1.0.0', commit: null, classes: [], starts: { '3': 1 }, attr: {}, rects: [], attrIcons: {}, frames: {}, frameSheetH: 0,
  nodes: [N(1, 'c', 'Sorceress', []), N(2, 's', 'Spell Damage', ['10% increased Spell Damage']),
    N(30, 'n', 'Fire Wall', ['+20% of Armour also applies to Fire Damage', '10% increased Spell Damage']),
    N(31, 'n', 'Guarded', ['Gain Guard for 4 seconds equal to 25% of Damage Blocked']), N(32, 'n', 'Spelly', ['20% increased Spell Damage'])],
  edges: [[1, 2], [2, 30], [2, 31], [2, 32]],
} as unknown as TreeData;
const CH: CharacterTree = { version: '1_0', classId: 3, ascendancy: '', nodes: [2], str: [], dex: [], int: [], sockets: [] };
const LINES = buildModPool({ tree: CH }, TREE, MODS).lines;
const S = spellScorer(mainSkillUse(O, SET, A), SET.rules, A);
const FAKE: DefenceScorer = (path) => ({ fire: path.includes(30) ? 1200 : 1000, cold: 1000 });
const advise = (opts = {}) => adviseNodes(TREE, CH, MODS, LINES, S, opts).candidates;
const by = (c: ReturnType<typeof advise>, id: number) => c.find((x) => x.id === id)!;

describe('H6 Node Advisor defence', () => {
  it('scores the Armour applies to line by the biggest max hit change', () => {
    const c = by(advise({ defence: FAKE }), 30);
    expect([c.defGain, c.defType, c.defLines]).toEqual([expect.closeTo(20, 6), 'fire', ['+20% of Armour also applies to Fire Damage']]);
    expect(c.uncounted).toEqual([]);
    expect(c.reason).toContain('; +20.0% biggest fire hit.');
    expect(c.note).toContain('Fire Wall; +20.0% biggest fire hit');
  });
  it('ranks by max hit, names Guard lines, and without a scorer stays as before', () => {
    const d = advise({ defence: FAKE, sort: 'defence' });
    expect(d[0].id).toBe(30);
    expect(by(d, 31).uncounted).toEqual([{ line: 'Gain Guard for 4 seconds equal to 25% of Damage Blocked', from: 'Guarded', why: 'Guard and Nightguard are not in the maths yet' }]);
    expect([by(d, 31).defGain, by(d, 32).defGain]).toEqual([null, null]);
    const old = by(advise(), 30);
    expect([old.defGain, old.defLines]).toEqual([null, []]);
    expect(old.uncounted.map((u) => u.line)).toEqual(['+20% of Armour also applies to Fire Damage']);
  });
  it('the real scorer: the Defence tab maths with the path added to the tree', () => {
    const c = { ...(rolow as unknown as Character), tree: CH };
    const ds = defenceScorer(c, TREE, loadPack(JSON.parse(raw10)))!;
    const now = ds([])!;
    const more = ds([30])!;
    expect(Object.keys(now).sort()).toEqual(['chaos', 'cold', 'fire', 'lightning', 'physical']);
    expect(more.fire).toBeGreaterThan(now.fire);
    expect(more.cold).toBeCloseTo(now.cold, 6);
    expect(defenceScorer(c, TREE, null)).toBeUndefined();
    expect(defenceScorer({ ...c, tree: undefined }, TREE, loadPack(JSON.parse(raw10)))).toBeUndefined();
  });
});
