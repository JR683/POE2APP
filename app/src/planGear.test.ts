// BPICONS1b: gear notes look A (the full item inline, weapon damage from the engine), the Start again button and the missing-passive words.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import css from './styles.css?raw';
import plannerSrc from './BuildPlanner.tsx?raw';
import fullSrc from './GearFull.tsx?raw';
import { lostNodes, missingWords } from './buildFileLib';
import { loadPack } from './defence/pack';
import type { ItemBase } from './gameDataLib';
import type { GearItem } from './gear';
import { GearItemBlock } from './GearNotes';
import { fullItem, gearFor } from './GearFull';
import type { Character } from './pobImport';
import type { TreeData } from './treeDataLib';

const fm = { id: 'fm', name: 'Flanged Mace', itemClass: 'One Hand Mace', dropLevel: 67, level: 67, str: 134, dex: 0, int: 0, tags: [], weapon: { physMin: 45, physMax: 67, attackTimeMs: 645, critPct: 5, range: 13 } } as ItemBase;
const pack = loadPack(JSON.parse(raw10));
const L = (text: string, kind = 'explicit') => ({ text, kind }) as GearItem['lines'][number];
const mercy = { slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, itemLevel: 81, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: true,
  lines: [L('Grants Skill: Level 18 Harbinger of Madness', 'implicit'), L('298% increased Physical Damage'), L('+5.48% to Critical Hit Chance'), L('20% increased Attack Speed'), L('Bonded: Adds 6 to 10 Physical Damage to Attacks', 'rune')] } as GearItem;
const body = { ...mercy, slot: 'Body Armour', name: 'Morior Invictus', base: 'Grand Regalia', corrupted: false, itemLevel: null, armour: 1200, lines: [] } as GearItem;

describe('BPICONS1b gear look A, button and passive words', () => {
  it('works out the full item: base numbers marked, weapon damage, lines with their kind', () => {
    const f = fullItem(mercy, [fm], pack);
    expect([f.meta, f.base, f.corrupted]).toEqual([['One Hand Mace', 'Item level 81', 'Quality +20%'], ['Requires Level 67, 134 Str'], true]);
    expect(f.dmg).toEqual({ rows: [['Physical damage', `215${String.fromCharCode(8211)}320`], ['Attacks per second', '1.86'], ['Critical hit chance', '10.48%']], dps: '497.6', nc: 1 });
    expect(f.mods.map((m) => [m.tag, m.nc])).toEqual([['implicit', false], ['', false], ['', false], ['', false], ['rune', true]]);
    expect(fullItem(mercy, [fm], null).dmg).toBeNull();
    expect(fullItem(body, [], pack)).toMatchObject({ meta: ['Quality +20%', 'Armour 1,200'], base: [], dmg: null });
    expect([gearFor([body, mercy], "Sadist's Mercy", 'x')?.slot, gearFor([body], 'Nope', ''), gearFor(undefined, 'a', 'b')]).toEqual(['Weapon 1 Swap', null, null]);
  });
  it('shows the full item inline under the item name, and the short lines when there is none', () => {
    const b = { name: "Sadist's Mercy", base: 'Flanged Mace', unique: true, skills: [{ name: 'Harbinger of Madness', supports: [] }], lines: ['short line'] };
    const html = renderToStaticMarkup(createElement(GearItemBlock, { b, full: fullItem(mercy, [fm], pack) }));
    for (const t of ['gi-stats', 'Weapon DPS', '497.6', '(base)', '1 line not counted', 'Corrupted', 'gt-mod gt-implicit', 'Harbinger of Madness']) expect(html).toContain(t);
    expect(html).not.toContain('short line');
    expect(renderToStaticMarkup(createElement(GearItemBlock, { b }))).toContain('short line');
    expect(renderToStaticMarkup(createElement(GearItemBlock, { b, full: fullItem(body, [], null) }))).toContain('The import kept no lines');
  });
  it('names the missing node ids and both tree versions, and says how to fix it', () => {
    const tree = { patch: '0.5.5', nodes: [[3, 0, 0, 'n', 'A', [], '', -1, 'a3'], [4, 0, 0, 'n', 'B', [], '', -1, '']] } as unknown as TreeData;
    const c = { tree: { nodes: [3, 4, 99, 99] }, treeVersion: '0_4' } as unknown as Character;
    expect(lostNodes(c, tree)).toEqual([4, 99]);
    const w = missingWords([99], 1, '0_4', '0.5.5');
    for (const t of ['1 allocated passive (node 99) is not on this tree (patch 0.5.5)', 'uses tree 0.4', 'switch the build to the current tree', 'import it again']) expect(w).toContain(t);
    expect(missingWords([], 2, null, null)).toContain('2 allocated passives are not on this tree (patch unknown)');
    expect(missingWords([1, 2, 3, 4, 5, 6, 7], 7, null, '1.0.0')).toContain('(nodes 1, 2, 3, 4, 5, 6, ...)');
  });
  it('gives Start again the gold button and passes the worn items to the gear notes', () => {
    expect(plannerSrc).toContain('className="off-btn" disabled={!fresh?.plan} onClick={() => (again');
    expect(plannerSrc).not.toContain('off-btn quiet" disabled={!fresh?.plan} onClick={() => (again');
    expect(plannerSrc).toContain('gear={character?.gear} game={game}');
    expect(fullSrc.split('\n').filter((l) => /=>$/.test(l.trimEnd())).length).toBe(0);
    for (const t of ['.plan .gi-stats {', '.plan .gt-dmg {', '.plan .gt-mod i {']) expect(css).toContain(t);
  });
});
