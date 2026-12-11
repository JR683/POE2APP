import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import Dashboard from '../Dashboard';
import { loadPack } from '../defence/pack';
import { parseGameIndex, trimBases } from '../gameDataLib';
import { statValue } from '../pobImport';
import type { Character } from '../pobImport';
import type { Offence, OffenceWeapon } from './skills';
import { buildOffenceView, fmt } from './view';

const pack = loadPack(JSON.parse(raw10));
const entry = (name: string, itemClass: string, p: Record<string, unknown>, id = name) => [id, { domain: 'item', release_state: 'released', name, item_class: itemClass, properties: p }] as const;
const bases = trimBases(Object.fromEntries([
  entry('Flanged Mace', 'One Hand Mace', { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67, range: 13 }),
  entry('Wildwood Talisman', 'Talisman', { attack_time: 800, critical_strike_chance: 800, physical_damage_min: 67, physical_damage_max: 112, range: 12 }),
  entry('Plain Wand', 'Wand', { attack_time: 833, critical_strike_chance: 700 }),
  entry('Golden Blade', 'One Hand Sword', { attack_time: 500, critical_strike_chance: 500, physical_damage_min: 3, physical_damage_max: 28 }, 'a'),
  entry('Golden Blade', 'One Hand Sword', { attack_time: 600, critical_strike_chance: 500, physical_damage_min: 6, physical_damage_max: 9 }, 'b'),
]));
const index = (weapons?: number) => parseGameIndex(JSON.stringify({ schema: 1, source: 's', fetchedAt: 't', dataPatch: '0.5.5.10', currentPatch: '0.5.5.10', counts: { bases: 5, ...(weapons === undefined ? {} : { weapons }) }, errors: [] }));
const wp = (name: string, base: string, quality: number, lines: string[]): OffenceWeapon => ({ slot: 'Weapon 1 Swap', name, base, rarity: 'UNIQUE', quality, lines });
const g = (name: string, level: number, supports: string[]) => ({ name, level, supports, enabled: true, set1: true, set2: true, slot: null, source: null });

const ROLOW: Offence = {
  main: 1, weaponSet: 2, offhand: null,
  groups: [g('Harbinger of Madness', 18, ['Freeze', 'Heft']), g('Raise Shield', 1, []), g('', 1, [])],
  weapon: wp("Sadist's Mercy", 'Flanged Mace', 20, ['Bonded: Adds 6 to 10 Physical Damage to Attacks', 'Bonded: Adds 6 to 10 Fire damage to Attacks', '+12 to Strength', '298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed']),
  stats: { AverageHit: 1052.4899232022, Speed: 0, CritMultiplier: 2, HitChance: 100, TotalDPS: 0, TotalDotDPS: 0, CombinedDPS: 0, FullDPS: 0 },
};
const CABRA: Offence = {
  main: 1, weaponSet: 2, offhand: null, groups: [g('Shred', 18, ['Rapid Attacks II', 'Rage III'])],
  weapon: wp('Soul Chant', 'Wildwood Talisman', 20, ['36% increased Physical Damage', 'Bonded: 40% increased effect of Fully Broken Armour', '229% increased Physical Damage', '+152 to Accuracy Rating', 'Leeches 7.18% of Physical Damage as Mana', 'Adds 33 to 57 Cold Damage']),
  stats: { AverageDamage: 5551.4570647902, Speed: 5.2, CritChance: 12.4344, CritMultiplier: 2.1, HitChance: 99, TotalDPS: 28867.576736909, TotalDotDPS: 0.56614407988039, IgniteDPS: 0.56614407988039, CombinedDPS: 28868.142880989, FullDPS: 0 },
};
const CAHON: Offence = { main: 1, weaponSet: 1, offhand: null, groups: [g('Unbound Avatar', 17, [])], weapon: null, stats: { AverageHit: 0, CritMultiplier: 2, HitChance: 100, TotalDPS: 0, CombinedDPS: 0, FullDPS: 0, Cooldown: 12.012 } };
const view = (o: Offence | undefined, i = index(405), b = bases, pk: typeof pack | null = pack) => buildOffenceView(o ? { offence: o } : null, b, i, pk);

