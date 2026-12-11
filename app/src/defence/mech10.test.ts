// MECH10: ailment and penalty numbers per patch. The 1.0 pack holds the 1.0 numbers, the 0.5 pack keeps the old ones,
// Necrotic Poison and Electrocute are known but not counted, and the Act 5 and 6 resistance penalty steps are unverified.
import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import viewRaw from './view.ts?raw';
import { checkPack, loadPack, rule } from './pack';

const ea = loadPack(JSON.parse(raw05));
const one = loadPack(JSON.parse(raw10));
const num = (pk: typeof one, id: string, key: string) => rule(pk, id).params[key];
const KEYS: [string, string][] = [['ignite.duration', 'sec'], ['poison.duration', 'sec'], ['bleed.rate', 'pctPerSec'], ['bleed.duration', 'monsterSec'], ['res.exposure', 'pct']];

describe('MECH10: ailment numbers per patch', () => {
  it('1.0 holds ignite 5 s, poison 4 s, bleed 30% a second for 8 s on monsters, exposure -30%', () => {
    expect(KEYS.map(([id, k]) => num(one, id, k))).toEqual([5, 4, 30, 8, -30]);
    for (const [id] of KEYS) expect(rule(one, id).confidence).toBe('confirmed');
  });
  it('0.5 keeps ignite 4 s, poison 2 s, bleed 15% a second for 5 s, exposure -20%', () => {
    expect(KEYS.map(([id, k]) => num(ea, id, k))).toEqual([4, 2, 15, 5, -20]);
    expect(checkPack(JSON.parse(raw05))).toEqual([]);
    expect(checkPack(JSON.parse(raw10))).toEqual([]);
  });
});

describe('MECH10: known but not counted', () => {
  it('lists Necrotic Poison for 1.0 only, confirmed by the notes, not in the maths', () => {
    const r = rule(one, 'poison.necrotic');
    expect([r.confidence, r.params.counted, r.params.countsTowardLimit, r.patchFrom]).toEqual(['confirmed', false, false, '1.0.0']);
    expect(r.sources.map((s) => s.ref)).toEqual(['ggg-1.0.0']);
    expect(ea.rules.some((x) => x.id === 'poison.necrotic')).toBe(false);
  });
  it('keeps Electrocute unverified, with the notes as a source and no numbers', () => {
    const r = rule(one, 'electrocute.player');
    expect([r.confidence, r.params.known]).toEqual(['unverified', false]);
    expect(r.sources.map((s) => s.ref)).toContain('ggg-1.0.0');
    expect(r.note).toContain('the notes give no Electrocute numbers');
  });
  it('says so in the not-calculated list of the defence view', () => {
    expect(viewRaw).toContain("'Necrotic Poison (new in 1.0, does not count toward the poison limit) and Electrocute (the notes give no numbers) are known but not in the maths',");
  });
});

describe('MECH10: resistance penalty while campaigning', () => {
  it('keeps the Act 4 step, notes the Interludes are gone and marks Acts 5 and 6 unverified', () => {
    const r = rule(one, 'res.chaos_no_penalty');
    expect([r.confidence, r.params.steps, r.params.interludes, r.params.acts5to6]).toEqual(['unverified', '0/-10/-20/-30 to Act 4', 'removed in 1.0', 'unverified']);
    expect(r.sources.map((s) => s.ref)).toEqual(['p2s-survival', 'ggg-1.0.0']);
    expect(rule(ea, 'res.chaos_no_penalty').params.interludes).toBeUndefined();
  });
});
