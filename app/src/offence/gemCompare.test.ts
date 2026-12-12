// G2a: the compare numbers for the Skill & Supports card (mockups GEMS-G-B and GEMS-G-C), worked out by the Offence use model.
import { describe, expect, it } from 'vitest';
import type { ActiveEntry, GemData, SupportEntry } from '../gemDataLib';
import { compareSetups, delta, deltaText, runSetup, supportGains } from './gemCompare';
import type { GemSet } from './gemLoader';
import { CASCADE, NOVA, SET } from './sources.fixture';

const sup = (name: string, requires: string[], stats: { stat: string; values: number }[]): SupportEntry => ({ effect: 'Support' + name.replace(/\W/g, '') + 'Player', name, family: name, requires, excludes: [], adds: [], flags: [], stats });
const ECHO = sup('Spell Echo', ['Cascadable'], [{ stat: 'support_spell_echo_number_of_echo_cascades', values: 1 }, { stat: 'support_multicast_cast_speed_+%_final', values: -30 }]);
const CD = sup('Controlled Destruction I', ['Spell'], [{ stat: 'support_controlled_destruction_spell_damage_+%_final', values: 25 }]);
const FORK = sup('Fork', ['Projectile'], []);
const SLAM: ActiveEntry = { effect: 'SlamPlayer', name: 'Slam', types: ['Attack', 'Area', 'Melee'], castTime: 1, levels: {}, sets: [{ label: 'Slam', flags: ['area'], stats: [] }] };
const row = (name: string, effect: string, support: boolean) => ({ id: 'G/' + effect, name, effect, support, gemType: '', tags: [], tier: 1, req: [0, 0, 100] as [number, number, number], maxLevel: 20, weapons: [] });
const supports = [CASCADE, ECHO, CD, FORK];
const gems: GemData = { ...SET.gems!, supports, gems: [row('Ice Nova', NOVA.effect, false), row('Slam', SLAM.effect, false), ...supports.map((s) => row(s.name, s.effect, true))] };
const G: GemSet = { ...SET, gems, skills: { ...SET.skills!, skills: [NOVA, SLAM] } };

describe('G2a compare numbers', () => {
  it('words a change like the mock', () => {
    expect(deltaText(delta(329, 164.5))).toBe('+100%');
    expect(deltaText(delta(987, 1481))).toBe('\u221233%');
    expect(deltaText(delta(5, 5))).toBe('no change');
    expect(deltaText(delta(5, 0))).toBe('\u2014');
  });
  it('runs one setup through the use model by gem names', () => {
    const r = runSetup(G, { skill: 'Ice Nova', level: 20, supports: ['Spell Cascade', 'Nope'] });
    expect(r.status).toBe('ok');
    expect(r.missing).toEqual(['Nope']);
    expect(r.result?.perHit).toBeCloseTo(114.45, 2);
    expect(r.result?.hitsPerUse).toEqual({ one: 1, pack: 9 });
    expect(runSetup(G, { skill: 'Slam', level: 1, supports: [] }).status).toBe('attack');
    expect(runSetup(G, { skill: 'Nothing', level: 1, supports: [] }).status).toBe('not-found');
    expect(runSetup(null, { skill: 'Ice Nova', level: 1, supports: [] }).status).toBe('no-gem-data');
  });
  it('compares setups against the first, one enemy and a pack', () => {
    const v = compareSetups(G, [{ skill: 'Ice Nova', level: 20, supports: ['Spell Cascade'] }, { label: 'Swap Cascade for Echo', skill: 'Ice Nova', level: 20, supports: ['Spell Echo'] }]);
    expect(v.setups[0].label).toBe('Your setup');
    expect(v.setups[0].rows.map((r) => r.value)).toEqual(['114.5', '1 / 9', '1.00', '114.5', '1,030']);
    expect(v.setups[1].rows.map((r) => r.value)).toEqual(['163.5', '2 / 6', '0.70', '228.9', '687']);
    expect(v.setups[1].change).toBe('On one enemy 228.9 against 114.5: +100%. On a pack 687 against 1,030: \u221233%.');
    expect(v.setups[0].change).toBe('');
    expect(v.assumes).toContain('pack = 3 enemies');
  });
  it('says why a setup has no numbers, and what was left out', () => {
    const v = compareSetups(G, [{ skill: 'Ice Nova', level: 20, supports: ['Fork'] }, { skill: 'Slam', level: 1, supports: [] }]);
    expect(v.setups[0].note).toBe('Does not fit, so not counted: Fork.');
    expect(v.setups[1].note).toContain('Attacks need your weapon');
    expect(v.setups[1].one).toBeNull();
  });
  it('gives each support its change on one enemy and a pack, fits first', () => {
    const g = supportGains(G, 'Ice Nova', 20);
    expect(g.map((x) => x.name)).toEqual(['Controlled Destruction I', 'Spell Cascade', 'Spell Echo', 'Fork']);
    expect([g[0].one, g[0].pack]).toEqual(['+25%', '+25%']);
    expect([g[1].one, g[1].pack]).toEqual(['\u221230%', '+110%']);
    expect([g[2].one, g[2].pack]).toEqual(['+40%', '+40%']);
    expect(g[3]).toMatchObject({ fits: false, why: 'needs Projectile', one: '\u2014', oneDelta: null });
    expect(supportGains(G, 'Ice Nova', 20, ['Spell Cascade']).find((x) => x.name === 'Spell Cascade')?.one).toBe('\u2014');
  });
});
