import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import cabra from './__fixtures__/cabrakankan-shaman-80.json';
import cahon from './__fixtures__/cahon-invoker-72.json';
import rolow from './__fixtures__/rolow-titan-80.json';
import type { ModLine } from './mods';
import { loadPack } from './pack';
import { buildDefenceView, defaultInput } from './view';
import type { CharacterLike } from './view';

const one = loadPack(JSON.parse(raw10));
const L = (slot: string, item: string, line: string): ModLine => ({ slot, item, line });
// The lines gearModLines reads from Jerry's real exports (weapon set 2 is rolow's main skill set, so Nightfall counts).
const ROLOW = [
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '+25% of Armour also applies to Elemental Damage'),
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '20% of Fire damage taken as Cold damage'),
  L('Weapon 2 Swap, weapon set 2', 'Nightfall', '20% of Lightning damage taken as Cold damage'),
  L('Body Armour', 'Morior Invictus', '+10% of Armour also applies to Chaos Damage'),
];
const CABRA = [L('Body Armour', 'Pain Shroud', '+43% of Armour also applies to Elemental Damage')];
// Test only: rolow's allocated tree nodes 5686, 19820, 25315 and 25591 (PoB2 tree 0_5). The app cannot read these yet.
const ROLOW_TREE = [30, 10, 10, 10].map((n) => L('Passive tree', 'test', `+${n}% of Armour also applies to Cold Damage`));

const hits = (f: typeof rolow, mods?: ModLine[]) => {
  const ch = { ...(f as unknown as CharacterLike), defenceMods: mods };
  const r = buildDefenceView(ch, one, defaultInput(ch, one));
  if (!r.ok) throw new Error(r.reason);
  return r.view;
};
const gap = (f: typeof rolow, mods: ModLine[] | undefined, t: string) => Math.abs(hits(f, mods).maxHits.find((m) => m.type === t)!.diffPct!);

describe('D5b item mods in the Defence view', () => {
  it('rolow: chaos now matches Path of Building and fire, cold and lightning get closer; with its tree it matches all five', () => {
    expect(gap(rolow, ROLOW, 'chaos')).toBeLessThan(0.1);
    for (const t of ['fire', 'cold', 'lightning']) expect(gap(rolow, ROLOW, t)).toBeLessThan(gap(rolow, undefined, t));
    for (const t of ['physical', 'fire', 'cold', 'lightning', 'chaos']) expect(gap(rolow, [...ROLOW, ...ROLOW_TREE], t)).toBeLessThan(0.1);
  });
  it('cabrakankan: elemental gets closer, physical does not (its gap comes from the passive tree); cahon stays exact', () => {
    for (const t of ['fire', 'cold', 'lightning']) expect(gap(cabra, CABRA, t)).toBeLessThan(gap(cabra, undefined, t));
    expect(gap(cabra, CABRA, 'physical')).toBeCloseTo(gap(cabra, undefined, 'physical'), 6);
    for (const t of ['physical', 'fire', 'cold', 'lightning', 'chaos']) expect(gap(cahon as typeof rolow, [], t)).toBeLessThan(0.1);
  });
  it('shows what it read as text in the view and drops the two covered items from Not worked out yet', () => {
    const v = hits(rolow, ROLOW);
    expect(v.mods.armour).toEqual(['Nightfall (Weapon 2 Swap, weapon set 2): +25% of Armour also applies to Elemental Damage', 'Morior Invictus (Body Armour): +10% of Armour also applies to Chaos Damage']);
    expect(v.mods.shift).toHaveLength(2);
    expect(v.mods.note).toBe('Armour and damage taken as mods read from 2 equipped items. The passive tree is not read yet.');
    expect(v.mods.rules.map((r) => r.id)).toEqual(['armour.applies_to_other_types', 'mods.gear', 'shift.taken_as']);
    expect(v.notCalculated).toHaveLength(2);
    expect(v.notCalculated.join(' ')).not.toContain('Damage taken as another type');
    expect(hits(rolow).mods.note).toContain('Import the build again');
    expect(hits(rolow, []).mods.note).toBe('No Armour applies to or damage taken as mods on the equipped items. The passive tree is not read yet.');
    const fire = buildDefenceView({ ...(rolow as unknown as CharacterLike), defenceMods: ROLOW }, one, { type: 'fire', size: 1500, accuracy: null, level: 80 });
    if (!fire.ok) throw new Error(fire.reason);
    expect(fire.view.trace.find((t) => t.layer === 'Damage taken as')).toMatchObject({ applies: true, why: '20% of fire taken as cold' });
  });
});
