// REC2a: the Recommendations advice engine.
import { describe, expect, it } from 'vitest';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import type { ActiveEntry, GemEntry } from './gemDataLib';
import type { Zone } from './gameLogLib';
import type { GearItem } from './gear';
import type { GemSet } from './offence/gemLoader';
import type { Offence } from './offence/skills';
import { cleanDoes, cleanTags, equippedGems, gapTip, gearTip, slotStats, stageFor, supportRows } from './recAdvice';
import type { GearStats, RecCharacter, SupportPicks } from './recommendations';

const skill = (name: string, types: string[]): ActiveEntry => ({ effect: name.split(' ').join('') + 'Player', name, types, castTime: 1, levels: {}, sets: [{ label: name, flags: [], stats: [] }] });
const SKILLS = [skill('Sword Slash', ['Attack', 'Melee', 'Physical'])];
const g = (name: string, support: boolean, tags: string[], tier: number): GemEntry => ({ id: 'G/' + name, name, effect: name.split(' ').join('') + 'Player', support, gemType: '', tags, tier, req: [0, 0, 0], maxLevel: 20, weapons: [] });
const gems = [g('Sword Slash', false, ['grants_active_skill', 'attack', 'melee', 'strike'], 0), g('Rage I', true, ['support'], 1), g('Rage III', true, ['support'], 5), g('Concussive Runes', true, ['support'], 0)];
const SET = { gems: { gems }, skills: { skills: SKILLS } } as unknown as GemSet;
const item = (slot: string, name: string): GearItem => ({ slot, name, base: name, rarity: 'RARE', quality: 0, itemLevel: 11, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: [] });
const hero = (gear: GearItem[], groups: { name: string; supports: string[] }[]): RecCharacter => ({
  ...(rolow as unknown as RecCharacter), level: 11, gear,
  offence: { main: 1, weaponSet: 1, groups: groups.map((x) => ({ ...x, enabled: true, level: 1 })), weapon: null, stats: {} } as unknown as Offence,
});
const zone = (name: string, level: number, map = false): Zone => ({ name, id: name, level, seed: '', since: 0, map, town: false });
const GS: GearStats = { found: true, skill: 'Sword Slash', tags: ['attack', 'melee'], stats: [{ group: 'jewellery', stat: '+# to Accuracy Rating', why: 'Attack skill: avoid misses.', priority: 'low' }] };

describe('REC2a advice', () => {
  it('reads the stage from the level or the Game Log', () => {
    expect(stageFor(10).id).toBe('act1');
    expect(stageFor(40).id).toBe('act3');
    expect(stageFor(70).resTarget).toBe(75);
    const log = stageFor(20, { zone: zone('The Grelwood', 4), level: 20 });
    expect([log.id, log.source, log.zone]).toEqual(['act1', 'log', 'The Grelwood']);
    expect(stageFor(80, { zone: zone('Burial Bog', 79, true), level: 80 }).id).toBe('endgame');
    expect(stageFor(20, { zone: zone('The Grelwood', 4), level: 60 }).source).toBe('level');
  });
  it('lists equipped gems', () => {
    const c = hero([item('Weapon 1', 'Corroded Longsword')], [{ name: 'Sword Slash', supports: ['Rage I'] }, { name: 'Thorns', supports: [] }]);
    const e = equippedGems(c, SET);
    expect(e.supports).toEqual(['Rage I']);
    expect(e.skills.map((s) => s.active)).toEqual([true, false]);
    expect(e.note).toBe('1 skill gem(s) and 1 support gem(s) imported.');
    expect(equippedGems(hero([], [{ name: 'Thorns', supports: [] }]), SET).note).toContain('No skill gems were imported (the build only has Thorns)');
  });
  it('frames gaps by stage and explains weak slots', () => {
    const gap = { id: 'res-fire', title: 'Fire resistance 40%', why: '', priority: 'high' as const };
    expect(gapTip(gap, stageFor(10)).onTrack).toBe(true);
    const late = gapTip(gap, stageFor(70));
    expect(late.onTrack).toBe(false);
    expect(late.why).toContain('target for Endgame (Waystones and maps) is 75%');
    expect(late.how[0]).toContain('fire or all Elemental Resistance');
    const boots = gearTip({ slot: 'Boots', item: 'Worn Boots', score: 0, reasons: ['no Life'], priority: 'high' }, stageFor(10));
    expect(boots.why).toContain('Movement Speed');
    expect(boots.how[0]).toContain('plus Movement Speed');
  });
  it('covers every gear slot for a sword', () => {
    const c = hero([item('Weapon 1', 'Corroded Longsword')], []);
    const s = slotStats(c, GS, stageFor(11));
    expect(s.map((x) => x.slot)).toEqual(['Weapon', 'Off-hand', 'Body Armour', 'Helmet', 'Gloves', 'Boots', 'Belt', 'Rings and Amulet']);
    expect(s[0].why).toContain('Sword Slash with Corroded Longsword (Sword)');
    expect(s[0].stats[0].stat).toBe('% increased Physical Damage');
    expect(s[5].stats[0].stat).toBe('% increased Movement Speed');
    expect(s[7].stats.map((x) => x.stat)).toContain('+# to Accuracy Rating');
  });
  it('uses a quiver for bows and spell stats for spells', () => {
    expect(slotStats(hero([item('Weapon 1', 'Crude Bow')], []), GS, stageFor(11))[1].slot).toBe('Quiver');
    const spell = slotStats(hero([], []), { ...GS, tags: ['spell'] }, stageFor(11));
    expect(spell[0].stats[0].stat).toBe('+# to Level of all Spell Skills');
    expect(spell[1].slot).toBe('Off-hand (Focus)');
  });
  it('drops internal tags and zero stats', () => {
    expect(cleanTags(SET, 'Sword Slash')).not.toContain('grants_active_skill');
    expect(cleanTags(SET, 'Sword Slash').length).toBe(3);
    expect(cleanDoes('support rage: 5, flag x: 0')).toBe('rage: 5');
  });
  it('keeps one tier per family and marks equipped ones', () => {
    const pick = (name: string) => ({ name, id: 'G/' + name, does: 'rage: 1', mark: 'counted' as const, linked: false, priority: 'high' as const });
    const sp: SupportPicks = { found: true, skill: 'Sword Slash', fitCount: 3, picks: [pick('Rage I'), pick('Rage III'), pick('Concussive Runes')], issues: [] };
    const none = equippedGems(hero([], []), SET);
    const early = supportRows(sp, SET, none, stageFor(10));
    expect(early.map((r) => r.name)).toEqual(['Rage I', 'Concussive Runes']);
    expect(early[0].how).toBe('Cut it from a level 1 or higher Uncut Support Gem.');
    expect(early[1].how).toContain('special support');
    expect(supportRows(sp, SET, none, stageFor(70))[0].name).toBe('Rage III');
    const eq = equippedGems(hero([], [{ name: 'Sword Slash', supports: ['Rage I'] }]), SET);
    const own = supportRows(sp, SET, eq, stageFor(70))[0];
    expect([own.name, own.how]).toEqual(['Rage I', 'Already equipped (linked to Sword Slash).']);
  });
});
