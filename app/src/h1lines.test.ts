// H1-1: tree and gear lines for resistance penetration and damage gained as extra, counted through the same hit maths as the supports.
import { describe, expect, it } from 'vitest';
import tableRaw from '../../data/gems/mod-lines.json?raw';
import type { ActiveEntry } from './gemDataLib';
import { classifyLine, parseModTable } from './modLinesLib';
import type { ModTable } from './modLinesLib';
import { pickPool } from './offence/modPool';
import type { PoolLine } from './offence/modPool';
import { evaluate } from './offence/useModel';

const T = parseModTable(JSON.parse(tableRaw)) as ModTable;
const line = (text: string): PoolLine => ({ ...classifyLine(text, T), source: 'tree', from: 'Test' });
const spell = (fire: number, phys = 0): ActiveEntry => ({
  effect: 'S', name: 'S', types: ['Spell', 'Projectile'], castTime: 1, levels: {},
  sets: [{ label: 'S', flags: [], stats: [
    { stat: 'spell_minimum_base_fire_damage', values: fire }, { stat: 'spell_maximum_base_fire_damage', values: fire },
    { stat: 'spell_minimum_base_physical_damage', values: phys }, { stat: 'spell_maximum_base_physical_damage', values: phys },
  ] }],
});

describe('H1-1: penetration and gain as extra lines', () => {
  it('counts the tree and gear wordings with their damage types', () => {
    const c = (s: string) => classifyLine(s, T);
    expect([c('Damage Penetrates 6% Lightning Resistance').status, c('Damage Penetrates 6% Lightning Resistance').mod?.kind, c('Damage Penetrates 6% Lightning Resistance').mod?.types]).toEqual(['counted', 'pen', ['lightning']]);
    expect(c('Damage Penetrates 4% of Enemy Elemental Resistances').mod?.types).toEqual(['fire', 'cold', 'lightning']);
    expect(c('Damage Penetrates 10% Elemental Resistances').mod?.types).toEqual(['fire', 'cold', 'lightning']);
    expect(c('Attack Damage Penetrates 15% of Enemy Elemental Resistances').mod?.use).toBe('attack');
    expect([c('Gain 5% of Damage as Extra Fire Damage').status, c('Gain 5% of Damage as Extra Fire Damage').mod?.kind]).toEqual(['counted', 'gain']);
    expect(c('Gain 3% of Physical Damage as extra Chaos Damage').mod?.from).toEqual(['physical']);
    expect(c('Gain 12% of Physical Damage as Extra Fire Damage').mod?.from).toEqual(['physical']);
    expect(c('Gain 10% of Damage as Extra Physical Damage').mod?.types).toEqual(['physical']);
    expect(c('Attacks Gain 8% of Damage as Extra Cold Damage').mod?.use).toBe('attack');
    expect(c('Gain 6% of Damage as Extra Fire Damage with Spells').mod?.use).toBe('spell');
  });
  it('keeps conditions as ticks and leaves the random element out', () => {
    const r = classifyLine('Gain 8% of Damage as Extra Cold Damage while Shapeshifted', T);
    expect([r.status, r.condition, r.mod?.value]).toEqual(['condition', 'while Shapeshifted', 8]);
    expect(classifyLine('Damage Penetrates 12% of Enemy Elemental Resistances while Shapeshifted', T).status).toBe('condition');
    expect(classifyLine('Gain 8% of Damage as Extra Damage of a random Element while Shapeshifted', T).status).toBe('unknown');
  });
  it('sums penetration and gains in the pool', () => {
    const p = pickPool([line('Damage Penetrates 6% Fire Resistance'), line('Damage Penetrates 4% of Enemy Elemental Resistances'), line('Gain 5% of Damage as Extra Cold Damage')], ['Spell'], 'spell');
    expect(p.pen).toEqual({ fire: 10, cold: 4, lightning: 4 });
    expect(p.gain).toEqual([{ to: 'cold', pct: 5 }]);
    expect(pickPool([line('Attacks Gain 8% of Damage as Extra Cold Damage')], ['Spell'], 'spell').gain).toBeUndefined();
  });
  it('adds the gained damage to the hit and the penetration to the result', () => {
    const pool = pickPool([line('Gain 10% of Damage as Extra Cold Damage'), line('Damage Penetrates 6% Cold Resistance'), line('20% increased Cold Damage')], ['Spell'], 'spell');
    const r = evaluate({ skill: spell(100), level: 1, supports: [], pool });
    expect(r.hitByType.fire).toBeCloseTo(100);
    expect(r.hitByType.cold).toBeCloseTo(12);
    expect(r.perHit).toBeCloseTo(112);
    expect(r.pen).toEqual({ cold: 6 });
  });
  it('gains from the physical part only for a physical line', () => {
    const pool = pickPool([line('Gain 20% of Physical Damage as Extra Fire Damage')], ['Spell'], 'spell');
    const r = evaluate({ skill: spell(100, 50), level: 1, supports: [], pool });
    expect(r.hitByType.fire).toBeCloseTo(110);
    expect(r.hitByType.physical).toBeCloseTo(50);
  });
});