describe('O3 display numbers', () => {
  it('rounds halves up: 497.55 shows as 497.6', () => {
    expect([fmt(497.55, 1), fmt(497.54999999999995, 1), fmt(546.25, 1), fmt(56.25, 1), fmt(2.675, 2), fmt(0.5)]).toEqual(['497.6', '497.6', '546.3', '56.3', '2.68', '1']);
    expect([fmt(28867.58), fmt(1234567.891, 2)]).toEqual(['28,868', '1,234,567.89']);
  });
});

describe("O3 rolow: Path of Building exports 0 DPS, and the app says so", () => {
  const v = view(ROLOW);
  it('gives the reason and no number', () => {
    expect([v.main.status, v.main.tiles, v.main.checks]).toEqual(['not-worked-out', [], []]);
    expect(v.main.reason).toBe('Path of Building did not work out DPS for Harbinger of Madness. It exported 0 per second and a use speed of 0, which happens for skills that are triggered, are buffs or are used by something else. Its average hit is 1,052. To see DPS here, pick a damaging skill as the main skill in Path of Building (Skills tab), then export again.');
    expect([v.main.name, v.main.level, v.main.chip]).toEqual(['Harbinger of Madness', 18, 'From Path of Building']);
  });
  it("shows the weapon's own number: 215-320, 1.86 a second, 10.48%, 497.6 DPS, with the Bonded lines listed and not counted", () => {
    const w = v.weapon;
    expect([w.kind, w.title, w.chip, w.sub]).toEqual(['ok', "Weapon: Sadist's Mercy", '◐ Community-tested', 'Flanged Mace (weapon set 2, the set Path of Building has active; Harbinger of Madness is switched on in both sets), quality 20%']);
    expect(w.rows).toEqual([{ label: 'Physical damage', value: '215–320' }, { label: 'Attacks per second', value: '1.86' }, { label: 'Critical hit chance', value: '10.48%' }]);
    expect(w.tiles.map((t) => [t.label, t.value])).toEqual([['Physical DPS', '497.6'], ['Elemental DPS', '0.0'], ['Total DPS', '497.6']]);
    expect([w.used, w.other, w.bonded.length, w.notCounted]).toEqual([3, 3, 2, []]);
    expect(w.note).toContain('3 lines used, 3 not about the weapon');
    expect(w.maths).toEqual([
      'Physical: 45–67 base, + 0–0 added, × (1 + 298%), × (1 + 20% quality) = 215–320',
      'Attacks a second: 1000 / 645 ms = 1.55, × (1 + 20%) = 1.86',
      'Critical hit chance: (5% + 5.48%) × (1 + 0%) = 10.48%',
      'Physical DPS: (215 + 320) / 2 × 1.86 = 497.6',
    ]);
  });
  it('lists the skills, the main one marked, empty names left out', () => {
    expect(v.skills.map((s) => [s.name, s.main])).toEqual([['Harbinger of Madness', true], ['Raise Shield', false]]);
  });
});

