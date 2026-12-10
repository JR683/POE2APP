import { describe, expect, it } from 'vitest';
import { loadCharacter, parsePobXml, saveCharacter } from './pobImport';
import { cleanCharacterTree, cleanTreeText, findCharacterTree, parseTree, parseTreeCommit, treeGuardReason, trimTree } from './treeDataLib';

// A tiny hand-made export in the shape of GGG's poe2-skilltree-export data.json.
const EXPORT = {
  classes: [{ name: 'Warrior', ascendancies: [{ id: 'Warrior1', name: 'Titan' }] }],
  nodes: {
    root: { out: ['1'] },
    1: { x: 0.4, y: -10.6, name: 'Warrior', classStartIndex: [6] },
    2: { x: 100, y: 50, name: 'Titan start', isAscendancyStart: true, ascendancyId: 'Warrior1' },
    3: { x: 200.5, y: 50, name: 'Heavy [Hit|Hits]', isNotable: true, icon: 'Art/a.png', stats: ['10% increased [Physical|Physical] Damage'] },
    4: { x: 300, y: 80, name: 'Strength', isGenericAttribute: true, icon: 'Art/str.png' },
  },
  edges: [
    { from: 'root', to: 1 },
    { from: 1, to: 2 },
    { from: 3, to: 4, orbit: 2, orbitX: 10.5, orbitY: -20.5 },
  ],
  skillOverrides: { 4: { name: 'Strength', icon: 'Art/str.png' } },
};
const SKILLS = { frames: { 'normalActive:Art/str.png': { frame: { x: 1, y: 2, w: 3, h: 4 } }, 'notableActive:Art/a.png': { frame: { x: 5, y: 6, w: 7, h: 8 } } }, meta: { size: { w: 100, h: 100 } } };
const FRAME = { frames: { 'frame:NotableFrameAllocated': { frame: { x: 0, y: 0, w: 76, h: 76 } } }, meta: { size: { w: 583, h: 542 } } };
const JEWEL = { frames: { 'jewel:JewelSocketActiveRed': { frame: { x: 0, y: 0, w: 76, h: 76 } } }, meta: { size: { w: 376, h: 376 } } };

describe('trimming the passive tree export', () => {
  const t = trimTree(EXPORT, { skills: SKILLS, frame: FRAME, jewel: JEWEL }, { patch: '0.5.5', commit: 'abc' });
  it('keeps positioned nodes with a kind, rounded positions and clean text', () => {
    expect(t.nodes.map((n) => [n[0], n[3]])).toEqual([[1, 'c'], [2, 'A'], [3, 'n'], [4, 'a']]);
    expect(t.nodes[0].slice(1, 3)).toEqual([0, -11]);
    expect(t.nodes[2][4]).toBe('Heavy Hits');
    expect(t.nodes[2][5]).toEqual(['10% increased Physical Damage']);
    expect(t.starts).toEqual({ 6: 1 });
  });
  it('drops root edges and the class-start to ascendancy-start edge, and keeps orbit centres', () => {
    expect(t.edges).toEqual([[3, 4, 11, -20]]);
  });
  it('indexes icon rectangles and puts the jewel frames below the frame sheet', () => {
    const notable = t.nodes[2];
    expect(t.rects[notable[7]]).toEqual([5, 6, 7, 8]);
    expect(t.attrIcons).toEqual({ Strength: 1 });
    expect(t.frames).toEqual({ NotableFrameAllocated: [0, 0, 76, 76], JewelSocketActiveRed: [0, 542, 76, 76] });
    expect(t.frameSheetH).toBe(542);
  });
  it('stamps the tree patch, or unknown', () => {
    expect(t.patch).toBe('0.5.5');
    expect(trimTree(EXPORT, {}, { patch: null, commit: null }).patch).toBe('unknown');
    expect(cleanTreeText('[a|b] [c]')).toBe('b c');
  });
});

describe('tree file check, guard and stamp', () => {
  it('accepts a trimmed tree and rejects other files', () => {
    const t = trimTree(EXPORT, {}, { patch: null, commit: null });
    expect(parseTree(JSON.stringify(t))?.nodes.length).toBe(4);
    expect(parseTree('{"schema":1,"items":[]}')).toBeNull();
    expect(parseTree('not json')).toBeNull();
  });
  it('refuses a tree with more than 20% fewer nodes', () => {
    expect(treeGuardReason(null, 10)).toBeNull();
    expect(treeGuardReason(100, 85)).toBeNull();
    expect(treeGuardReason(100, 70)).toBe('30% fewer nodes');
  });
  it('reads the patch and commit from the commits list', () => {
    expect(parseTreeCommit([{ sha: '0123456789abcdef', commit: { message: 'Passive tree 0.5.5' } }])).toEqual({ patch: '0.5.5', commit: '0123456789ab' });
    expect(parseTreeCommit([])).toEqual({ patch: null, commit: null });
  });
});

const SPEC = `<Tree activeSpec="1">
<Spec ascendClassId="1" ascendancyInternalId="Warrior1" classId="6" nodes="375,1170,1913" treeVersion="0_5">
<Sockets><Socket itemId="1" nodeId="26725"/></Sockets>
<Overrides><AttributeOverride dexNodes="" intNodes="4527,6015" strNodes="21387"/></Overrides>
</Spec>
</Tree>`;

describe('the allocated nodes of a build', () => {
  it('reads the active Spec: node ids, class, ascendancy, attribute choices and jewel sockets', () => {
    expect(findCharacterTree(SPEC)).toEqual({ version: '0_5', classId: 6, ascendancy: 'Warrior1', nodes: [375, 1170, 1913], str: [21387], dex: [], int: [4527, 6015], sockets: [[26725, 1]] });
  });
  it('uses the Spec named by activeSpec and returns null without a tree', () => {
    const two = '<Tree activeSpec="2"><Spec classId="6" nodes="1,2"/><Spec classId="11" nodes="3"/></Tree>';
    expect(findCharacterTree(two)?.classId).toBe(11);
    expect(findCharacterTree('<Build level="1"/>')).toBeNull();
  });
  it('checks a saved tree and drops broken parts', () => {
    expect(cleanCharacterTree({ classId: 6, nodes: [1, 'x', 2], sockets: [[5, 1], 'bad'] })).toMatchObject({ classId: 6, nodes: [1, 2], sockets: [[5, 1]] });
    expect(cleanCharacterTree(undefined)).toBeUndefined();
  });
});

describe('the character keeps its tree', () => {
  it('reads the tree when the build is imported and keeps it when the character is saved and loaded', () => {
    const xml = `<PathOfBuilding2><Build level="80" className="Warrior" ascendClassName="Titan">${SPEC}</Build></PathOfBuilding2>`;
    const c = parsePobXml(xml);
    expect(c.tree?.nodes).toEqual([375, 1170, 1913]);
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
    expect(saveCharacter(c, store)).toBe(true);
    expect(loadCharacter(store)?.tree).toEqual(c.tree);
    expect(parsePobXml('<PathOfBuilding2><Build level="80" className="Warrior"/></PathOfBuilding2>').tree).toBeUndefined();
  });
});
