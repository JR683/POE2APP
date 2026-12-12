// REC1c: the default skill and the equipped-weapon fallback, plus the new skill dropdown.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import type { ActiveEntry, GemData, GemEntry } from './gemDataLib';
import { rulesFor } from './gemRulesLib';
import type { GemRules } from './gemRulesLib';
import type { GearItem } from './gear';
import type { GemSet } from './offence/gemLoader';
import type { Offence } from './offence/skills';
import { buildRecommendations, skillOptions } from './recommendations';
import type { RecCharacter } from './recommendations';
import { defaultSkill, weaponKind } from './recommendationsFallback';
import { RecommendationsView } from './RecommendationsPage';

const pack = loadPack(JSON.parse(raw10));
const skill = (name: string, types: string[]): ActiveEntry => ({ effect: name.split(' ').join('') + 'Player', name, types, castTime: 1, levels: {}, sets: [{ label: name, flags: [], stats: [] }] });
const SKILLS = [skill('Abyssal Apparition', ['Spell', 'Trigger']), skill('Fireball', ['Spell', 'Projectile', 'Fire']), skill('Ice Nova', ['Spell', 'Area', 'Cold']), skill('Sword Slash', ['Attack', 'Melee', 'Physical']), skill('Bow Shot', ['Attack', 'Projectile', 'Physical'])];
const TAGS: Record<string, [string[], string[], string, number]> = {
  'Abyssal Apparition': [['spell', 'trigger'], [], 'Spell', 0], Fireball: [['spell', 'projectile', 'fire'], [], 'Spell', 3], 'Ice Nova': [['spell', 'area', 'cold'], [], 'Spell', 1],
  'Sword Slash': [['attack', 'sword', 'melee', 'strike'], ['One Hand Sword'], 'Attack', 0], 'Bow Shot': [['attack', 'projectile'], ['Bow'], 'Attack', 0],
};
const STAMP = { schema: 1 as const, source: 's', commit: null, gemsCommit: null, dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f' };
const gems: GemEntry[] = SKILLS.map((s) => ({ id: 'G/' + s.name, name: s.name, effect: s.effect, support: false, gemType: TAGS[s.name][2], tags: TAGS[s.name][0], tier: TAGS[s.name][3], req: [0, 0, 0], maxLevel: 20, weapons: TAGS[s.name][1] }));
const DATA: GemData = { ...STAMP, counts: { gems: gems.length, supports: 0, skills: SKILLS.length }, prints: {}, supports: [], gems };
const SET: GemSet = { gems: DATA, skills: { ...STAMP, skills: SKILLS }, rules: rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10'), verified: [], errors: [] };
const item = (slot: string, name: string, base: string): GearItem => ({ slot, name, base, rarity: 'RARE', quality: 0, itemLevel: 11, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: [] });
const duelist = (gear: GearItem[], mainSkill: string | null = 'Thorns', groups: { name: string; enabled: boolean }[] = []): RecCharacter => ({
  ...(rolow as unknown as RecCharacter), level: 11, mainSkill: mainSkill ?? undefined, gear,
  offence: { main: 1, weaponSet: 1, groups: groups.map((g) => ({ ...g, level: 1, supports: [] })), weapon: null, stats: {} } as unknown as Offence,
});
const SWORDS = [item('Weapon 1', 'Corroded Longsword', 'Corroded Longsword'), item('Weapon 2', 'Heated Shortsword of Menace', 'Shortsword')];
const view = (character: RecCharacter | null, pick: string | null = null): string => renderToStaticMarkup(createElement(RecommendationsView, { character, pack, set: SET, advice: null, pick, query: '', onPick: () => undefined, onQuery: () => undefined }));

describe('REC1c default skill', () => {
  it('matches a sword when PoB had Thorns, instead of the first alphabetical spell', () => {
    const c = duelist(SWORDS);
    const r = buildRecommendations({ character: c, pack, set: SET });
    expect(r.skill).toBe('Sword Slash');
    const stats = r.gearStats!.stats.map((s) => s.stat);
    expect(stats).toContain('% increased Attack Speed');
    expect(stats).not.toContain('% increased Spell Damage');
    expect(weaponKind(c)!.kind.kind).toBe('Sword');
    const d = defaultSkill(c, SET, skillOptions(c, SET));
    expect(d.source).toBe('weapon');
    expect(d.note).toContain('No active skill imported (PoB had Thorns)');
    expect(d.note).toContain('Sword / Melee Attack');
  });
  it('matches a bow, uses Weapon 2 when Weapon 1 is a shield, and keeps a real main skill', () => {
    expect(buildRecommendations({ character: duelist([item('Weapon 1', 'Crude Bow', 'Crude Bow')], null), pack, set: SET }).skill).toBe('Bow Shot');
    expect(buildRecommendations({ character: duelist([item('Weapon 1', 'Splintered Tower Shield', 'Splintered Tower Shield'), item('Weapon 2', 'Shortsword', 'Shortsword')]), pack, set: SET }).skill).toBe('Sword Slash');
    expect(buildRecommendations({ character: duelist(SWORDS, 'Ice Nova'), pack, set: SET }).skill).toBe('Ice Nova');
    expect(buildRecommendations({ character: duelist(SWORDS, 'Thorns', [{ name: 'Fireball', enabled: true }]), pack, set: SET }).skill).toBe('Fireball');
  });
});

describe('REC1c skill dropdown', () => {
  it('shows a dropdown and the weapon note for the sword duelist, not the alphabetical buttons', () => {
    const h = view(duelist(SWORDS));
    expect(h).toContain('<select class="rec-select" aria-label="Skill"');
    expect(h).toContain('Gear Stats to Look For: Sword Slash');
    expect(h).toContain('matched from your equipped weapon');
    expect(h).toContain('No active skill imported (PoB had Thorns)');
    expect(h).not.toContain('class="rec-opts"');
    expect(h).not.toContain('Your Skills:');
  });
  it('lists Your Skills when imported skills exist, and Reset when another skill is picked', () => {
    const c = duelist(SWORDS, 'Ice Nova', [{ name: 'Ice Nova', enabled: true }, { name: 'Thorns', enabled: true }]);
    const h = view(c);
    expect(h).toContain('Your Skills:');
    expect(h).toContain('(your main skill)');
    expect(h).not.toContain('matched from your equipped weapon');
    const p = view(c, 'Sword Slash');
    expect(p).toContain('Reset to main skill');
    expect(p).toContain('Gear Stats to Look For: Sword Slash');
  });
});
