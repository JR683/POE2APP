import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { appliesTo, checkPack, loadPack, rule } from './pack';

const ea = loadPack(JSON.parse(raw05));
const one = loadPack(JSON.parse(raw10));
const active = (pk: typeof ea) => pk.rules.filter((r) => appliesTo(r, pk.patch)).map((r) => r.id).sort();

describe('mechanics pack poe2-0.5-ea', () => {
  it('passes the pack check', () => {
    expect(checkPack(JSON.parse(raw05))).toEqual([]);
    expect([ea.id, ea.patch]).toEqual(['poe2-0.5-ea', '0.5.0']);
  });
  it('has the same rule ids as 1.0.0, so the engine reads both the same way', () => {
    expect(active(ea)).toEqual(active(one).filter((id) => id !== 'corrupted_blood' && id !== 'poison.necrotic')); // MECH10: Necrotic Poison is new in 1.0
  });
  it('keeps the old values where 1.0 changed them (what PoB2 still uses)', () => {
    const pair = (id: string, key: string) => [rule(ea, id).params[key], rule(one, id).params[key]];
    expect(pair('bleed.rate', 'pctPerSec')).toEqual([15, 30]);
    expect(pair('bleed.duration', 'monsterSec')).toEqual([5, 8]);
    expect(pair('bleed.duration', 'playerSec')).toEqual([5, 5]);
    expect(pair('poison.duration', 'sec')).toEqual([2, 4]);
    expect(pair('ignite.duration', 'sec')).toEqual([4, 5]);
    expect(pair('res.exposure', 'pct')).toEqual([-20, -30]);
    expect(pair('armour.break_enemy', 'sec')).toEqual([12, 15]);
    expect(pair('impale.limit', 'stacks')).toEqual([60, 20]);
    expect(pair('charm.slots', 'max')).toEqual([3, 6]);
    expect(pair('bleed.moving_player', 'movingMultiplierOnPlayer')).toEqual([1, 1]);
    for (const r of one.rules.filter((x) => x.pob && typeof x.pob.value === 'number')) expect(Object.values(rule(ea, r.id).params)).toContain(r.pob?.value);
  });
  it('keeps K=12 as the historical 0.1.0 Armour rule and K=10 after it', () => {
    expect(rule(ea, 'armour.hit_dr', '0.1.0').params.k).toBe(12);
    expect(rule(ea, 'armour.hit_dr', '0.1.0').vectors?.[0].out).toBe(45.45);
    expect(rule(ea, 'armour.hit_dr').params.k).toBe(10);
    expect(ea.rules.filter((r) => r.id === 'deflect.chance')).toHaveLength(1);
  });
});
