import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import GearNotes from './GearNotes';
import { PlannerBody } from './BuildPlanner';
import { NOTE_MAX, makeBuildFile, slotNotes } from './buildFileLib';
import type { Plan } from './buildFileLib';
import { gearRows, withSlotNote } from './gearRows';
import { cleanPlan, loadPlan, planCounts, savePlan } from './planStore';
import type { Store } from './pobImport';
import type { TreeData } from './treeDataLib';
const NL = String.fromCharCode(10); // GN1a: a newline without a backslash in the source

const base: Plan = {
  schema: 1, name: 'Titan', description: 'Titan (Warrior), level 80.', ascendancy: 'Warrior1', patch: '0.5.5', missing: 0, passives: [], skills: [],
  left: [
    { name: 'Harbinger of Madness', from: "Sadist's Mercy", slot: 'Weapon 1 Swap', rarity: 'UNIQUE', supports: ['Freeze', 'Heft'] },
    { name: 'Raise Shield', from: 'Nightfall', slot: 'Weapon 2 Swap', rarity: 'UNIQUE', supports: [] },
    { name: 'Fire Wall', from: 'Crown of Embers', slot: 'Helmet', rarity: 'UNIQUE', supports: [] },
    { name: 'Mace Strike', from: 'the game', slot: null, rarity: null, supports: [] },
  ],
};
const mine = (): Plan => withSlotNote(withSlotNote(withSlotNote(base, 'Weapon2', 'Swap to this for bosses.'), 'Helm1', 'Need fire res.'), 'Boots1', 'Movement speed.');
const html = (s: string): string => s.replace(/&#x27;/g, "'");

describe('P10b your own notes on slots', () => {
  it('sets, trims to the limit, clears and ignores what is not a slot, without changing the old plan', () => {
    const a = withSlotNote(base, 'Helm1', 'Need fire res.');
    expect(a.gear).toEqual({ Helm1: 'Need fire res.' });
    expect(base.gear).toBeUndefined();
    expect(withSlotNote(a, 'Helm1', '   ')).not.toHaveProperty('gear');
    expect(withSlotNote(a, 'Ring 9', 'x')).toBe(a);
    expect(withSlotNote(a, 'toString', 'x')).toBe(a);
    expect(withSlotNote(base, 'Boots1', 'x'.repeat(500)).gear?.Boots1).toHaveLength(NOTE_MAX);
  });
  it('puts your note on its own last line after what the items grant, and makes an entry for a slot with only your note', () => {
    const s = slotNotes(mine());
    expect(s.map((x) => x.inventory_id)).toEqual(['Weapon2', 'Helm1', 'Boots1']);
    expect(s[0].additional_text.startsWith(["<silver>{Sadist's Mercy}", '<gold>{Harbinger of Madness}', '<grey>{Supports: Freeze, Heft}', '', ''].join(NL))).toBe(true);
    expect(s[0].additional_text.endsWith(['<silver>{Nightfall}', '<gold>{Raise Shield}', 'Swap to this for bosses.'].join(NL))).toBe(true);
    expect(s[0]).not.toHaveProperty('unique_name');
    expect(s[1]).toEqual({ inventory_id: 'Helm1', unique_name: 'Crown of Embers', additional_text: ['<silver>{Crown of Embers}', '<gold>{Fire Wall}', 'Need fire res.'].join(NL) });
    expect(s[2]).toEqual({ inventory_id: 'Boots1', additional_text: 'Movement speed.' });
    expect(makeBuildFile(mine()).inventory_slots).toEqual(s);
  });
  it('ignores a blank note, and writes no inventory_slots when there is nothing to say', () => {
    expect(slotNotes({ ...base, gear: { Helm1: '   ', Boots1: '' } })).toEqual(slotNotes(base));
    expect(makeBuildFile({ ...base, left: [] })).not.toHaveProperty('inventory_slots');
    expect(makeBuildFile({ ...base, left: [], gear: { Ring1: 'Life ring.' } }).inventory_slots).toEqual([{ inventory_id: 'Ring1', additional_text: 'Life ring.' }]);
  });
  it('is saved with the plan, cleaned when loaded, and absent when empty', () => {
    const c = cleanPlan({ ...base, gear: { Helm1: ' a ', 'Ring 9': 'x', Boots1: 5, Belt1: 'b'.repeat(500), Ring1: '' } });
    expect(c?.gear).toEqual({ Helm1: 'a', Belt1: 'b'.repeat(NOTE_MAX) });
    expect(cleanPlan(base)).not.toHaveProperty('gear');
    const data: Record<string, string> = {};
    const store: Store = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
    expect(savePlan(mine(), store)).toBe(true);
    expect(loadPlan(store)?.gear).toEqual(mine().gear);
  });
  it('counts them among your notes', () => {
    expect(planCounts(base).notes).toBe(0);
    expect(planCounts(mine()).notes).toBe(3);
    expect(planCounts({ ...base, gear: { Helm1: ' ' } }).notes).toBe(0);
  });
  it('lists the ten usual slots with the item lines as plain text, and a Flask row only when an item grants a skill there', () => {
    const rows = gearRows(mine());
    expect(rows.map((r) => r.id)).toEqual(['Weapon1', 'Weapon2', 'Helm1', 'BodyArmour1', 'Gloves1', 'Boots1', 'Amulet1', 'Belt1', 'Ring1', 'Ring2']);
    expect(rows[0]).toEqual({ id: 'Weapon1', label: 'Weapon set 1', blocks: [], worn: false, sub: 'no item skill', mine: '' });
    expect(rows[1].sub).toBe("Sadist's Mercy and Nightfall, one entry; no unique name because two items feed it");
    expect(rows[1].blocks.map((b) => [b.name, b.skills.map((x) => [x.name, x.supports])])).toEqual([['Sadist\'s Mercy', [['Harbinger of Madness', ['Freeze', 'Heft']]]], ['Nightfall', [['Raise Shield', []]]]]);
    expect(rows[1].mine).toBe('Swap to this for bosses.');
    expect(rows[2]).toMatchObject({ label: 'Helmet', sub: 'unique name in the file: Crown of Embers', worn: false });
    const f = gearRows({ ...base, left: [...base.left, { name: 'Spark', from: 'Odd Flask', slot: 'Flask 1', rarity: 'MAGIC', supports: [] }] });
    expect(f.map((r) => r.id).slice(-2)).toEqual(['Ring2', 'Flask1']);
    expect(f[10].sub).toBe('Odd Flask');
  });
  it('shows the card: plain text notes, your notes, the description, an editor when asked, and a hint for a plan made before slots', () => {
    const card = html(renderToStaticMarkup(createElement(GearNotes, { plan: mine(), onChange: () => undefined })));
    expect(card).toContain('Gear notes in the file');
    expect(card).toContain('<span class="gn-sname">Harbinger of Madness</span>');
    expect(card).toContain('<span class="chip">Heft</span>');
    expect(card).toContain('Your note: Need fire res.');
    expect(card).toContain('+ note for this slot');
    expect(renderToStaticMarkup(createElement(GearNotes, { plan: base, onChange: () => undefined }))).toContain('+ add to this note');
    expect(card).toContain("Also uses: Harbinger of Madness (Sadist's Mercy), Raise Shield (Nightfall), Fire Wall (Crown of Embers), Mace Strike (weapon).");
    expect(card).not.toContain('&lt;silver');
    expect(card).not.toContain('made before slots');
    expect(html(renderToStaticMarkup(createElement(GearNotes, { plan: base, onChange: () => undefined, initialEdit: 'Helm1' })))).toContain('aria-label="Note for Helmet"');
    const old = { ...base, left: [{ name: 'Fire Wall', from: 'Crown of Embers', slot: null, rarity: null, supports: [] }] };
    expect(renderToStaticMarkup(createElement(GearNotes, { plan: old, onChange: () => undefined }))).toContain('made before slots');
  });
  it('sits on the Build Planner page after the .build file card, once', () => {
    const tree = { schema: 1, patch: '0.5.5', commit: 'abc', nodes: [] } as unknown as TreeData;
    const page = html(renderToStaticMarkup(createElement(PlannerBody, { character: null, tree, initialPlan: mine() })));
    expect(page.split('Gear notes in the file')).toHaveLength(2);
    expect(page.indexOf('The .build file')).toBeLessThan(page.indexOf('Gear notes in the file'));
    expect(page).toContain('Show the file');
    expect(page.indexOf('Show the file')).toBeLessThan(page.indexOf('Gear notes in the file'));
    expect(page).toContain('Gear notes are in the file');
    expect(page).not.toContain('and gear hints.');
  });
});
