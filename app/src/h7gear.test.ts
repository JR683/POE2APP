// H7: Weakest Gear Slots covers weapons, off-hand, flasks, charms and jewels, and never judges a unique like a rare.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import type { GearItem } from './gear';
import { RecommendationsView } from './RecommendationsPage';
import type { RecCharacter } from './recommendations';
import { gearTip, stageFor } from './recAdvice';
import { uniquesKept, weakestGear } from './recommendations';

const item = (slot: string, name: string, rarity: string, lines: string[]): GearItem => ({ slot, name, base: name + ' Base', rarity, quality: 0, itemLevel: 80, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: lines.map((text) => ({ text, kind: 'explicit' })) });
const GEAR = [
  item('Body Armour', 'Bramblejack', 'UNIQUE', ['Reflects 50 Physical Damage to Melee Attackers']),
  item('Helmet', 'Bare Helm', 'RARE', ['+12 to Dexterity']),
  item('Weapon 1', 'Dull Axe', 'RARE', ['+10 to Strength', '+5% to Fire Resistance']),
  item('Weapon 2', 'Plain Shield', 'MAGIC', ['+40 to maximum Life']),
  item('Weapon 1 Swap', 'Spare Wand', 'NORMAL', []),
  item('Flask 1', 'Life Flask', 'NORMAL', []),
  item('Flask 2', 'Mana Flask', 'MAGIC', ['25% increased Recovery rate']),
  item('Charm 1', 'Thawing Charm', 'NORMAL', []),
  item('Jewel socket', 'Ruby', 'MAGIC', ['8% increased Fire Damage']),
  item('Jewel socket', 'Emerald', 'RARE', ['8% increased Attack Speed', '+12 to Dexterity', '5% increased maximum Life']),
  item('Amulet', 'Choir of the Storm', 'UNIQUE', ['Lightning lines']),
];

describe('H7 weakest gear across all slots', () => {
  it('judges the main weapons, flasks, charms and jewels, and skips uniques and the swap set', () => {
    const w = weakestGear(GEAR);
    expect(w.map((x) => x.slot)).toEqual(['Helmet', 'Weapon 1', 'Flask 1', 'Charm 1', 'Jewel socket']);
    expect(w[1]).toMatchObject({ item: 'Dull Axe', priority: 'medium', reasons: ['no damage, speed or skill level lines'] });
    expect(w.find((x) => x.slot === 'Flask 1')).toMatchObject({ priority: 'low', reasons: ['a normal flask with no extra effect'] });
    expect(w.find((x) => x.slot === 'Charm 1')?.reasons).toEqual(['a normal charm with no extra effect']);
    expect(w.find((x) => x.slot === 'Jewel socket')).toMatchObject({ item: 'Ruby', reasons: ['only 1 line(s)'] });
    expect(w.some((x) => x.item === 'Bramblejack' || x.item === 'Choir of the Storm')).toBe(false);
  });
  it('an off-hand counts defence lines; a white weapon with no lines is flagged', () => {
    expect(weakestGear([item('Weapon 2', 'Bare Buckler', 'RARE', ['+10 to Strength'])])[0].reasons).toEqual(['no damage, defence or resistance lines']);
    expect(weakestGear([item('Weapon 1', 'Plain Bow', 'NORMAL', [])])[0]).toMatchObject({ score: 3, priority: 'medium', reasons: ['no damage, speed or skill level lines', 'a normal (white) item'] });
    expect(weakestGear([item('Weapon 1', 'Good Bow', 'RARE', ['Adds 10 to 20 Physical Damage'])])).toEqual([]);
  });
  it('lists the uniques it did not judge', () => {
    expect(uniquesKept(GEAR)).toEqual([{ slot: 'Body Armour', item: 'Bramblejack' }, { slot: 'Amulet', item: 'Choir of the Storm' }]);
    expect(uniquesKept(undefined)).toEqual([]);
  });
  it('gives slot advice for weapons, off-hands, flasks and jewels', () => {
    const st = stageFor(40);
    const tip = (slot: string, it: string) => gearTip({ slot, item: it, score: 2, reasons: ['x'], priority: 'medium' }, st);
    expect(tip('Weapon 1', 'Dull Axe').how[0]).toBe('Replace Dull Axe with a weapon that has damage, speed or + skill level lines for your skill.');
    expect(tip('Weapon 2', 'Bare Buckler').why).toContain('shield, focus, quiver or second weapon');
    expect(tip('Flask 1', 'Life Flask').how[0]).toContain('Transmutation Orb');
    expect(tip('Jewel socket', 'Ruby').why).toContain('costs a passive point');
  });
  it('the Recommendations tab names the uniques it did not judge', () => {
    const c = { ...(rolow as unknown as RecCharacter), level: 80, gear: GEAR };
    const h = renderToStaticMarkup(createElement(RecommendationsView, { character: c, pack: loadPack(JSON.parse(raw10)), set: null, advice: null, pick: null, query: '', onPick: () => undefined, onQuery: () => undefined }));
    expect(h).toContain('Uniques are not judged like rares, because each is worn for its own effect: Bramblejack (Body Armour), Choir of the Storm (Amulet).');
    expect(h).toContain('Dull Axe');
  });
});
