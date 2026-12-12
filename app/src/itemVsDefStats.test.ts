// VS-DEF1: the item's own armour, evasion and energy shield move the before and after numbers, local lines on armour pieces say where they are counted,
// and known loot and comfort lines say utility instead of not worked out. Boots with local lines, an amulet with global lines, a worn piece the app cannot read.
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import { buildDefenceView, defaultInput } from './defence/view';
import { trimBases } from './gameDataLib';
import type { GearItem } from './gear';
import { parseItem } from './itemParser';
import type { ParsedItem } from './itemParser';
import { sumLines } from './itemStats';
import { DEF_COUNTED_NOTES, LOCAL_NOTE, UTILITY_NOTE, baseFold, compareDefence, withBase } from './itemVsDefence';
import type { DefenceCharacter } from './itemVsDefence';

const pack = loadPack(JSON.parse(raw10));
const cls: [string, string][] = [['Runeforged Tasalian Greaves', 'Boots'], ['Lapis Amulet', 'Amulet']];
const bases = trimBases(Object.fromEntries(cls.map(([name, c]) => [name, { domain: 'item', release_state: 'released', name, item_class: c, properties: {} }])));
const text = (c: string, base: string, mods: string[], props = '') => 'Item Class: ' + c + '\nRarity: Rare\nDread Track\n' + base + '\n--------\n' + props + 'Item Level: 82\n--------\n' + mods.join('\n') + '\n';
const worn = (slot: string, name: string, base: string, lines: string[], p: [number | null, number | null, number | null]): GearItem => ({
  slot, name, base, rarity: 'RARE', quality: 20, itemLevel: 82, armour: p[0], evasion: p[1], energyShield: p[2], ward: null, runes: [], corrupted: false, lines: lines.map((t) => ({ text: t, kind: 'explicit' as const })),
});
const defence = { Life: 1889, Mana: 890, EnergyShield: 1339, Evasion: 2131, Armour: 16977, EvadeChance: 19, FireResist: 67, ColdResist: 75, LightningResist: 57, ChaosResist: 37 };
const char = (boots: GearItem): DefenceCharacter => ({ level: 80, config: { enemyPhysicalDamage: 965 }, defence, defenceMods: [], gear: [boots, worn('Amulet', 'Old Amulet', 'Lapis Amulet', ['+10 to maximum Life'], [null, null, null])] });
const READ = char(worn('Boots', 'Loath Pace', 'Runeforged Pelt Leggings', ['+20 to maximum Life'], [173, 90, 52]));
const BLIND = char(worn('Boots', 'Loath Pace', 'Runeforged Pelt Leggings', ['+20 to maximum Life'], [null, null, null]));
const cmp = (t: string, c: DefenceCharacter = READ) => compareDefence({ character: c, item: parseItem(t, bases), bases, pack });
const BOOTS = (a: number, props = 'Evasion Rating: 210 (augmented)\nEnergy Shield: 84 (augmented)\n') => text('Boots', 'Runeforged Tasalian Greaves', ['+62 to maximum Energy Shield', '+60 to maximum Life'], 'Armour: ' + a + ' (augmented)\n' + props);

