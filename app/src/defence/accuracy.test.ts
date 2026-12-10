import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { ACCURACY_BADGE, accuracyTable, monsterAccuracy, resolveAccuracy } from './accuracy';
import { loadPack } from './pack';

const one = loadPack(JSON.parse(raw10));
const ea = loadPack(JSON.parse(raw05));

describe('monster accuracy by level', () => {
  it('comes from the Path of Building 2 table, the same in both packs, with its source recorded', () => {
    for (const pack of [one, ea]) {
      const t = accuracyTable(pack)!;
      expect([t.values.length, t.firstLevel, t.pickerMaxLevel]).toEqual([100, 1, 85]);
      expect([monsterAccuracy(pack, 1), monsterAccuracy(pack, 82), monsterAccuracy(pack, 100)]).toEqual([32, 2114, 4011]);
      expect([monsterAccuracy(pack, 0), monsterAccuracy(pack, 101), monsterAccuracy(pack, 7.5), monsterAccuracy(pack, NaN)]).toEqual([null, null, null, null]);
      expect(t.values.every((v, i) => i === 0 || v > t.values[i - 1])).toBe(true);
      const src = pack.refs[pack.rules.find((r) => r.id === 'monster.accuracy_table')!.sources[0].ref];
      expect(src.url).toBe('https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/0ed218c5477844352ee8b1465ae895a64245a6e1/src/Data/Misc.lua');
      expect(src.title).toContain('monsterAccuracyTable');
      expect(t.note.confidence).toBe('community-tested');
    }
    expect(monsterAccuracy(one, 82)).toBe(2114);
  });
  it('level picks the accuracy, a typed number overrides it, and with neither nothing is used', () => {
    const lv = resolveAccuracy(one, null, 82);
    expect([lv.used, lv.source, lv.fromLevel, lv.badge, lv.confidence, lv.origin?.id]).toEqual([2114, 'level', 2114, ACCURACY_BADGE, 'community-tested', 'monster.accuracy_table']);
    expect([lv.minLevel, lv.maxLevel]).toEqual([1, 85]);
    expect(resolveAccuracy(one, 3000, 82)).toMatchObject({ used: 3000, source: 'typed', fromLevel: 2114 });
    expect(resolveAccuracy(one, null, null)).toMatchObject({ used: null, source: 'none' });
    expect(resolveAccuracy(one, null, 999)).toMatchObject({ used: null, source: 'none' });
    expect(resolveAccuracy(ea, null, 82).used).toBe(2114);
    const bare = { ...one, rules: one.rules.filter((r) => r.id !== 'monster.accuracy_table') };
    expect(resolveAccuracy(bare, null, 82)).toMatchObject({ used: null, source: 'none', confidence: 'unverified', origin: null, minLevel: null });
  });
});
