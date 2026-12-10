import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DefenceVsCard from './DefenceVsCard';
import type { PackSet } from './defence/packLoader';
import { GEAR_MAX_ITEMS } from './gear';
import { parseItem } from './itemParser';
import type { DefenceCharacter } from './itemVsDefence';
import type { Character } from './pobImport';
import { bases, cmp, pack, rolow, worn } from './vsOffhand.fixture';
import { isJewel, jewelBase } from './vsJewels';

const set: PackSet = { packs: [{ id: pack.id, file: `${pack.id}.json`, label: '1.0', isDefault: true, patch: pack.patch, pack }], errors: [] };
const JEWEL = 'Item Class: Jewels\nRarity: Rare\nGrim Eye\nSapphire\n--------\nItem Level: 80\n--------\n+14 to maximum Life\n+12% to Cold Resistance\n9% increased Armour\n';
const jeweller: DefenceCharacter = { ...rolow, gear: [...rolow.gear!, worn('Jewel socket', 'Brute Gem', 'Ruby', ['+10 to Strength', '+8% to Fire Resistance']), worn('Jewel socket', 'Iron Shard', 'Emerald', ['+20 to maximum Life'])] };
const card = (c: DefenceCharacter) => renderToStaticMarkup(createElement(DefenceVsCard, { item: parseItem(JEWEL, bases), bases, character: c as unknown as Character, set }));

describe('VS4 jewel socket picker', () => {
  it('knows a pasted jewel by its item class and gives it a stand-in base', () => {
    const j = parseItem(JEWEL, bases);
    expect([isJewel(j), jewelBase(j)?.itemClass, jewelBase(parseItem(JEWEL.replace('Jewels', 'Rings'), bases))]).toEqual([true, 'Jewel', undefined]);
    expect(GEAR_MAX_ITEMS).toBe(32);
  });
  it('offers each worn jewel and an empty socket, and an empty socket is best for a jewel that only adds', () => {
    const r = cmp(JEWEL, jeweller);
    expect(r.kind).toBe('ok');
    expect(r.options.map((o) => o.jewel?.label)).toEqual(['Jewel 1: Brute Gem', 'Jewel 2: Iron Shard', 'Empty socket']);
    expect([r.pick, r.options[2].worn, r.options[2].pools.life]).toEqual([2, null, [1889, 1903]]);
    expect(r.options[1].pools.life).toEqual([1889, 1883]);
    expect(cmp(JEWEL).options.map((o) => o.jewel?.label)).toEqual(['Empty socket']);
  });
  it('renders the socket chips with the empty socket marked best, and the jewel hint', () => {
    const h = card(jeweller);
    expect(h).toContain('Jewel 1: Brute Gem');
    expect(h).toMatch(/aria-pressed="true"[^>]*>Empty socket \(best\)/);
    expect(h).toContain('This jewel goes in an empty socket on your passive tree');
    expect(h).toContain('Not counted: radius effects of jewels');
    expect(h).not.toContain('//');
  });
});
