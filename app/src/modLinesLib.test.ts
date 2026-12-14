// O7a: tree and gear lines become damage mods through data/gems/mod-lines.json. The tree lines are real ones from GGG's
// 1.0.0 passive tree export (node names given); the gear lines come from real Path of Building 2 exports.
import { describe, expect, it } from 'vitest';
import tableRaw from '../../data/gems/mod-lines.json?raw';
import { classifyLine, cleanLine, loadModTable, modApplies, parseModTable } from './modLinesLib';
import type { ModTable } from './modLinesLib';

const T = parseModTable(JSON.parse(tableRaw)) as ModTable;
const st = (line: string, weapon = false) => classifyLine(line, T, weapon).status;
const val = (line: string) => classifyLine(line, T).mod?.value;

describe('mod lines table (O7a)', () => {
  it('is a valid table with unique ids', () => {
    expect(T).not.toBeNull();
    const ids = T.templates.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(40);
    expect(parseModTable({ schema: 2 })).toBeNull();
  });
  it('counts plain tree lines', () => {
    const r = classifyLine('20% increased Spell Damage', T);
    expect(r.status).toBe('counted');
    expect(r.mod?.kind).toBe('inc');
    expect(r.mod?.use).toBe('spell');
    expect(val('10% increased Damage')).toBe(10);
    expect(classifyLine('12% increased Cold Damage', T).mod?.types).toEqual(['cold']);
    expect(classifyLine('3% increased Cast Speed', T).mod?.kind).toBe('speed');
  });
  it('reads reduced as negative and cleans markup and ranges', () => {
    expect(val('5% reduced Attack Speed')).toBe(-5);
    expect(cleanLine('21(15-25)% increased [Physical|Physical] Damage')).toBe('21% increased Physical Damage');
    expect(val('10% increased [Spell|Spell] Damage')).toBe(10);
  });
  it('splits out lines that need a condition', () => {
    const r = classifyLine('35% increased Spell Damage if you have consumed an Elemental Infusion Recently', T);
    expect(r.status).toBe('condition');
    expect(r.mod?.value).toBe(35);
    expect(r.condition).toBe('if you have consumed an Elemental Infusion Recently');
    expect(st('20% increased Cast Speed when on Low Life')).toBe('condition');
    expect(val('10% reduced Cast Speed when on Full Life')).toBe(-10);
    expect(st('10% increased Damage with Two Handed Weapons')).toBe('condition');
  });
  it('keeps crit, levels and per lines for later, and counts penetration and gains (H1-1)', () => {
    expect(st('20% increased Critical Spell Damage Bonus')).toBe('counted'); // H2-2
    expect(st('Damage Penetrates 6% Lightning Resistance')).toBe('counted');
    expect(st('Gain 4% of Damage as Extra Cold Damage')).toBe('counted');
    expect(st('+1 to Level of all Spell Skills')).toBe('counted'); // H1-2
    expect(classifyLine('2% increased Spell Damage per 10 Strength', T).why).toContain('scales');
  });
  it('leaves defence lines out and lists unknown damage lines', () => {
    expect(st('+5 to any Attribute')).toBe('other');
    expect(st('Minions deal 15% increased Damage')).toBe('other');
    expect(st('15% increased Projectile Speed for Spell Skills')).toBe('other');
    expect(st('+30% of Armour also applies to Cold Damage')).toBe('other');
    expect(st('Projectiles deal 20% increased Damage against Heavy Stunned Enemies')).toBe('unknown');
    expect(st('Herald Skills deal 20% increased Damage')).toBe('counted'); // H1-2
  });
  it('leaves local weapon lines to the weapon card', () => {
    expect(st('298% increased Physical Damage', true)).toBe('other');
    expect(st('20% increased Attack Speed', true)).toBe('other');
    expect(st('20% increased Attack Speed')).toBe('counted');
  });
  it('checks which skills a mod reaches', () => {
    const proj = classifyLine('10% increased Projectile Damage', T).mod!;
    expect(modApplies(proj, ['Spell', 'Projectile'], 'spell')).toBe(true);
    expect(modApplies(proj, ['Spell', 'Area'], 'spell')).toBe(false);
    const atk = classifyLine('10% increased Attack Damage', T).mod!;
    expect(modApplies(atk, ['Spell'], 'spell')).toBe(false);
  });
  it('loads the table from our own site and never throws', async () => {
    const ok = async () => ({ ok: true, text: async () => tableRaw });
    expect((await loadModTable(ok, () => 1))?.templates.length).toBe(T.templates.length);
    const bad = async () => ({ ok: false, text: async () => '' });
    expect(await loadModTable(bad)).toBeNull();
  });
});
