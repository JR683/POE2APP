// P11b: Node Advisor on the Passive tree. Ice Nova with Spell Cascade (sources.fixture.ts) on the small tree of nodeAdvisor.test.ts, with GGG string ids.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Plan } from '../buildFileLib';
import { MODS, O, SET } from '../offence/sources.fixture';
import type { Character } from '../pobImport';
import type { CharacterTree, TreeData, TreeNode } from '../treeDataLib';
import { addAdviceToPlan, adviceFor } from './advisorView';
import type { AdvisorGame } from './advisorView';
import NodeAdvisorCard from './NodeAdvisorCard';
import viewSrc from './TreeView.tsx?raw';

const N = (id: number, k: string, name: string, stats: string[], sid = 'n' + id): TreeNode => [id, 0, 0, k, name, stats, '', -1, sid] as TreeNode;
const TREE = {
  schema: 1, source: 's', patch: '1.0.0', commit: null, classes: [], starts: { '3': 1 }, attr: {}, rects: [], attrIcons: {}, frames: {}, frameSheetH: 0,
  nodes: [N(1, 'c', 'Sorceress', []), N(2, 's', 'Spell Damage', ['10% increased Spell Damage']), N(3, 's', 'Cold Damage', ['12% increased Cold Damage']),
    N(4, 'n', 'Turn the Clock Forward', ['20% increased Spell Damage']), N(5, 'n', 'Cold Snap', ['8% increased Cold Damage']),
    N(6, 'k', 'Spell Focus', ['30% increased Spell Damage', '+20 to maximum Life']), N(7, 'n', 'Herald Damage', ['Herald Skills deal 20% increased Damage'])],
  edges: [[1, 2], [2, 3], [3, 4], [2, 5], [5, 7], [5, 6]],
} as unknown as TreeData;
const CH: CharacterTree = { version: '1_0', classId: 3, ascendancy: '', nodes: [2], str: [], dex: [], int: [], sockets: [] };
const C = { className: 'Sorceress', ascendancy: '', level: 90, offence: O, tree: CH, gear: [], stats: {} } as unknown as Character;
const GAME: AdvisorGame = { bases: [], index: null, skills: null, gems: SET, mods: MODS, pack: null };
const GIVEN = { ticked: [], main: null };
const PLAN = { schema: 1, name: 'My plan', description: '', ascendancy: '', patch: '1.0.0', missing: 0, skills: [], left: [],
  passives: [{ id: 'n2', node: 2, name: 'Spell Damage', kind: 's', auto: '', note: 'mine' }, { id: 'n5', node: 5, name: 'Cold Snap', kind: 'n', auto: '', note: 'keep' }] } as Plan;
const card = (c: Character = C, game: AdvisorGame | null = GAME) => renderToStaticMarkup(createElement(NodeAdvisorCard, { character: c, tree: TREE, onFocus: () => undefined, game: game ?? undefined, given: GIVEN, store: null }));

describe('Node Advisor data (P11b)', () => {
  it('ranks with the picked main skill, its tree and gear lines', () => {
    const r = adviceFor(C, TREE, GAME, {}, GIVEN);
    expect([r.advice.status, r.skill]).toEqual(['ok', 'Ice Nova']);
    expect(r.advice.base).toBeCloseTo(125.895, 3);
    expect(r.advice.candidates.map((c) => c.id)).toEqual([6, 4, 5, 7]);
  });
  it('adds the path and the note to a copy of the plan', () => {
    const top = adviceFor(C, TREE, GAME, {}, GIVEN).advice.candidates[0];
    const next = addAdviceToPlan(PLAN, TREE, top)!;
    expect(next.passives.map((p) => [p.id, p.note])).toEqual([['n2', 'mine'], ['n5', 'keep'], ['n6', top.note]]);
    expect(next.passives[2]).toMatchObject({ node: 6, name: 'Spell Focus', kind: 'k', auto: '' });
    expect(PLAN.passives.length).toBe(2);
    const far = adviceFor(C, TREE, GAME, {}, GIVEN).advice.candidates.find((c) => c.id === 4)!;
    expect(addAdviceToPlan(PLAN, TREE, far)!.passives.map((p) => p.id)).toEqual(['n2', 'n5', 'n3', 'n4']);
    const bare = { ...TREE, nodes: TREE.nodes.map((n) => n.slice(0, 8) as TreeNode) };
    expect(addAdviceToPlan(PLAN, bare, top)).toBeNull();
  });
});

describe('Node Advisor card (P11b)', () => {
  it('shows the budget, the sort and the ranked nodes with what is not counted', () => {
    const h = card();
    for (const s of ['Node Advisor', 'Unverified', '3 points', '5 points', '8 points', 'Per point', 'Total gain', 'Ice Nova', '2 pts', '+34.5%', '+17.3%/pt', 'Save to plan', 'Not counted: +20 to maximum Life (not a damage line)']) expect(h).toContain(s);
    expect(h.indexOf('Spell Focus')).toBeLessThan(h.indexOf('Turn the Clock Forward'));
    expect(h).toContain('aria-pressed="true">5 points');
  });
  it('says why when it cannot rank, and waits for the game data', () => {
    const none = { ...C, offence: { ...O, groups: [] } } as unknown as Character;
    expect(card(none)).toContain('No main skill is worked out here');
    expect(card(C, { ...GAME, mods: null })).toContain('The line templates (gems/mod-lines.json) could not be loaded');
    expect(card(C, null)).toContain('Loading the game data');
  });
  it('is drawn under the Passive tree map', () => {
    expect(viewSrc).toContain("import NodeAdvisorCard from './NodeAdvisorCard';");
    expect(viewSrc).toContain('<NodeAdvisorCard character={character} tree={tree} onFocus={go} />');
  });
});
