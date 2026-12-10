import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DefenceVsCard from './DefenceVsCard';
import type { PackSet } from './defence/packLoader';
import { parseItem } from './itemParser';
import type { Character } from './pobImport';
import { FOCUS, QUIVER, SHIELD, archer, bases, cmp, pack, rolow } from './vsOffhand.fixture';
import { offhandTiles } from './vsOffhandCard';

const set: PackSet = { packs: [{ id: pack.id, file: `${pack.id}.json`, label: '1.0', isDefault: true, patch: pack.patch, pack }], errors: [] };
const card = (t: string) => renderToStaticMarkup(createElement(DefenceVsCard, { item: parseItem(t, bases), bases, character: rolow as unknown as Character, set }));

describe('VS3 off hand card', () => {
  it('shows block, the pool that moves most and the skills of the slot for a shield and a focus', () => {
    const t = offhandTiles(cmp(SHIELD).options[0]);
    expect(t.map((x) => x.label)).toEqual(['Block chance', 'Life', 'Skills from this slot']);
    expect([t[0].value, t[0].was, t[0].delta, t[2].value, t[2].was, t[2].delta]).toEqual(['30%', '28%', '+2%', 'Raise Shield', 'Raise Shield, Soaring Midnight', '-1 skill']);
    const f = offhandTiles(cmp(FOCUS).options[0]);
    expect(f.map((x) => [x.label, x.value])).toEqual([['Block chance', '0%'], ['Energy shield', '1,401'], ['Skills from this slot', 'none']]);
  });
  it('adds the bow damage tile for a quiver on a bow build, without a block tile', () => {
    const t = offhandTiles(cmp(QUIVER, archer).options[0]);
    expect(t.map((x) => x.label)).toEqual(['Life', 'Cold resistance', 'Bow damage a second']);
    expect(t[2].up).toBe(true);
  });
  it('renders the shield card with the off hand sentence, three tiles and the off hand hint', () => {
    const h = card(SHIELD);
    expect(h).toContain('If this shield replaces <b>Nightfall</b> (Runemastered Glacial Fortress) in your off hand, weapon set 2.');
    expect(h.match(/class="tile"/g)).toHaveLength(3);
    expect(h).toContain('Skills from this slot');
    expect(h).toContain('New for the off hand');
    expect(h).not.toContain('//');
  });
  it('says the focus shares the off hand, and the quiver needs a bow', () => {
    expect(card(FOCUS)).toContain('A focus and a shield share the off hand.');
    const q = card(QUIVER);
    expect(q).toContain('verdict-cannot');
    expect(q).toContain('Your main weapon is not a bow');
  });
});
