// SK1b: the skill picker and its picks on Recommendations and Offence.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import { parseGameIndex, trimBases } from './gameDataLib';
import type { ActiveEntry, GemEntry, SupportEntry } from './gemDataLib';
import ManualSkillPicker from './ManualSkillPicker';
import type { PickerProps } from './ManualSkillPicker';
import { mergeManualSkills } from './manualSkills';
import { OffenceBody } from './OffenceView';
import type { GemSet } from './offence/gemLoader';
import type { Offence } from './offence/skills';
import type { Character } from './pobImport';
import { RecommendationsView } from './RecommendationsPage';
import type { RecCharacter } from './recommendations';
import type { SkillData } from './skillDataLib';
import shell from './AppShell.tsx?raw';

const skill = (name: string, types: string[]): ActiveEntry => ({ effect: name.split(' ').join('') + 'Player', name, types, castTime: 1, levels: {}, sets: [{ label: name, flags: [], stats: [] }] });
const sup = (name: string, requires: string[]): SupportEntry => ({ effect: 'Support' + name.split(' ').join('') + 'Player', name, family: name, requires, excludes: [], adds: [], stats: [], flags: [] });
const gem = (e: { effect: string; name: string }, support: boolean, tags: string[]): GemEntry => ({ id: 'G/' + e.name, name: e.name, effect: e.effect, support, gemType: '', tags, tier: 1, req: [0, 0, 0], maxLevel: 20, weapons: [] });
const SKILLS = [skill('Charged Slash', ['Attack', 'Melee']), skill('Ice Nova', ['Spell', 'Area'])];
const SUPS = [sup('Heavy Swing', ['Melee']), sup('Rage I', ['Attack']), sup('Spell Echo', ['Spell'])];
const SET = { gems: { gems: [...SKILLS.map((s) => gem(s, false, ['attack', 'melee'])), ...SUPS.map((s) => gem(s, true, ['support']))], supports: SUPS }, skills: { skills: SKILLS }, verified: [], errors: [] } as unknown as GemSet;
const pick = (p: Partial<PickerProps>) => renderToStaticMarkup(createElement(ManualSkillPicker, { character: { className: 'Duelist', ascendancy: '', level: 14 }, set: SET, initial: [], ...p }));
const PICKS = [{ skill: 'Charged Slash', level: 5, supports: ['Heavy Swing'], main: true }];
const WEAPON = { slot: 'Weapon 1', name: 'Corroded Longsword', base: 'Test Sword', rarity: 'NORMAL', quality: 0, lines: [] };
const THORNS: Offence = { main: 1, weaponSet: 1, offhand: null, weapon: WEAPON, stats: { TotalDPS: 0.6, CombinedDPS: 0.6 }, groups: [{ name: 'Thorns', level: 1, supports: [], enabled: true, set1: true, set2: true, slot: 'Body Armour', source: null }] };
const XAVUS = mergeManualSkills({ ...(rolow as unknown as Character), className: 'Duelist', ascendancy: '', level: 14, offence: THORNS }, PICKS);

describe('SK1b picker', () => {
  it('finds skill gems to add and lists fitting supports first', () => {
    expect(pick({ query: 'charged' })).toContain('+ Charged Slash');
    expect(pick({ query: 'zzz' })).toContain('No skill gem matches.');
    const h = pick({ initial: PICKS, open: 'Charged Slash' });
    for (const t of ['<b>Charged Slash</b>', 'Heavy Swing x', 'Supports 1/5', 'Main skill', 'Clear all', 'Remove', 'saved in this browser for your Duelist']) expect(h).toContain(t);
    expect(h.indexOf('+ Rage I')).toBeLessThan(h.indexOf('+ Spell Echo'));
    expect(h).not.toContain('+ Heavy Swing');
    expect(renderToStaticMarkup(createElement(ManualSkillPicker, { character: null, set: SET }))).toContain('Import a character first.');
  });
});

describe('SK1b picks on every tab', () => {
  it('merges in AppShell for every tab', () => {
    expect(shell).toContain('mergeManualSkills(imported, loadManual(imported))');
    expect(shell).toContain('onManualChange(');
  });
  it('shows the picked skill and supports on Recommendations, with the picker toggle', () => {
    const props = { character: XAVUS as unknown as RecCharacter, pack: loadPack(JSON.parse(raw10)), set: SET, advice: null, pick: null, query: '', onPick: () => undefined, onQuery: () => undefined };
    const h = renderToStaticMarkup(createElement(RecommendationsView, props));
    expect(h).toContain('<b>Charged Slash</b>: Heavy Swing');
    expect(h).toContain('Already equipped');
    expect(h).toContain('+ Pick my skills &amp; supports');
    expect(h).not.toContain('Find a skill gem');
    expect(renderToStaticMarkup(createElement(RecommendationsView, { ...props, picking: true }))).toContain('Find a skill gem');
  });
  it('works out weapon DPS on Offence for a picked main skill and shows the picker under Skills in this build', () => {
    const one = loadPack(JSON.parse(raw10));
    const set: PackSet = { packs: [{ id: one.id, file: one.id + '.json', label: '1.0', isDefault: true, patch: one.patch, pack: one }], errors: [] };
    const bases = trimBases({ 'Test Sword': { domain: 'item', release_state: 'released', name: 'Test Sword', item_class: 'One Hand Sword', properties: { attack_time: 667, critical_strike_chance: 500, physical_damage_min: 10, physical_damage_max: 20 } } });
    const index = parseGameIndex(JSON.stringify({ schema: 1, source: 's', fetchedAt: 't', dataPatch: '0.5.5.10', currentPatch: '0.5.5.10', counts: { bases: 1, weapons: 1 }, errors: [] }));
    const skills: SkillData = { schema: 1, source: 's', commit: null, skills: [{ name: 'Charged Slash', part: 'Base', weapons: ['One Hand Sword', 'Two Hand Sword'], mult: [0.65, 0.71, 0.79, 0.86, 0.93], speed: 0, cooldown: 0, uses: 1 }] };
    expect(XAVUS.offence!.stats).toEqual({});
    const h = renderToStaticMarkup(createElement(OffenceBody, { character: XAVUS, set, game: { bases, index, skills, gems: SET }, initialMain: null }));
    expect(h).toContain('Skill worked out here: Charged Slash');
    expect(h).toContain('Find a skill gem');
    expect(h.indexOf('Skills in this build')).toBeLessThan(h.indexOf('Find a skill gem'));
  });
});
