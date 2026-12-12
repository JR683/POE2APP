// REC1b: the Recommendations tab, rendered with the in-test gem data and the rolow defence build.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import type { ActiveEntry, GemData, GemEntry, SupportEntry } from './gemDataLib';
import { rulesFor } from './gemRulesLib';
import type { GemRules } from './gemRulesLib';
import type { GearItem } from './gear';
import { NAV } from './navItems';
import type { GemSet } from './offence/gemLoader';
import type { Offence } from './offence/skills';
import { NO_CHAR, RecommendationsView } from './RecommendationsPage';
import type { RecsViewProps } from './RecommendationsPage';
import type { RecCharacter } from './recommendations';
import shell from './AppShell.tsx?raw';

const pack = loadPack(JSON.parse(raw10));
const skill = (name: string, types: string[]): ActiveEntry => ({ effect: name.split(' ').join('') + 'Player', name, types, castTime: 1, levels: {}, sets: [{ label: name, flags: [], stats: [] }] });
const sup = (name: string, requires: string[]): SupportEntry => ({ effect: 'Support' + name.replace(/ /g, '') + 'Player', name, family: name, requires, excludes: [], adds: [], stats: [], flags: [] });
const gem = (e: { effect: string; name: string }, support: boolean, tags: string[]): GemEntry => ({ id: 'G/' + e.name, name: e.name, effect: e.effect, support, gemType: '', tags, tier: 1, req: [0, 0, 100], maxLevel: support ? 1 : 20, weapons: [] });
const SKILLS = [skill('Ice Nova', ['Spell', 'Area', 'Cold']), skill('Spark', ['Spell', 'Projectile', 'Lightning']), skill('Boneshatter', ['Attack', 'Melee', 'Physical'])];
const SUPS = [sup('Spell Cascade', ['Area']), sup('Fork', ['Projectile']), sup('Spell Echo', ['Spell'])];
const TAGS: Record<string, string[]> = { 'Ice Nova': ['spell', 'area', 'cold'], Spark: ['spell', 'projectile', 'lightning'], Boneshatter: ['attack', 'melee', 'physical'] };
const STAMP = { schema: 1 as const, source: 's', commit: null, gemsCommit: null, dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f' };
const gems = [...SKILLS.map((s) => gem(s, false, TAGS[s.name])), ...SUPS.map((s) => gem(s, true, ['support', 'spell', 'area']))];
const DATA: GemData = { ...STAMP, counts: { gems: gems.length, supports: SUPS.length, skills: SKILLS.length }, prints: {}, supports: SUPS, gems };
const SET: GemSet = { gems: DATA, skills: { ...STAMP, skills: SKILLS }, rules: rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10'), verified: [], errors: [] };
const item = (slot: string, name: string, lines: string[]): GearItem => ({ slot, name, base: name, rarity: 'RARE', quality: 0, itemLevel: 80, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: lines.map((text) => ({ text, kind: 'explicit' })) }) as unknown as GearItem;
const offence = { main: 1, groups: [{ name: 'Ice Nova', level: 20, supports: ['Spell Cascade', 'Fork'], enabled: true }] } as unknown as Offence;
const CHAR: RecCharacter = { ...(rolow as unknown as RecCharacter), level: 80, mainSkill: 'Ice Nova', offence, gear: [item('Ring 1', 'Bare Ring', ['+12 to Dexterity']), item('Helmet', 'Good Helm', ['+80 to maximum Life', '+30% to Fire Resistance'])] };
const noop = () => undefined;
const base: RecsViewProps = { character: CHAR, pack, set: SET, advice: null, pick: null, query: '', onPick: noop, onQuery: noop };
const html = (p: Partial<RecsViewProps>): string => renderToStaticMarkup(createElement(RecommendationsView, { ...base, ...p }));

describe('REC1b Recommendations tab', () => {
  it('shows the five sections and the main skill by default', () => {
    const h = html({});
    for (const t of ['Recommendations', 'Defence Gaps', 'Weakest Gear Slots', 'Gear Stats to Look For: Ice Nova', 'Compatible Supports: Ice Nova', 'Top Passive Nodes', 'your main skill']) expect(h).toContain(t);
    expect(h).toContain('% increased Cold Damage');
    expect(h).toContain('Bare Ring');
    expect(h).toContain('rec-pri rec-high');
    expect(h).not.toContain('Reset to main skill');
  });
  it('marks linked supports and warns about a linked support that does not fit', () => {
    const h = html({});
    expect(h).toContain('linked');
    expect(h).toContain('Fork');
    expect(h).toContain('does not fit Ice Nova');
  });
  it('switches the gear stats and supports when another skill is picked, and offers a reset', () => {
    const h = html({ pick: 'Boneshatter' });
    expect(h).toContain('Gear Stats to Look For: Boneshatter');
    expect(h).toContain('% increased Attack Speed');
    expect(h).not.toContain('% increased Cold Damage');
    expect(h).toContain('Reset to main skill');
  });
  it('filters the skill list by the search text', () => {
    const h = html({ query: 'spar' });
    expect(h).toContain('>Spark<');
    expect(h).not.toContain('>Boneshatter<');
    expect(html({ query: 'zzz' })).toContain('No skill matches.');
  });
  it('works with no character: prompts for the character sections, skill sections stay live', () => {
    const h = html({ character: null });
    expect(h.split(NO_CHAR).length - 1).toBe(3);
    expect(h).toContain('Gear Stats to Look For');
    expect(h).toContain('Boneshatter');
    const b = html({ character: null, pick: 'Boneshatter' });
    expect(b).toContain('% increased Attack Speed');
    expect(b).not.toContain('Reset to main skill');
  });
  it('shows the passive advice and handles missing gem data', () => {
    const h = html({ advice: { status: 'ok', base: 1, reached: 1, candidates: [{ id: 4, name: 'Turn the Clock Forward', kind: 'n', path: [4], points: 1, dps: 2, gain: 5, perPoint: 5, counted: [], uncounted: [], reason: 'Turn the Clock Forward: +5.0% for 1 point.', note: '' }] } });
    expect(h).toContain('Turn the Clock Forward');
    expect(html({ advice: { status: 'no-tree', base: 0, reached: 0, candidates: [] } })).toContain('No passive advice');
    expect(html({ set: null })).toContain('gem data is not loaded');
  });
  it('is wired in: nav ready and the lazy page', () => {
    expect(NAV.find((n) => n.id === 'recs')).toMatchObject({ ready: true });
    expect(shell).toContain("import Recommendations from './RecommendationsPage';");
    expect(shell).toContain("active === 'recs'");
  });
});

describe('REC2b advice on the Recommendations tab', () => {
  it('shows the context banner with the stage and equipped gems', () => {
    const h = html({});
    expect(h).toContain('Level 80');
    expect(h).toContain('Endgame (Waystones and maps) (from level)');
    expect(h).toContain('<b>Ice Nova</b>: Spell Cascade, Fork');
    expect(h).toContain('1 skill gem(s) and 2 support gem(s) imported.');
    const log = html({ character: { ...CHAR, level: 12 }, log: { zone: { name: 'The Grelwood', id: 'g', level: 4, seed: '', since: 0, map: false, town: false }, level: 12 } });
    expect(log).toContain('Act 1 (early campaign) (from Game Log: The Grelwood)');
    const none = html({ character: { ...CHAR, offence: { main: 1, groups: [] } as unknown as Offence } });
    expect(none).toContain('No skill gems were imported');
  });
  it('explains why and how for gaps and weak slots', () => {
    const h = html({});
    expect(h).toContain('How to upgrade');
    expect(h).toContain('Replace Bare Ring with an item that has Life and at least one resistance');
    expect(h).toContain('How to close the gap');
    expect(h).toContain('target for Endgame (Waystones and maps) is 75%');
  });
  it('lists gear stats for every slot with a how-to tip', () => {
    const h = html({});
    for (const t of ['Weapon', 'Off-hand (Focus)', 'Body Armour', 'Helmet', 'Gloves', 'Boots', 'Belt', 'Rings and Amulet']) expect(h).toContain('<h4>' + t + '</h4>');
    expect(h).toContain('% increased Movement Speed');
    expect(h).toContain('+# to Level of all Spell Skills (amulet)');
    expect(h).toContain('+# to Spirit (amulet)');
    expect(h).toContain('How to get it: Buy any boots with Movement Speed');
    expect(h).toContain('Getting gear in Endgame');
  });
  it('marks supports that are already equipped and says how to get the rest', () => {
    const h = html({});
    expect(h).toContain('Already equipped');
    expect(h).toContain('How to get it: Already equipped (linked to Ice Nova).');
    expect(h).toContain('Why it fits:');
    expect(h).toContain('Cut it from a level 1 or higher Uncut Support Gem.');
  });
});
