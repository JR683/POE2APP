// KI1: a main skill picked in the app (SK1b, for 1.0 gems Path of Building does not know) gets the full numbers on the Offence top
// card: the passive tree, gear lines and the off hand, like the damage cards below. It was skill and weapon only, about 1.5 times low.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import tableRaw from '../../../data/gems/mod-lines.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from '../defence/pack';
import type { PackSet } from '../defence/packLoader';
import type { GearItem } from '../gear';
import { parseModTable } from '../modLinesLib';
import { OffenceBody } from '../OffenceView';
import { buildAltView } from './altView';
import { buildModPool } from './modPool';
import { BASES, INDEX, OFFENCE, PACK, SET, SKILL_DATA, WS } from './other.fixture';
import type { Offence } from './skills';
import { appSummary, asAltItem } from './summary9';
import { buildOffenceView } from './view';

const one = loadPack(JSON.parse(raw10));
const packs: PackSet = { packs: [{ id: one.id, file: one.id + '.json', label: '1.0', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const MODS = parseModTable(JSON.parse(tableRaw))!;
const o = { ...OFFENCE, stats: {}, groups: OFFENCE.groups.map((g, i) => (i === OFFENCE.main - 1 ? { ...g, source: 'manual' } : g)) } as unknown as Offence;
const gear = [{ slot: 'Gloves', name: 'G', lines: [{ text: '50% increased Attack Damage', kind: 'explicit' }] }] as unknown as GearItem[];
const game = { bases: BASES, index: INDEX, skills: SKILL_DATA, gems: SET, mods: MODS };
const main = buildOffenceView({ offence: o }, BASES, INDEX, PACK).main;
const pool = buildModPool({ offence: o, gear, weaponClass: 'One Hand Mace', dual: false }, null, MODS);
const bare = buildModPool({ offence: o, weaponClass: 'One Hand Mace', dual: false }, null, MODS);
const own = (manual: boolean, p = pool) => appSummary({ ...main, name: 'Forge Hammer' }, { offence: o, set: SET, pool: p, ws: WS, cls: 'One Hand Mace', skills: SKILL_DATA, pack: PACK, manual });

describe('KI1: a skill picked in the app counts the passive tree, gear and off hand', () => {
  it('works the picked skill out with the full maths, named as picked in the app', () => {
    const s = own(true)!;
    expect(s.status).toBe('app');
    expect(s.skill).toBe('Forge Hammer');
    expect(s.note).toContain('You picked Forge Hammer in the app, so these numbers are');
    expect(s.note).toContain('passive tree and gear lines that apply');
  });
  it('the 50% increased Attack Damage on gear lifts the hit that skill and weapon only left out', () => {
    const alt = buildAltView({ ...main, status: 'not-worked-out' }, { offence: { ...o, main: 0 } }, BASES, INDEX, PACK, SKILL_DATA);
    const a = alt.items.find((i) => i.name === 'Forge Hammer')!;
    const s = own(true)!;
    const n = (t: string) => Number(t.replace(/,/g, ''));
    expect(n(s.tiles[0].value) / n(own(true, bare)!.tiles[0].value)).toBeCloseTo(1.5, 1);
    expect(n(s.tiles[0].value)).toBeGreaterThan(n(a.tiles[0].value));
    const b = asAltItem(a, s);
    expect(b.tiles).toEqual(s.tiles);
    expect([b.name, b.note, b.notCounted]).toEqual(['Forge Hammer', s.note, '']);
    expect(asAltItem(a, null)).toBe(a);
    expect(asAltItem(a, { ...s, status: 'none' })).toBe(a);
  });
  it('the Offence tab shows those numbers on the top card for the picked skill', () => {
    const h = renderToStaticMarkup(createElement(OffenceBody, { character: { offence: o, gear }, set: packs, game: game as never, initialMain: null }));
    const s = own(true)!;
    expect(h).toContain('Skill worked out here: Forge Hammer');
    expect(h).toContain('You picked Forge Hammer in the app');
    expect(h).toContain('<div class="k">Hit (average)</div><div class="big">' + s.tiles[0].value + '</div>');
    expect(h).not.toContain('The passive tree, gear bonuses, critical hits and the enemy are not counted');
  });
});
