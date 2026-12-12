// DX6b: the Minion card: its rows, the not worked out reasons, the loader, and the wiring on the Offence tab.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import offenceSrc from '../OffenceView.tsx?raw';
import wrapSrc from './DotMinionCards.tsx?raw';
import type { ActiveEntry } from '../gemDataLib';
import type { ConstantsData, MinionData, MinionType } from '../minionDataLib';
import MinionCard from './MinionCard';
import type { GemSet } from './gemLoader';
import { BASIC_ATTACK } from './minionMaths';
import { loadMinionFiles, minionUses } from './minionView';
import type { Offence, OffenceSkill } from './skills';
import { SET } from './sources.fixture';

const WARRIOR: MinionType = { id: 'RaisedSkeletonWarriors', name: 'Skeletal Warrior', tags: ['melee'], category: 'Undead', life: 0.88, damage: 0.7, spread: 0.3, time: 1, range: 12, accuracy: 1, crit: 5, move: 42,
  weapons: ['One Hand Sword'], limit: 'ActiveSkeletonLimit', skills: [BASIC_ATTACK], res: [0, 0, 0, 0], companionRes: [0, 0, 0, 0], spectre: 50, companion: 30, armour: 0.5, mods: [] };
const ARSONIST: MinionType = { ...WARRIOR, id: 'RaisedSkeletonArsonist', name: 'Skeletal Arsonist', skills: ['FireBombSkeletonMinion'] };
const STAMP = { schema: 1 as const, source: 's', commit: 'c', dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f', parser: 1 };
const MINIONS: MinionData = { ...STAMP, counts: { minions: 2, skills: 0 }, minions: [WARRIOR, ARSONIST], skills: [] };
const ALLY = Array.from({ length: 100 }, () => 1);
ALLY[39] = 204.04;
const C: ConstantsData = { ...STAMP, tables: { allyDamage: ALLY, minionLevel: Array.from({ length: 40 }, (_, i) => 2 * (i + 1)) }, game: {}, monster: {}, playerMinion: {} };
const summon = (effect: string, name: string, minions: string[], types: string[] = ['Minion', 'CreatesMinion']): ActiveEntry => ({ effect, name, types, castTime: 0, levels: {}, minions,
  sets: [{ label: 'Minion Info', flags: ['minion'], stats: [{ stat: 'skill_desired_initial_amount', values: 2 }] }] });
const row = (a: ActiveEntry) => ({ id: 'G/' + a.effect, name: a.name, effect: a.effect, support: false, gemType: '', tags: [], tier: 1, req: [0, 0, 0] as [number, number, number], maxLevel: 20, weapons: [] });
const SKILLS = [summon('SummonSkeletalWarriorsPlayer', 'Skeletal Warrior Minion', ['RaisedSkeletonWarriors']), summon('SummonArsonists', 'Skeletal Arsonist Minion', ['RaisedSkeletonArsonist']),
  summon('SummonBear', 'Bear Companion', ['BearCompanion'], ['CreatesCompanion']), { ...summon('Hammer', 'Forge Hammer', []), minions: undefined }];
const GEMS: GemSet = { ...SET, gems: { ...SET.gems!, gems: SKILLS.map(row) }, skills: { ...SET.skills!, skills: SKILLS } };
const grp = (a: ActiveEntry, level: number, extra: Partial<OffenceSkill> = {}): OffenceSkill => ({ name: a.name, level, supports: [], enabled: true, set1: true, set2: true, slot: null, source: null, gemId: 'G/' + a.effect, ...extra });
const off = (...groups: OffenceSkill[]): Offence => ({ main: 1, weaponSet: 1, groups, weapon: null, stats: {}, offhand: null });
const nested = off(grp(SKILLS[3], 10, { extras: [{ name: SKILLS[0].name, level: 7, gemId: 'G/' + SKILLS[0].effect }] }));
const card = (o: Offence | undefined, m: MinionData | null = MINIONS, c: ConstantsData | null = C): string => renderToStaticMarkup(createElement(MinionCard, { offence: o, set: GEMS, minions: m, consts: c }));

describe('DX6b the Minion card', () => {
  it('shows a Skeletal Warrior step by step, with the total and what is not counted', () => {
    const h = card(off(grp(SKILLS[0], 20)));
    expect(h).toContain('<span class="dx-kind">Minion</span>');
    expect(h).toContain('? Unverified');
    expect(h).toContain('Skeletal Warrior Minion, gem level 20, minion level 40');
    for (const t of ['>142.8<', '>142.0<', '>1.00<', '>284.0<', 'spread +-30%: 99-185', 'ally damage at level 40: 204 x 0.7 (Skeletal Warrior damage)', 'x 2 skeletal warriors']) expect(h).toContain(t);
    expect(h).toContain('<tr class="tot"><td><b>x 2 skeletal warriors</b>');
    expect(h).toContain('Minion supports; Passive tree and gear lines');
    expect(h).toContain('Shown apart from your own damage, never added into it.');
    expect(h).toContain('hidden level scaling multiplier');
  });
  it('says why a minion cannot be worked out, and keeps the rest', () => {
    const h = card(off(grp(SKILLS[0], 20), grp(SKILLS[1], 5), grp(SKILLS[2], 5)));
    expect(h).toContain('Skeletal Arsonist Minion, gem level 5</h4>');
    expect(h).toContain('This minion fights with its own skills, not a basic attack: not worked out yet.');
    expect(h).toContain('Companions need the monster list, which is not fetched yet: not worked out.');
    expect(h).toContain('>284.0<');
    expect(card(off(grp(SKILLS[0], 20)), null, null)).toContain('The minion data is not here yet.');
  });
  it('is not there without a minion skill, and counts a skill once', () => {
    expect(card(off(grp(SKILLS[3], 10)))).toBe('');
    expect(card(undefined)).toBe('');
    expect(card(off(grp(SKILLS[0], 20, { enabled: false })))).toBe('');
    expect(card(off(grp(SKILLS[0], 20, { source: 'Sadist' })))).toBe('');
    expect(card(nested)).toContain('gem level 7, minion level 14');
    expect(minionUses(off(grp(SKILLS[0], 20), grp(SKILLS[0], 3)), GEMS, MINIONS, C)).toHaveLength(1);
  });
  it('loads the two saved files from the game folder, and is drawn after the Damage over time card', async () => {
    const seen: string[] = [];
    const fake = (async (url: string) => {
      seen.push(url);
      return { ok: false, text: async () => '' };
    }) as unknown as typeof fetch;
    expect(await loadMinionFiles(fake)).toEqual({ minions: null, consts: null });
    expect(seen).toEqual(['game/minions.json', 'game/constants.json']);
    expect(offenceSrc).toContain("import DotCard from './offence/DotMinionCards';");
    expect(offenceSrc).toContain('<DotCard offence={character.offence}');
    expect(wrapSrc.indexOf('<MinionCard')).toBeGreaterThan(wrapSrc.indexOf('<DotCard'));
  });
});
