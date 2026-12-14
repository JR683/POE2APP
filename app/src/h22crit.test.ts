// H2-2: critical hits for spells (the spell's own base crit chance, tree and gear crit lines, crit supports) and the crit lines of the passive tree.
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import tableRaw from '../../data/gems/mod-lines.json?raw';
import { loadPack } from './defence/pack';
import type { ActiveEntry, SupportEntry } from './gemDataLib';
import type { GemRule } from './gemRulesLib';
import { classifyLine, parseModTable } from './modLinesLib';
import type { ModTable } from './modLinesLib';
import type { GemSet } from './offence/gemLoader';
import { buildModPool, pickPool } from './offence/modPool';
import type { PoolLine } from './offence/modPool';
import type { Offence } from './offence/skills';
import { C, MODS, NOVA, SET, TREE } from './offence/sources.fixture';
import { appSummary } from './offence/summary9';
import type { SupportUse } from './offence/supportMaths';
import { evaluate } from './offence/useModel';
import { buildOffenceView } from './offence/view';

const T = parseModTable(JSON.parse(tableRaw)) as ModTable;
const RULES = (JSON.parse(rulesRaw) as { rules: GemRule[] }).rules;
const ONE = loadPack(JSON.parse(raw10));
const line = (text: string): PoolLine => ({ ...classifyLine(text, T), source: 'tree', from: 'Test' });
const SPELL: ActiveEntry = {
  effect: 'S', name: 'S', types: ['Spell', 'Hit', 'Projectile'], castTime: 1, levels: { critChance: 7 },
  sets: [{ label: 'S', flags: [], stats: [{ stat: 'spell_minimum_base_fire_damage', values: 100 }, { stat: 'spell_maximum_base_fire_damage', values: 100 }] }],
};
const sup = (name: string, stats: Record<string, number>): SupportUse => ({
  support: { effect: name, name, family: name, requires: [], excludes: [], adds: [], flags: [], stats: Object.entries(stats).map(([stat, values]) => ({ stat, values })) } as SupportEntry,
  level: 1,
});
const run = (lines: string[], critBase?: number, supports: SupportUse[] = [], ticked: string[] = []) =>
  evaluate({ skill: SPELL, level: 1, supports, pool: pickPool(lines.map(line), SPELL.types, 'spell', ticked) }, { pack: 3, allProjectilesHit: false, ...(critBase === undefined ? {} : { critBase }) }, RULES);

describe('H2-2: critical hits for spells', () => {
  it('uses the spell base crit chance and the base bonus from the rules', () => {
    expect([run([]).crit, run([]).perHit]).toEqual([undefined, 100]);
    const r = run([], 100);
    expect([r.crit!.chance, r.crit!.bonus]).toEqual([7, 100]);
    expect(r.perHit).toBeCloseTo(107, 9);
  });
  it('counts the spell crit lines of the tree and gear, not the attack ones', () => {
    const r = run(['50% increased Critical Hit Chance for Spells', '40% increased Critical Spell Damage Bonus', '+20% to Critical Damage Bonus'], 100);
    expect([r.crit!.chance, Number(r.crit!.bonus.toFixed(6))]).toEqual([10.5, 168]);
    expect(r.perHit).toBeCloseTo(100 * (1 + 0.105 * 1.68), 6);
    expect(run(['30% increased Critical Damage Bonus for Attack Damage'], 100).crit!.bonus).toBe(100);
  });
  it('counts crit supports, and a cannot crit support turns crits off', () => {
    expect(run([], 100, [sup('Pin', { 'support_pinpoint_critical_strike_chance_+%_final': 50 })]).crit!.chance).toBe(10.5);
    const nc = run([], 100, [sup('NC', { global_cannot_crit: 1 })]);
    expect([nc.crit!.never, nc.perHit]).toEqual([true, 100]);
  });
  it('reads the crit lines of the passive tree', () => {
    const c = (s: string) => {
      const r = classifyLine(s, T);
      return [r.status, r.mod?.kind, r.mod?.needs ?? r.why ?? '', r.condition ?? ''];
    };
    expect(c('Skills used while Readied have 20% increased Critical Damage Bonus')).toEqual(['condition', 'critBonus', '', 'Readied']);
    expect(c('Projectiles have 30% increased Critical Damage Bonus against Enemies within 2m')).toEqual(['condition', 'critBonus', 'Projectile', 'Enemy close by']);
    expect(c('Projectiles have 30% increased Critical Damage Bonus against Enemies further than 6m')[3]).toBe('Enemy far away');
    expect(c('Invocation Spells have 25% increased Critical Damage Bonus')).toEqual(['condition', 'critBonus', 'Invokable', 'Invocated']);
    expect(c('Archon Buffs also grant 20% increased Critical Damage Bonus')[3]).toBe('Archon buff');
    expect(c('+15% to Critical Damage Bonus with Two Handed Melee Weapons')).toEqual(['condition', 'critAdd', '', 'with Two Handed Melee Weapons']);
    for (const s of ['20% increased Magnitude of Bleeding you inflict with Critical Hits', 'Critical Hits Break 25% increased Armour', '10% chance to Gain Arcane Surge when you deal a Critical Hit', 'Trigger Elemental Storm on Critical Hit with Spells']) expect(c(s)[0]).toBe('other');
    for (const s of ['Enemies you Mark cannot deal Critical Hits', 'Enemy Critical Hit Chance against you is Unlucky']) expect(c(s)).toEqual(['other', undefined, 'belongs to Defence', '']);
  });
  it('a Readied line counts only when ticked', () => {
    const l = 'Skills used while Readied have 50% increased Critical Damage Bonus';
    expect([run([l], 100).crit!.bonus, run([l], 100, [], [l]).crit!.bonus]).toEqual([100, 150]);
  });
  it('the top card for a spell shows its crits when the rules give the base bonus', () => {
    const o: Offence = { ...C.offence, stats: { TotalDPS: 0, CombinedDPS: 0, FullDPS: 0, Speed: 0 } };
    const set: GemSet = { ...SET, skills: { ...SET.skills!, skills: [{ ...NOVA, levels: { critChance: 7 } }] } };
    const sum = (pack: typeof ONE | null) => appSummary(buildOffenceView({ offence: o }, [], null, pack).main, { offence: o, set, pool: buildModPool({ ...C, offence: o, weaponClass: null, dual: false }, TREE, MODS), ws: null, cls: null, skills: null, pack })!;
    const on = sum(ONE);
    expect(on.tiles[2].sub).toMatch(/^one enemy, with [0-9.]+% crits$/);
    expect(on.maths.some((m) => m.startsWith('Crit: '))).toBe(true);
    expect(on.note).toContain('and critical hits. Not counted: conditions');
    const off = sum(null);
    expect(off.tiles[2].sub).toBe('one enemy, before critical hits');
    expect(off.note).toContain('Not counted: critical hits');
  });
});
