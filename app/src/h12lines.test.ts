// H1-2: gem level lines on gear, flat added spell damage and the skill type lines (Herald, Triggered, Grenade, Trap ...), counted through the same hit maths as H1-1.
import { describe, expect, it } from 'vitest';
import tableRaw from '../../data/gems/mod-lines.json?raw';
import type { ActiveEntry } from './gemDataLib';
import { classifyLine, parseModTable } from './modLinesLib';
import type { ModTable } from './modLinesLib';
import { pickPool } from './offence/modPool';
import type { PoolLine } from './offence/modPool';
import { evaluate } from './offence/useModel';

const T = parseModTable(JSON.parse(tableRaw)) as ModTable;
const line = (text: string): PoolLine => ({ ...classifyLine(text, T), source: 'gear', from: 'Test' });
const spell = (fire: number[], types: string[] = []): ActiveEntry => ({
  effect: 'S', name: 'S', types: ['Spell', 'Hit', ...types], castTime: 1, levels: {},
  sets: [{ label: 'S', flags: [], stats: [{ stat: 'spell_minimum_base_fire_damage', values: fire }, { stat: 'spell_maximum_base_fire_damage', values: fire }] }],
});

describe('H1-2: gem levels, added spell damage and skill type lines', () => {
  it('counts the skill type lines with the skill type they need', () => {
    const c = (s: string) => classifyLine(s, T);
    expect([c('Triggered Spells deal 12% increased Spell Damage').status, c('Triggered Spells deal 12% increased Spell Damage').mod?.needs, c('Triggered Spells deal 12% increased Spell Damage').mod?.use]).toEqual(['counted', 'Triggered', 'spell']);
    expect(c('Channelling Skills deal 10% increased Damage').mod?.needs).toBe('Channel');
    expect(c('Skills which create Fissures deal 15% increased Damage').mod?.needs).toBe('CreatesFissure');
    expect(c('Herald Skills deal 20% increased Damage').status).toBe('counted');
    expect(c('12% increased Trap Damage').mod?.needs).toBe('ThrowsTrap');
    expect(c('15% increased Parry Damage').mod?.needs).toBe('AppliesParried');
    expect([c('10% reduced Grenade Damage').mod?.value, c('10% reduced Grenade Damage').mod?.needs]).toEqual([-10, 'Grenade']);
    expect([c('Attacks used by Ballistas have 8% increased Attack Speed').mod?.kind, c('Attacks used by Ballistas have 8% increased Attack Speed').mod?.needs]).toEqual(['speed', 'TotemsAreBallistae']);
    expect(c('20% increased Ballista Critical Damage Bonus').mod?.kind).toBe('critBonus');
  });
  it('keeps Invocated, Empowered and Opening Blow lines as ticks', () => {
    expect([classifyLine('Invocated Spells deal 20% increased Damage', T).status, classifyLine('Invocated Spells deal 20% increased Damage', T).condition]).toEqual(['condition', 'Invocated']);
    expect([classifyLine('Empowered Attacks deal 25% increased Damage', T).status, classifyLine('Empowered Attacks deal 25% increased Damage', T).mod?.use]).toEqual(['condition', 'attack']);
    expect(classifyLine('Empowered Attacks Gain 10% of Damage as Extra Cold Damage', T).mod?.kind).toBe('gain');
    expect(classifyLine('Opening Blows deal 30% increased Damage', T).condition).toBe('Opening Blow');
    expect(classifyLine('Opening Blows have 30% increased Critical Damage Bonus', T).mod?.kind).toBe('critBonus');
  });
  it('sums skill type lines only for skills of that type', () => {
    const lines = [line('Herald Skills deal 20% increased Damage'), line('Triggered Spells deal 10% increased Spell Damage')];
    expect(pickPool(lines, ['Spell', 'Triggered'], 'spell').inc.fire).toBe(10);
    expect(pickPool(lines, ['Spell', 'Herald'], 'spell').inc.cold).toBe(20);
    expect(pickPool(lines, ['Spell'], 'spell').inc.fire).toBe(0);
  });
  it('adds gem levels that reach the skill and uses them for the base hit', () => {
    const c = classifyLine('+2 to Level of all Spell Skills', T);
    expect([c.status, c.mod?.kind, c.mod?.value]).toEqual(['counted', 'level', 2]);
    const lines = [line('+2 to Level of all Spell Skills'), line('+1 to Level of all Skills'), line('+3 to Level of all Melee Skills'), line('+1 to Level of all Cold Spell Skills')];
    expect(pickPool(lines, ['Spell', 'Fire'], 'spell').level).toBe(3);
    expect(pickPool(lines, ['Spell', 'Cold'], 'spell').level).toBe(4);
    expect(pickPool(lines, ['Attack', 'Melee'], 'attack').level).toBe(4);
    const r = evaluate({ skill: spell([10, 20, 30, 40, 50]), level: 1, supports: [], pool: pickPool(lines, ['Spell'], 'spell') });
    expect(r.hitByType.fire).toBeCloseTo(40);
  });
  it('adds flat spell damage to a spell hit, never to an attack line or a skill with no hit', () => {
    const c = classifyLine('Adds 10 to 20 Lightning Damage to Spells', T);
    expect([c.status, c.mod?.kind, c.mod?.use, c.mod?.max]).toEqual(['counted', 'added', 'spell', 20]);
    const pool = pickPool([line('Adds 10 to 20 Fire Damage to Spells'), line('Adds 5 to 9 Cold Damage to Attacks')], ['Spell'], 'spell');
    expect(pool.added).toEqual({ fire: { min: 10, max: 20 } });
    const r = evaluate({ skill: spell([100]), level: 1, supports: [], pool });
    expect(r.hitByType.fire).toBeCloseTo(115);
    expect(r.hitByType.cold).toBeUndefined();
    expect(evaluate({ skill: spell([0]), level: 1, supports: [], pool }).perHit).toBe(0);
  });
});
