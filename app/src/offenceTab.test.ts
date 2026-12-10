import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import css from './styles.css?raw';
import CharacterView from './CharacterView';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import { cleanDefence } from './defenceUi';
import { parseGameIndex, trimBases } from './gameDataLib';
import type { Offence } from './offence/skills';
import { OffenceBody } from './OffenceView';

const one = loadPack(JSON.parse(raw10));
const set: PackSet = { packs: [{ id: one.id, file: `${one.id}.json`, label: '1.0 (current)', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const entry = (name: string, itemClass: string, p: Record<string, unknown>) => [name, { domain: 'item', release_state: 'released', name, item_class: itemClass, properties: p }] as const;
const bases = trimBases(Object.fromEntries([
  entry('Flanged Mace', 'One Hand Mace', { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 }),
  entry('Wildwood Talisman', 'Talisman', { attack_time: 800, critical_strike_chance: 800, physical_damage_min: 67, physical_damage_max: 112 }),
]));
const index = (weapons?: number) => parseGameIndex(JSON.stringify({ schema: 1, source: 's', fetchedAt: 't', dataPatch: '0.5.5.10', currentPatch: '0.5.5.10', counts: { bases: 2, ...(weapons === undefined ? {} : { weapons }) }, errors: [] }));
const g = (name: string, level: number, supports: string[]) => ({ name, level, supports, enabled: true, set1: true, set2: true, slot: null, source: null });
const ROLOW: Offence = {
  main: 1, weaponSet: 2, offhand: null, groups: [g('Harbinger of Madness', 18, ['Freeze', 'Heft']), g('Raise Shield', 1, [])],
  weapon: { slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, lines: ['Bonded: Adds 6 to 10 Physical Damage to Attacks', '298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'] },
  stats: { AverageHit: 1052.49, Speed: 0, CritMultiplier: 2, HitChance: 100, TotalDPS: 0, TotalDotDPS: 0, CombinedDPS: 0, FullDPS: 0 },
};
const CABRA: Offence = {
  main: 1, weaponSet: 2, offhand: null, groups: [g('Shred', 18, ['Rapid Attacks II'])],
  weapon: { slot: 'Weapon 1 Swap', name: 'Soul Chant', base: 'Wildwood Talisman', rarity: 'UNIQUE', quality: 20, lines: ['36% increased Physical Damage', '229% increased Physical Damage', 'Adds 33 to 57 Cold Damage'] },
  stats: { AverageDamage: 5551.457, Speed: 5.2, CritChance: 12.4344, CritMultiplier: 2.1, HitChance: 99, TotalDPS: 28867.577, TotalDotDPS: 0.566, IgniteDPS: 0.566, CombinedDPS: 28868.143, FullDPS: 0 },
};
const body = (o: Offence | null, i = index(405), packs: PackSet | null = set) =>
  renderToStaticMarkup(createElement(OffenceBody, { character: o ? { offence: o } : null, set: packs, game: { bases, index: i } }));

describe('O4 Offence tab', () => {
  it('draws option A for a skill Path of Building did not work out, with the weapon tooltip DPS', () => {
    const h = body(ROLOW);
    expect(h).toContain('Main skill: Harbinger of Madness');
    expect(h).toContain('From Path of Building');
    expect(h).toContain('<b>Path of Building did not work out DPS for Harbinger of Madness.</b>');
    expect(h).toContain('average hit is <b>1,052</b>.');
    expect(h).toContain('Weapon: Sadist&#x27;s Mercy');
    expect(h).toContain('◐ Community-tested');
    expect(h).toContain('215–320');
    expect(h).toContain('497.6');
    expect(h).toContain('<tr class="main">');
    expect(h).toContain('<small class="off-under">Freeze, Heft</small>');
    expect(h).toContain('<td class="off-sup"><small class="muted">Freeze, Heft</small></td>');
    expect(h).toContain('Not worked out yet');
    expect(h).not.toContain('>0<');
  });
  it('shows the four tiles and the maths check when Path of Building worked it out', () => {
    const h = body(CABRA);
    expect(h).toContain('Combined DPS');
    expect(h).toContain('28,868');
    expect(h).toContain('546.3');
    expect(h).toContain('Adds up');
  });
  it('says not worked out instead of a number when the game data or the character is missing', () => {
    expect(body(ROLOW, index())).toContain('Weapon DPS: not worked out.');
    expect(body(ROLOW, index())).not.toContain('497.6');
    expect(body(null)).toContain('Import your character on the Stats &amp; import tab first.');
    expect(body(ROLOW, index(405), null)).toContain('Loading the rule packs and game data');
  });
  it('adds the Offence tab, remembers it, and keeps the CSS for phone and the Dashboard values', () => {
    const h = renderToStaticMarkup(createElement(CharacterView, { character: null, onImport: () => undefined, onClear: () => undefined }));
    expect(h).toContain('>Offence</button>');
    expect(cleanDefence({ tab: 'offence' }).tab).toBe('offence');
    for (const s of ['.def .tiles.off-tiles', '.def .off-g td small.off-under', '.ratings.stats li { flex-wrap: wrap; row-gap: 0; }', '.ratings.stats li > span:last-child { margin-left: auto; text-align: right; }']) expect(css).toContain(s);
  });
});
