import { describe, expect, it } from 'vitest';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import type { ActiveEntry, GemData, GemSkillData, SupportEntry } from '../gemDataLib';
import { rulesFor } from '../gemRulesLib';
import type { GemRules } from '../gemRulesLib';
import type { GemSet } from './gemLoader';
import { mainSkillUse } from './skillMaths';
import type { Offence } from './skills';
import { buildSupportsView } from './supportsView';

const lv = (at20: number): number[] => Array.from({ length: 20 }, (_, i) => (i === 19 ? at20 : i + 1));
const NOVA: ActiveEntry = { effect: 'IceNovaPlayer', name: 'Ice Nova', types: ['Spell', 'Damage', 'Area', 'Cold', 'Cascadable'], castTime: 1, levels: {},
  sets: [{ label: 'Ice Nova', flags: ['is_area_damage', 'spell', 'area'], stats: [{ stat: 'spell_minimum_base_cold_damage', values: lv(131) }, { stat: 'spell_maximum_base_cold_damage', values: lv(196) }] }] };
const STRIKE: ActiveEntry = { effect: 'StrikePlayer', name: 'Strike', types: ['Attack', 'Melee'], castTime: null, levels: {}, sets: [{ label: 'S', flags: ['attack'], stats: [] }] };
const sup = (name: string, requires: string[], stats: [string, number][], flags: string[] = []): SupportEntry => ({ effect: name.replace(/ /g, '') + 'Player', name, family: name, requires, excludes: [], adds: [], stats: stats.map(([stat, values]) => ({ stat, values })), flags });
const SUPPORTS = [
  sup('Spell Cascade', ['Cascadable'], [['support_spell_cascade_number_of_cascades_per_side', 1], ['support_spell_cascade_area_of_effect_+%_final', -20], ['support_spell_cascade_damage_+%_final', -30]]),
  sup('Controlled Destruction', ['Damage', 'Spell', 'AND'], [['support_controlled_destruction_spell_damage_+%_final', 25]], ['global_cannot_crit']),
  sup('Rapid Casting I', ['Spell'], [['base_cast_speed_+%', 15]]),
  sup('Magnified Area I', ['Area'], [['base_skill_area_of_effect_+%', 30]]),
  sup('Deep Freeze', ['Damage'], [['freeze_build_up_+%', 50]]),
  sup('Chain I', ['Chains', 'Projectile'], [['number_of_chains', 1]]),
];
const STAMP = { schema: 1 as const, source: 's', commit: 'abcdef123456', gemsCommit: 'g', dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f' };
const gemRow = (name: string, effect: string, support: boolean) => ({ id: 'Metadata/Items/Gems/' + effect, name, effect, support, gemType: support ? 'Support' : 'Spell', tags: [], tier: 1, req: [0, 0, 0] as [number, number, number], maxLevel: 20, weapons: [] });
const GEMS: GemData = { ...STAMP, counts: { gems: 8, supports: 6, skills: 2 }, prints: {}, supports: SUPPORTS,
  gems: [gemRow('Ice Nova', 'IceNovaPlayer', false), gemRow('Strike', 'StrikePlayer', false), ...SUPPORTS.map((s) => gemRow(s.name, s.effect, true))] };
const SKILLS: GemSkillData = { ...STAMP, skills: [NOVA, STRIKE] };
const SET: GemSet = { gems: GEMS, skills: SKILLS, rules: rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10'), verified: [], errors: [] };
const char = (name: string, supports: string[], ids: string[] = []): Offence => ({ main: 1, weaponSet: 1, weapon: null, offhand: null, stats: {},
  groups: [{ name, level: 20, supports, supportIds: ids, supportLevels: supports.map(() => 1), enabled: true, set1: true, set2: true, slot: null, source: null }] });
const MOCK = char('Ice Nova', ['Spell Cascade', 'Controlled Destruction', 'Rapid Casting I', 'Magnified Area I', 'Deep Freeze']);

describe('main skill through the use model (O6d)', () => {
  it('finds the skill and its supports by gem id, then by name, and works the mockup example out', () => {
    const u = mainSkillUse(MOCK, SET);
    expect(u.status).toBe('ok');
    expect(u.supports.map((s) => s.support.name)).toEqual(['Spell Cascade', 'Controlled Destruction', 'Rapid Casting I', 'Magnified Area I', 'Deep Freeze']);
    expect(u.result?.perHit).toBeCloseTo(143.0625);
    expect(u.steps.map((n) => Math.round(n * 100) / 100)).toEqual([114.45, 143.06, 143.06, 143.06, 143.06]);
    expect(u.result?.hitsPerUse).toEqual({ one: 1, pack: 9 });
    expect(u.result?.usesPerSecond).toBeCloseTo(1.15);
    expect(mainSkillUse(char('Ice Nova', ['Renamed'], ['Metadata/Items/Gems/SpellCascadePlayer']), SET).supports.map((s) => s.support.name)).toEqual(['Spell Cascade']);
  });
  it('says why when it cannot', () => {
    expect(mainSkillUse(MOCK, null).status).toBe('no-gem-data');
    expect(mainSkillUse(char('Nope', []), SET).status).toBe('not-found');
    expect(mainSkillUse(char('Strike', []), SET).status).toBe('attack');
    expect(mainSkillUse(undefined, SET).status).toBe('no-skill');
    expect(mainSkillUse(char('Ice Nova', ['Unknown Support']), SET).missing).toEqual(['Unknown Support']);
    expect(buildSupportsView(mainSkillUse(char('Strike', []), SET), SET).show).toBe(false);
  });
  it('pack size and all projectiles hit come from the card', () => {
    const u = mainSkillUse(char('Ice Nova', ['Spell Cascade']), SET, { pack: 5, allProjectilesHit: false });
    expect(u.result?.hitsPerUse).toEqual({ one: 1, pack: 15 });
  });
});

describe('supports card view (O6d, mockup O6-A)', () => {
  const v = buildSupportsView(mainSkillUse(MOCK, SET), SET);
  it('one ledger row per gem, with what was counted and the hit after it', () => {
    expect(v.title).toBe('Ice Nova worked out here');
    expect(v.phase).toBe('level 20 \u00b7 Path of Building not asked');
    expect(v.sub).toContain('Gem numbers: patch 0.5.5.10, commit abcdef1.');
    expect(v.chip).toBe('? Unverified');
    expect(v.rows.map((r) => [r.gem, r.hit, r.off])).toEqual([['Ice Nova', '163.5', false], ['Spell Cascade', '114.5', false], ['Controlled Destruction', '143.1', false], ['Rapid Casting I', '143.1 / hit', false], ['Magnified Area I', '\u2014', true], ['Deep Freeze', '\u2014', true]]);
    expect(v.rows.map((r) => r.fx.map((f) => f.text))).toEqual([
      ['cold 131\u2013196', 'avg 163.5'], ['+2 areas (one each side)', '\u221230% more damage'], ['+25% more spell damage', 'cannot crit'], ['+15% cast speed'], ['no damage effect'], ['not counted: freeze build up'],
    ]);
    expect(v.rows[3].sub).toBe('support, level 1 \u00b7 speed or hits only');
    expect(v.total).toBe('143.1');
  });
  it('four tiles: hit, hits per use, uses a second, damage a second for the chosen scenario', () => {
    expect(v.tiles.map((t) => [t.label, t.value, t.sub])).toEqual([
      ['Hit (average)', '143.1', '163.5 \u00d7 0.70 \u00d7 1.25'], ['Hits per use', '1 / 9', 'one enemy / pack of 3 per area'], ['Uses a second', '1.15', '1.00 cast \u00d7 (1 + 15%)'], ['Damage a second', '164.5', 'one enemy \u00b7 pack 1,481'],
    ]);
    const p = buildSupportsView(mainSkillUse(MOCK, SET), SET, 'pack');
    expect(p.tiles[3]).toEqual({ label: 'Damage a second', value: '1,481', sub: 'pack of 3 \u00b7 one enemy 164.5' });
  });
  it('lists what was not counted and shows the maths', () => {
    expect(v.notCounted).toBe('Deep Freeze (freeze build up) \u00b7 critical hits, passive tree and gear (see Where the damage comes from) \u00b7 enemy resistances');
    expect(v.maths).toEqual(['163.5 \u00d7 0.70 \u00d7 1.25 = 143.1', 'hits: one enemy 1; pack 9 (3 enemies in every area)', 'one enemy: 143.1 \u00d7 1 \u00d7 1.15 = 164.5', 'pack: 143.1 \u00d7 9 \u00d7 1.15 = 1,480.7']);
    const chain = buildSupportsView(mainSkillUse(char('Ice Nova', ['Chain I', 'Unknown']), SET), SET);
    expect(chain.rows.slice(1).map((r) => [r.gem, r.fx[0].text, r.off])).toEqual([['Chain I', 'does not fit this skill', true], ['Unknown', 'not in the gem data', true]]);
    expect(chain.notCounted).toContain('Chain I (does not fit this skill)');
  });
});