describe('item armour, evasion and energy shield in the before and after numbers (VS-DEF1)', () => {
  it('adds the difference of the item numbers, with no local energy shield counted twice', () => {
    const o = cmp(BOOTS(391)).options[0];
    expect(o.bases.map((x) => [x.label, x.now, x.next])).toEqual([['Armour', 173, 391], ['Evasion', 90, 210], ['Energy Shield', 52, 84]]);
    expect(o.pools.energyShield).toEqual([1339, 1371]);
    expect(o.pools.life).toEqual([1889, 1929]);
    const same = cmp(BOOTS(173)).options[0];
    expect(o.maxHits[0].next).toBeGreaterThan(same.maxHits[0].next);
    expect(o.changed).toBe(true);
  });
  it('folds only the armour when that is all that changes, and never when the worn piece cannot be read', () => {
    const only = cmp(text('Boots', 'Runeforged Tasalian Greaves', ['+20 to maximum Life'], 'Armour: 600\nEvasion Rating: 90\nEnergy Shield: 52\n')).options[0];
    expect([only.changed, only.verdict.headline, only.pools.energyShield, only.maxHits[0].change! > 0]).toEqual([true, 'Base armour, evasion or energy shield changes a lot', [1339, 1339], true]);
    expect(only.verdict.text).toContain('Base Armour 173 to 600: added as a flat change');
    const blind = cmp(BOOTS(391), BLIND).options[0];
    expect(blind.pools.energyShield).toEqual([1339, 1401]);
    expect(blind.bases.map((x) => x.now)).toEqual([null, null, null]);
  });
  it('moves Armour, Evasion and Energy Shield of the numbers and raises the chance to evade', () => {
    const next = parseItem(BOOTS(391), bases);
    const w = READ.gear![0];
    const a = sumLines(w.lines.map((l) => l.text)).sums;
    const b = sumLines(next.mods.map((m) => m.text)).sums;
    const d = Object.fromEntries(Object.keys(a).map((k) => [k, b[k as keyof typeof a] - a[k as keyof typeof a]])) as unknown as typeof a;
    const f = baseFold(w, next as ParsedItem, a, b, d);
    expect([f.armour, f.evasion, f.d.energyShield, f.moved]).toEqual([218, 120, 32, true]);
    const out = withBase({ ...defence }, f);
    expect([out.Armour, out.Evasion]).toEqual([17195, 2251]);
    const view = (n: Record<string, number>) => buildDefenceView({ level: 80, defence: n, config: {} }, pack, defaultInput({ level: 80, defence: n }, pack));
    const [x, y] = [view(defence), view(out)];
    expect(x.ok && y.ok && y.view.avoid.evadePct > x.view.avoid.evadePct).toBe(true);
  });
});

describe('line labels (VS-DEF1)', () => {
  const lines = ['97% increased Armour and Energy Shield', '+15 to Evasion Rating', '7% increased Evasion Rating', '+40 to maximum Energy Shield', '+12 to Stun Threshold', '9% increased Rarity of Items found', '10% increased Light Radius', '15% reduced Attribute Requirements', '+60 to maximum Life'];
  const notes = (t: string) => cmp(t).options[0].lines.map((l) => [l.line, l.note]);
  it('says where local lines on armour pieces are counted, and shows the Stun Threshold change on Stun Threshold lines (D4)', () => {
    expect(notes(text('Boots', 'Runeforged Tasalian Greaves', lines, 'Armour: 300\n'))).toEqual([
      ['97% increased Armour and Energy Shield', LOCAL_NOTE], ['+15 to Evasion Rating', LOCAL_NOTE], ['7% increased Evasion Rating', LOCAL_NOTE], ['+40 to maximum Energy Shield', LOCAL_NOTE],
      ['+12 to Stun Threshold', 'Stun Threshold 1889 to 1941, Ailment Threshold 945 to 965'], ['9% increased Rarity of Items found', UTILITY_NOTE], ['10% increased Light Radius', UTILITY_NOTE], ['15% reduced Attribute Requirements', UTILITY_NOTE], ['+60 to maximum Life', null],
    ]);
  });
  it('leaves global lines on jewellery alone: flat energy shield counts, evasion lines are still not worked out, utility is utility', () => {
    const amulet = cmp(text('Amulet', 'Lapis Amulet', lines));
    const n = Object.fromEntries(amulet.options[0].lines.map((l) => [l.line, l.note]));
    expect([n['+40 to maximum Energy Shield'], n['+15 to Evasion Rating'], n['7% increased Evasion Rating'], n['97% increased Armour and Energy Shield']]).toEqual([null, 'not worked out', 'not worked out', 'not worked out']);
    expect([n['9% increased Rarity of Items found'], n['10% increased Light Radius'], n['+12 to Stun Threshold']]).toEqual([UTILITY_NOTE, UTILITY_NOTE, 'Stun Threshold 1889 to 1951, Ailment Threshold 945 to 970']);
    expect(amulet.options[0].pools.energyShield).toEqual([1339, 1379]);
  });
  it('says honestly that the passive tree percent bonuses are not applied', () => {
    const r = cmp(BOOTS(391));
    expect(r.notCounted).toBe(DEF_COUNTED_NOTES);
    expect(r.notCounted.join(' ')).toContain('Percent bonuses from your passive tree');
    expect(r.options[0].verdict.text).toContain("Base Armour 173 to 391, Evasion 90 to 210, Energy Shield 52 to 84: added as a flat change, without the percent bonuses of your passive tree.");
  });
});
