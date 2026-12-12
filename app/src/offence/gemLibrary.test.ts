// G1a: the data behind the Skill & Supports browser in the Build Planner (mockups GEMS-G-A and GEMS-G-C): list, filters, details, fit.
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import type { ActiveEntry, GemData, GemEntry, SupportEntry } from '../gemDataLib';
import { rulesFor } from '../gemRulesLib';
import type { GemRules } from '../gemRulesLib';
import type { GemSet } from './gemLoader';
import { buildLibrary, colourOf, filterLibrary, fitWhy, gemDetail, supportsFor, tableLevels, tagChips, typesText } from './gemLibrary';

const lv = (from: number, step: number): number[] => Array.from({ length: 20 }, (_, i) => from + step * i);
const st = (stat: string, values: number | number[]) => ({ stat, values });
const skill = (name: string, types: string[], stats: ReturnType<typeof st>[] = []): ActiveEntry => ({ effect: name.replace(/\W/g, '') + 'Player', name, types, castTime: 1, levels: {}, sets: [{ label: name, flags: [], stats }] });
const sup = (name: string, requires: string[], excludes: string[] = [], stats: ReturnType<typeof st>[] = []): SupportEntry => ({ effect: 'Support' + name.replace(/\W/g, '') + 'Player', name, family: name, requires, excludes, adds: [], stats, flags: [] });
const gem = (e: { effect: string; name: string }, support: boolean, tags: string[], req: [number, number, number]): GemEntry => ({ id: 'G/' + e.name, name: e.name, effect: e.effect, support, gemType: '', tags, tier: 1, req, maxLevel: support ? 1 : 20, weapons: [] });