describe('O3 Cabrakankan and Cahon', () => {
  it("shows Path of Building's numbers with a maths check that adds up", () => {
    const v = view(CABRA);
    expect(v.main.tiles).toEqual([
      { label: 'Combined DPS', value: '28,868', sub: 'hits and damage over time' }, { label: 'Hit DPS', value: '28,868', sub: '5,551 × 5.20 a second' },
      { label: 'Over time', value: '0.6', sub: 'Ignite' }, { label: 'Critical hit', value: '12.4%', sub: '× 2.10 damage' },
    ]);
    expect(v.main.checks.map((c) => c.ok)).toEqual([true, true]);
    expect(v.main.checks[0].text).toBe('Average damage × speed: 5,551.5 × 5.20 = 28,867.6; Path of Building says 28,867.6 for the hits');
    expect(v.weapon.rows.map((r) => [r.label, r.value])).toEqual([['Physical damage', '293–491'], ['Cold damage', '33–57'], ['Attacks per second', '1.25'], ['Critical hit chance', '8.00%']]);
    expect(v.weapon.tiles.map((t) => t.value)).toEqual(['490.0', '56.3', '546.3']);
    expect(v.weapon.notCounted).toEqual(['Leeches 7.18% of Physical Damage as Mana']);
  });
  it('flags a number that does not add up', () => {
    const bad = view({ ...CABRA, stats: { ...CABRA.stats, TotalDPS: 20000 } });
    expect(bad.main.checks[0].ok).toBe(false);
  });
  it('Cahon: no weapon, and the cooldown is part of the reason', () => {
    const v = view(CAHON);
    expect(v.main.reason).toBe('Path of Building did not work out DPS for Unbound Avatar. It exported 0 per second. Its cooldown is 12 seconds. To see DPS here, pick a damaging skill as the main skill in Path of Building (Skills tab), then export again.');
    expect([v.weapon.kind, v.weapon.tiles]).toEqual(['none', []]);
  });
});

describe('O3 "not worked out" instead of a made-up number', () => {
  const kinds = (o: Offence, ...a: [ReturnType<typeof index>?, typeof bases?, (typeof pack | null)?]) => view(o, ...a).weapon;
  it('the game data is missing, or too old to have weapon numbers', () => {
    expect(kinds(ROLOW, null, []).kind).toBe('no-game-data');
    expect(kinds(ROLOW, index(405), []).kind).toBe('no-game-data');
    const old = kinds(ROLOW, index());
    expect([old.kind, old.tiles, old.rows]).toEqual(['old-game-data', [], []]);
    expect(old.reason).toContain('node scripts\\fetch-game-data.mjs');
  });
  it('the base is unknown, ambiguous, not an attack weapon, or the rules are missing', () => {
    const w = (base: string): Offence => ({ ...ROLOW, weapon: { ...ROLOW.weapon!, base } });
    expect(kinds(w('Nope Mace')).kind).toBe('unknown-base');
    expect(kinds(w('Golden Blade')).kind).toBe('ambiguous-base');
    expect(kinds(w('Plain Wand')).kind).toBe('not-attack');
    const none = kinds(ROLOW, index(405), bases, null);
    expect([none.kind, none.tiles, none.chip]).toEqual(['no-rules', [], null]);
  });
  it('a build imported before 0.21.0 asks for a new import, and nothing is made up', () => {
    const v = view(undefined);
    expect([v.main.status, v.weapon.kind, v.skills]).toEqual(['no-data', 'no-data', []]);
    expect(v.main.reason).toContain('Import it again');
  });
});

describe('O3 Dashboard text', () => {
  const ch = (stats: Record<string, number>) => ({ stats, className: 'Warrior', ascendancy: 'Titan', level: 80, importedAt: '2026-12-10', source: 's', schema: 1 }) as unknown as Character;
  it('says not worked out where Path of Building exported 0, and keeps real numbers', () => {
    expect(statValue(ch(ROLOW.stats), 'Damage (DPS)')).toBe('Not worked out');
    expect(statValue(ch(CABRA.stats), 'Damage (DPS)')).toBe('28,868');
    expect(statValue(ch({ TotalDPS: 0, CombinedDPS: 1500.4 }), 'Damage (DPS)')).toBe('1,500');
    expect([statValue(ch({ Life: 100 }), 'Damage (DPS)'), statValue(null, 'Damage (DPS)')]).toEqual(['--', '--']);
  });
  it('the Dashboard shows it in the Damage row', () => {
    const html = renderToStaticMarkup(createElement(Dashboard, { onNavigate: () => undefined, character: ch(ROLOW.stats) }));
    expect(html).toContain('Not worked out');
    expect(html).not.toMatch(/Damage \(DPS\)<\/span><span>0<\/span>/);
  });
});
