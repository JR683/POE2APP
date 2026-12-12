// O9: the Main skill card when Path of Building exported 0 DPS: the app's own Hit, Rate and DPS with their source, or an honest reason.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from '../defence/pack';
import type { PackSet } from '../defence/packLoader';
import { OffenceBody } from '../OffenceView';
import { buildModPool, pickPool } from './modPool';
import { BASES, INDEX, OFFENCE, PACK, SET as ATK_SET, SKILL_DATA, WS } from './other.fixture';
import { C, MODS, NOVA, CASCADE, SET, TREE } from './sources.fixture';
import { appSummary } from './summary9';
import type { SummaryIn } from './summary9';
import type { Offence } from './skills';
import { DEFAULT_PACK, evaluate } from './useModel';
import { buildOffenceView, fmt } from './view';

const one = loadPack(JSON.parse(raw10));
const packs: PackSet = { packs: [{ id: one.id, file: one.id + '.json', label: '1.0 (current)', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const game = { bases: [], index: null, skills: null, gems: SET, tree: TREE, mods: MODS };
const withStats = (stats: Record<string, number>): Offence => ({ ...C.offence, stats });
const ZERO = { TotalDPS: 0, CombinedDPS: 0, FullDPS: 0, Speed: 0 };
const tab = (offence: Offence, g: object = game) => renderToStaticMarkup(createElement(OffenceBody, { character: { ...C, offence }, set: packs, game: g as never, initialMain: null }));
const input = (offence: Offence): SummaryIn => ({
  offence, set: SET, pool: buildModPool({ ...C, offence, weaponClass: null, dual: false }, TREE, MODS), ws: null, cls: null, skills: null, pack: one,
});
const main = (offence: Offence) => buildOffenceView({ offence }, [], null, one).main;

describe('O9 Main skill card when Path of Building exported 0 DPS', () => {
  it('keeps the Path of Building numbers when it worked the skill out', () => {
    const o = withStats({ TotalDPS: 5000, CombinedDPS: 5000, AverageDamage: 1000, Speed: 5 });
    expect(appSummary(main(o), input(o))).toBeNull();
    const h = tab(o);
    expect(h).toContain('Combined DPS');
    expect(h).toContain('5,000');
    expect(h).toContain('From Path of Building');
    expect(h).not.toContain('POE2APP estimate');
  });
  it('falls back to the app own Hit, Rate and DPS for a spell, with the source named', () => {
    const o = withStats(ZERO);
    const s = appSummary(main(o), input(o))!;
    expect(s.status).toBe('app');
    const pool = input(o).pool;
    const r = evaluate({ skill: NOVA, level: 20, supports: [{ support: CASCADE, level: 1 }], pool: pickPool(pool.lines, NOVA.types, 'spell', []) }, { pack: DEFAULT_PACK, allProjectilesHit: false }, SET.rules);
    expect(r.perSecond.one).toBeGreaterThan(0);
    expect(s.tiles.map((t) => t.label)).toEqual(['Hit (average)', 'Rate', 'DPS']);
    expect(s.tiles[2].value).toBe(fmt(r.perSecond.one, r.perSecond.one >= 100 ? 0 : 1));
    expect(s.tiles[1].value).toBe(fmt(r.usesPerSecond, 2));
    const h = tab(o);
    expect(h).toContain('Main skill: Ice Nova');
    expect(h).toContain('POE2APP estimate');
    expect(h).toContain('Path of Building exported 0 DPS for Ice Nova, so these numbers are POE2APP&#x27;s own estimate for Ice Nova');
    expect(h).toContain('<div class="k">DPS</div><div class="big">' + s.tiles[2].value + '</div>');
    expect(h).toContain('<div class="k">Rate</div><div class="big">' + s.tiles[1].value + '</div>');
    expect(h).toContain('<div class="k">Hit (average)</div><div class="big">' + s.tiles[0].value + '</div>');
    expect(h).not.toContain('did not work out DPS');
    expect(h).not.toContain('Nothing to add up');
    expect(h).not.toContain('so no skill can be worked out on it');
  });
  it('falls back to the app own numbers for a weapon attack too', () => {
    const o = { ...OFFENCE, stats: { TotalDPS: 0, CombinedDPS: 0 } } as unknown as Offence;
    const i: SummaryIn = { offence: o, set: ATK_SET, pool: buildModPool({ offence: o, weaponClass: 'One Hand Mace', dual: false } as never, null, null), ws: WS, cls: 'One Hand Mace', skills: SKILL_DATA, pack: PACK };
    const s = appSummary(buildOffenceView({ offence: o }, BASES, INDEX, PACK).main, i)!;
    expect(s.status).toBe('app');
    expect(s.skill).toBe('Forge Hammer');
    expect(s.tiles.map((t) => t.label)).toEqual(['Hit (average)', 'Rate', 'DPS']);
    const h = renderToStaticMarkup(createElement(OffenceBody, { character: { offence: o }, set: packs, game: { bases: BASES, index: INDEX, skills: SKILL_DATA, gems: ATK_SET }, initialMain: null }));
    expect(h).toContain('Main skill: Forge Hammer');
    expect(h).toContain('POE2APP estimate');
    expect(h).toContain('<div class="k">DPS</div><div class="big">' + s.tiles[2].value + '</div>');
    expect(h).not.toContain('did not work out DPS');
  });
  it('says honestly why when the app cannot work the skill out either', () => {
    const o = withStats(ZERO);
    const h = tab(o, { bases: [], index: null, skills: null });
    expect(h).toContain('<b>Path of Building did not work out DPS for Ice Nova.</b>');
    expect(h).toContain('POE2APP could not work this skill out either: the gem and skill data is not loaded.');
    expect(h).not.toContain('POE2APP estimate');
    const odd = { ...o, groups: [{ ...o.groups[0], name: 'Mystery Skill' }] };
    const s = appSummary(main(odd), input(odd))!;
    expect(s.status).toBe('none');
    expect(s.reason).toBe('POE2APP could not work this skill out either: the gem data has no skill called Mystery Skill.');
    expect(tab(odd)).toContain('the gem data has no skill called Mystery Skill.');
  });
});
