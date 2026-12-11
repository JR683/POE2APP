// BPICONS1a: Build Planner skills in look C with stats: numbers from the existing engine, support words with an honest mark, stacked cards.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import css from './styles.css?raw';
import rowSrc from './PlanSkills.tsx?raw';
import plannerSrc from './BuildPlanner.tsx?raw';
import type { PlanSkill } from './buildFileLib';
import { loadPack } from './defence/pack';
import { parseGameIndex, trimBases } from './gameDataLib';
import { SkillRow } from './PlanSkills';
import type { GemSet } from './offence/gemLoader';
import { planSkillsView, statWords, supportLine } from './offence/planSkillsView';
import type { PlanGame } from './offence/planSkillsView';
import type { Offence } from './offence/skills';
import type { SkillData } from './skillDataLib';

const bases = trimBases({ fm: { domain: 'item', release_state: 'released', name: 'Flanged Mace', item_class: 'One Hand Mace', properties: { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 } } });
const index = parseGameIndex(JSON.stringify({ schema: 1, source: 's', fetchedAt: 't', dataPatch: '1.0.0', currentPatch: '1.0.0', counts: { bases: 1, weapons: 1 }, errors: [] }));
const sk = (name: string, mult: number[], speed: number, cooldown: number) => ({ name, part: name, weapons: ['One Hand Mace'], mult, speed, cooldown, uses: 1 });
const skills = { schema: 1, source: 's', commit: null, skills: [sk('Forge Hammer', [3.54], -30, 8), sk('Earthshatter', [0.82], -20, 0)] } as unknown as SkillData;
const sup = (name: string, stat: string, values: number, flags: string[] = []) => ({ effect: name, name, family: name, requires: [], excludes: [], adds: [], flags, stats: [{ stat, values }] });
const rule = (effect: string, stat: string) => ({ id: stat, effect, stats: [stat], patchFrom: '0.1.0', confidence: 'confirmed' });
const gems = { gems: { supports: [sup('Rapid Attacks II', 'attack_speed_+%', 25), sup('Aftershock II', 'slam_aftershock_chance_%', 35), sup('Brutality II', 'support_brutality_physical_damage_+%_final', 30, ['deal_no_elemental_damage'])] },
  rules: [rule('speedInc', 'attack_speed_+%'), rule('more', 'support_brutality_physical_damage_+%_final')] } as unknown as GemSet;
const game: PlanGame = { bases, index, skills, gems, pack: loadPack(JSON.parse(raw10)) };
const O = { main: 1, weaponSet: 2, offhand: null, stats: {}, groups: [],
  weapon: { slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, lines: ['298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'] } } as unknown as Offence;
const S = (id: string, name: string, level: number, sups: string[]): PlanSkill => ({ id, name, level, note: '', supports: sups.map((n) => ({ id: n, name: n, note: '' })) });
const SKILLS = [S('FH', 'Forge Hammer', 10, ['Aftershock II', 'Brutality II', 'Fist Of Kalguur']), S('ES', 'Earthshatter', 9, ['Rapid Attacks II']), S('GP', 'Grim Pillars', 17, [])];
const D = String.fromCharCode(8211);

describe('BPICONS1a Build Planner skills', () => {
  it('words support stats and marks each support honestly', () => {
    expect([statWords('base_skill_area_of_effect_+%', 45), statWords('support_overpower_damage_+%_final', -50), statWords('some_new_stat', 7)]).toEqual(['+45% area of effect', '50% less damage', 'some new stat: 7']);
    expect(supportLine('Brutality II', 1, gems)).toEqual({ name: 'Brutality II', text: '30% more physical damage; deals no elemental damage', mark: 'partly' });
    expect(['Rapid Attacks II', 'Aftershock II', 'Fist Of Kalguur'].map((n) => supportLine(n, 1, gems).mark)).toEqual(['counted', 'not', 'nodata']);
  });
  it('works out weapon attacks with the cooldown, and says why others have none', () => {
    const v = planSkillsView(SKILLS, O, game);
    expect(v.get('FH')?.stats?.summary).toBe(`Hit 761${D}1,133, DPS 118.4`);
    expect(v.get('FH')?.stats?.rows.map((r) => r.label).join()).toBe('Physical hit,Average hit,Attack speed,Critical hit chance,Cooldown,Damage a second (DPS)');
    expect(v.get('FH')?.stats?.rows[4]).toEqual({ label: 'Cooldown', value: '8 s', sub: 'at most 0.125 uses a second' });
    expect(v.get('ES')?.stats?.summary).toBe(`Hit 176${D}262, DPS 326.4`);
    expect(v.get('GP')).toMatchObject({ stats: null, why: 'Damage not worked out for this kind of skill yet.' });
    expect([planSkillsView(SKILLS, undefined, game).get('FH')?.why, planSkillsView(SKILLS, O, null).get('FH')?.why]).toEqual(['Import your character to see its numbers.', 'Loading the game data.']);
  });
  it('draws look C: gem ring, support chain, Stats button, numbers only when open', () => {
    const row = (open: boolean) => renderToStaticMarkup(createElement(SkillRow, { s: SKILLS[0], v: planSkillsView(SKILLS, O, game).get('FH')!, index: null, note: 'my note', open }));
    for (const t of ['bp-gem gem-ring-w', 'bp-chain', 'Fist Of Kalguur', '>Stats</button>', 'DPS 118.4', 'my note']) expect(row(false)).toContain(t);
    expect(row(false)).not.toContain('Average hit');
    for (const t of ['Hide stats', '947.0', 'a slam to cause an aftershock', 'not in the damage number yet', 'partly counted', 'no data for this support']) expect(row(true)).toContain(t);
  });
  it('stacks Skills under Passives, with plain JSX and its styles', () => {
    expect(plannerSrc).toContain('<div className="def-grid plan-stack">');
    const lines = rowSrc.split(String.fromCharCode(10));
    expect(lines.filter((l) => (l.includes('//') && !l.trimStart().startsWith('//')) || l.trimEnd().endsWith('=>'))).toEqual([]);
    for (const c of ['.plan .plan-stack {', '.plan .bp-gem {', '.plan .bp-mk-not', '.plan .bp-detail {']) expect(css).toContain(c);
  });
});
