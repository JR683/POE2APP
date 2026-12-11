// O7c: Jerry's real lines from the 0.21.49 import, and the damage card's skill when the main skill has no DPS.
import { describe, expect, it } from 'vitest';
import { classifyLine } from './modLinesLib';
import { buildModPool, pickAdded } from './offence/modPool';
import { damageUse, skillHit } from './offence/skillMaths';
import type { MainUse } from './offence/skillMaths';
import type { Offence } from './offence/skills';
import { buildSourcesView } from './offence/sourcesView';
import { A, MODS, O, SET } from './offence/sources.fixture';
import type { WeaponStats } from './offence/weapon';
import type { ActiveEntry } from './gemDataLib';
import type { GearItem } from './gear';
import type { SkillData } from './skillDataLib';

const L = {
  a1: 'Adds 5 to 12 Physical Damage to Attacks', a2: 'Adds 13 to 18 Physical Damage to Attacks', b1: 'Bonded: Adds 6 to 10 Physical Damage to Attacks',
  b2: 'Bonded: 12% increased Damage for each type of Elemental Ailment on Enemy', anc: 'Ancestrally Boosted Attacks deal 30% increased Damage',
  leech: 'Leech 6.77% of Physical Attack Damage as Mana', def: 'Defend with 200% of Armour against Critical Hits',
};
const item = (slot: string, name: string, lines: string[]) => ({ slot, name, base: '', rarity: 'RARE', lines: lines.map((text) => ({ text, kind: 'explicit' })) }) as unknown as GearItem;
const GEAR = [item('Gloves', 'Gale Talons', [L.a1, L.a2, L.leech]), item('Weapon 1', "Sadist's Mercy", [L.b1, L.b2]), item('Body Armour', 'Iron Coat', [L.def])];
const HAMMER: ActiveEntry = { effect: 'ForgeHammerPlayer', name: 'Forge Hammer', types: ['Attack', 'Melee', 'Slam'], castTime: null, levels: {}, sets: [{ label: 'Forge Hammer', flags: [], stats: [] }] };
const ENTRY = { name: 'Forge Hammer', part: 'Forge Hammer', weapons: ['One Hand Mace'], mult: 2, speed: 0, cooldown: 0, uses: 1 };
const WS = { damage: { physical: { min: 100, max: 200, dps: 0 } }, attackRate: 1 } as unknown as WeaponStats;
const SKILLS = { schema: 1, source: 's', commit: null, skills: [ENTRY] } as unknown as SkillData;
const USE: MainUse = { status: 'attack', name: 'Forge Hammer', level: 10, skill: HAMMER, supports: [], missing: [], result: null, steps: [] };
const grp = (name: string, source: string | null) => ({ name, level: 10, supports: [], enabled: true, set1: true, set2: true, slot: null, source });
const OFF: Offence = { ...O, stats: { TotalDPS: 0 }, groups: [grp('Harbinger of Madness', 'Item:4:Sadist, Mace'), ...O.groups] };
const TYPES = HAMMER.types;
const pool = () => buildModPool({ gear: GEAR, offence: { weaponSet: 1 } }, null, MODS);

describe('O7c Jerry lines from the 0.21.49 import', () => {
  it('counts flat added damage to attacks, for the attack skills only', () => {
    for (const [l, lo, hi] of [[L.a1, 5, 12], [L.a2, 13, 18]] as const) {
      const r = classifyLine(l, MODS);
      expect([r.status, r.mod?.kind, r.mod?.value, r.mod?.max, r.mod?.types, r.mod?.use]).toEqual(['counted', 'added', lo, hi, ['physical'], 'attack']);
    }
    expect(pickAdded(pool().lines, TYPES, 'attack')).toEqual({ physical: { min: 18, max: 30 } });
    expect(pickAdded(pool().lines, ['Spell'], 'spell')).toEqual({});
  });
  it('Bonded lines wait for a tick; the ailment count line counts 3 types when ticked', () => {
    expect(classifyLine(L.b1, MODS)).toMatchObject({ status: 'condition', condition: 'Bonded', mod: { value: 6, max: 10 } });
    const b2 = classifyLine(L.b2, MODS);
    expect([b2.status, b2.mod?.value, b2.condition]).toEqual(['condition', 36, 'for each type of Elemental Ailment on Enemy (counts 3 when ticked)']);
    expect(pickAdded(pool().lines, TYPES, 'attack', [L.b1])).toEqual({ physical: { min: 24, max: 40 } });
    expect(classifyLine(L.anc, MODS)).toMatchObject({ status: 'condition', condition: 'Ancestrally Boosted', mod: { value: 30, use: 'attack' } });
  });
  it('leech goes in a not-damage bucket and the armour line belongs to Defence, neither is unknown', () => {
    expect(classifyLine(L.leech, MODS)).toMatchObject({ status: 'other', why: 'not about damage' });
    expect(classifyLine(L.def, MODS)).toMatchObject({ status: 'other', why: 'belongs to Defence' });
    expect(pool().lines.filter((l) => l.status === 'unknown')).toEqual([]);
  });
  it('the weapon hit takes the added damage before the skill multiplier', () => {
    expect(skillHit(ENTRY, 10, WS).avgHit).toBe(300);
    expect(skillHit(ENTRY, 10, WS, { physical: { min: 18, max: 30 } }).avgHit).toBe(348);
  });
  it('the sources card counts them: gear lines, condition boxes, set-aside notes and the attack hit', () => {
    const v = buildSourcesView(USE, SET, pool(), [], A, { ws: WS, skills: SKILLS });
    const gear = v.rows[3];
    expect(gear.sub).toBe('3 items \u00b7 2 lines counted \u00b7 2 need a condition');
    expect(gear.speed).toContain('+18\u201330 physical added to attacks');
    expect(v.conditions.map((c) => c.line)).toEqual([L.b1, L.b2]);
    expect(v.notes.join(' ')).toContain('1 line not about damage');
    expect(v.notes.join(' ')).toContain('1 defence line belongs to the Defence tab');
    expect(v.unknown).toEqual([]);
    expect([v.hit[0], v.hit[1]]).toEqual(['Hit with flat added damage from tree and gear: ', '348.0']);
    expect(v.hit[2]).toContain('was 300.0');
    expect(buildSourcesView(USE, SET, pool(), [L.b1], A, { ws: WS, skills: SKILLS }).hit[1]).toBe('364.0');
  });
  it('the damage card shows the first damage skill when the main skill is an item skill with no DPS', () => {
    const pick = damageUse(OFF, SET, A);
    expect(pick.use.name).toBe('Ice Nova');
    expect(pick.why).toContain('Showing Ice Nova: your main skill in Path of Building (Harbinger of Madness) has no DPS here');
    expect(damageUse({ ...OFF, main: 2 }, SET, A).why).toBe('');
    expect(damageUse(O, SET, A)).toMatchObject({ why: '', use: { name: 'Ice Nova' } });
  });
});