const NOVA = skill('Ice Nova', ['Spell', 'Area', 'Cold', 'Cascadable'], [st('spell_minimum_base_cold_damage', lv(6, 2)), st('spell_maximum_base_cold_damage', lv(8, 3)), st('active_skill_base_area_of_effect_radius', 20), st('freeze_multiplier_+%', 50)]);
const BOMB = skill('Frost Bomb', ['Spell', 'Area', 'Cold', 'Duration']);
const BOLT = skill('Spark', ['Spell', 'Projectile', 'Lightning']);
const SLAM = skill('Boneshatter', ['Attack', 'Melee', 'Slam', 'Physical']);
const CASCADE = sup('Spell Cascade', ['Cascadable'], [], [st('support_spell_cascade_damage_+%_final', -30)]);
const CHAIN = sup('Chain I', ['Projectile', 'Chains']);
const FORK = sup('Fork', ['Projectile']);
const ECHO = sup('Spell Echo', ['Spell'], ['Triggered', 'Channel', 'OR']);
const RAPID = sup('Rapid Casting I', ['Spell']);
const ALL = [NOVA, BOMB, BOLT, SLAM];
const SUPS = [CASCADE, CHAIN, FORK, ECHO, RAPID];
const TAGS: Record<string, string[]> = { 'Ice Nova': ['intelligence', 'grants_active_skill', 'spell', 'area', 'cold', 'nova'], 'Frost Bomb': ['intelligence', 'spell', 'area', 'cold', 'duration'], Spark: ['intelligence', 'spell', 'projectile', 'lightning'], Boneshatter: ['strength', 'attack', 'melee', 'slam', 'physical'] };
const REQ: Record<string, [number, number, number]> = { 'Ice Nova': [0, 0, 100], 'Frost Bomb': [0, 0, 100], Spark: [0, 0, 100], Boneshatter: [100, 0, 0] };
const STAMP = { schema: 1 as const, source: 's', commit: null, gemsCommit: null, dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f' };
const gems = [...ALL.map((s) => gem(s, false, TAGS[s.name], REQ[s.name])), ...SUPS.map((s) => gem(s, true, ['support', 'spell'], [0, 0, 100]))];
const DATA: GemData = { ...STAMP, counts: { gems: gems.length, supports: SUPS.length, skills: ALL.length }, prints: {}, supports: SUPS, gems };
const SET: GemSet = { gems: DATA, skills: { ...STAMP, skills: ALL }, rules: rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10'), verified: [], errors: [] };
const lib = buildLibrary(SET);

describe('G1a the gem list', () => {
  it('lists every gem, skills first, with its colour and tags in words', () => {
    expect([lib.skills, lib.supports, lib.patch]).toEqual([4, 5, '0.5.5.10']);
    expect(lib.rows.slice(0, 4).map((r) => r.name)).toEqual(['Boneshatter', 'Frost Bomb', 'Ice Nova', 'Spark']);
    const nova = lib.rows.find((r) => r.name === 'Ice Nova')!;
    expect([nova.kind, nova.colour, nova.tags, nova.sub]).toEqual(['skill', 'int', ['Spell', 'AoE', 'Cold', 'Nova'], 'Spell \u00b7 AoE \u00b7 Cold \u00b7 Nova']);
    expect([colourOf([100, 0, 0]), colourOf([0, 60, 40]), colourOf([0, 0, 0])]).toEqual(['str', 'dex', 'white']);
    expect(buildLibrary(null)).toEqual({ rows: [], skills: 0, supports: 0, patch: null });
  });
  it('filters by search text, type and every picked tag, with the count line', () => {
    expect(filterLibrary(lib, { kind: 'skill', tags: ['Cold'] }).rows.map((r) => r.name)).toEqual(['Frost Bomb', 'Ice Nova']);
    expect(filterLibrary(lib, { kind: 'skill', tags: ['Cold'] }).count).toBe('2 of 4 skills \u00b7 data 0.5.5.10');
    expect(filterLibrary(lib, { kind: 'skill', tags: ['Cold', 'AoE', 'Duration'] }).rows.map((r) => r.name)).toEqual(['Frost Bomb']);
    expect(filterLibrary(lib, { query: 'nova' }).rows.map((r) => r.name)).toEqual(['Ice Nova']);
    expect(filterLibrary(lib, { query: 'LIGHTNING' }).rows.map((r) => r.name)).toEqual(['Spark']);
    expect(filterLibrary(lib, { kind: 'support', query: 'chain' }).count).toBe('1 of 5 supports \u00b7 data 0.5.5.10');
    expect(filterLibrary(lib).total).toBe(9);
  });
  it('gives the tag chips of one type, the most used first', () => {
    expect(tagChips(lib, 'skill').slice(0, 3)).toEqual([{ tag: 'Spell', count: 3 }, { tag: 'AoE', count: 2 }, { tag: 'Cold', count: 2 }]);
  });
});

describe('G1a one gem', () => {
  it('a skill: types, colour, cast time, base damage by level and the other numbers', () => {
    const d = gemDetail(SET, 'G/Ice Nova');
    expect(d?.kind).toBe('skill');
    if (d?.kind !== 'skill') return;
    expect([d.attribute, d.line, d.castTime, d.damage]).toEqual(['Intelligence', 'Spell \u00b7 Area \u00b7 Cold \u00b7 Cascadable', 1, ['cold']]);
    expect(d.levels.map((l) => [l.level, l.min.cold, l.max.cold, l.average])).toEqual([[1, 6, 8, 7], [10, 24, 35, 29.5], [20, 44, 65, 54.5]]);
    expect(d.other).toEqual(['Base area of effect radius', 'Freeze multiplier']);
    expect(tableLevels(40)).toEqual([1, 10, 20, 40]);
    expect(tableLevels(1)).toEqual([1]);
  });
  it('a skill with no base damage has no level table', () => {
    const d = gemDetail(SET, 'G/Frost Bomb');
    expect(d?.kind === 'skill' ? [d.damage, d.levels] : null).toEqual([[], []]);
  });
  it('a support: what it does, what it needs and what it does not work with', () => {
    const d = gemDetail(SET, 'G/Spell Echo');
    expect(d?.kind).toBe('support');
    if (d?.kind !== 'support') return;
    expect([d.needs, d.notWith]).toEqual(['Spell', 'Triggered or Channel']);
    const c = gemDetail(SET, 'G/Spell Cascade');
    expect(c?.kind === 'support' ? [c.does, c.mark] : null).toEqual(['\u221230% more damage', 'counted']);
    expect(supportsFor(SET, 'Ice Nova').find((r) => r.name === 'Spell Cascade')?.does).toBe('\u221230% more damage');
    expect(gemDetail(SET, 'G/Nope')).toBeNull();
  });
});

describe('G1a supports that fit a skill', () => {
  it('fits first, then the others with the reason in words', () => {
    const rows = supportsFor(SET, 'Ice Nova');
    expect(rows.map((r) => [r.name, r.fits, r.why])).toEqual([
      ['Rapid Casting I', true, ''],
      ['Spell Cascade', true, ''],
      ['Spell Echo', true, ''],
      ['Chain I', false, 'needs Projectile or Chains'],
      ['Fork', false, 'needs Projectile'],
    ]);
    expect(rows[1].id).toBe('G/Spell Cascade');
  });
  it('an attack gets no spell supports, and an excluded type says so', () => {
    expect(supportsFor(SET, 'Boneshatter').filter((r) => r.fits)).toEqual([]);
    expect(fitWhy(ECHO, ['Spell', 'Channel'])).toBe('does not work with Triggered or Channel');
    expect(supportsFor(SET, 'Not a skill')).toEqual([]);
  });
  it('reads type lists written with AND, OR and NOT', () => {
    expect(typesText(['Attack', 'Projectile', 'AND'])).toBe('Attack and Projectile');
    expect(typesText(['Spell', 'Triggered', 'NOT', 'AND'])).toBe('Spell and not Triggered');
    expect(typesText(['CrossbowAmmoSkill'])).toBe('Crossbow Ammo Skill');
  });
});
