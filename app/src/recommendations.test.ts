// REC1a: the Recommendations engine, on small in-test gem data and the defence test builds.
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import cahon from './defence/__fixtures__/cahon-invoker-72.json';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import type { CharacterLike } from './defence/view';
import type { ActiveEntry, GemData, GemEntry, SupportEntry } from './gemDataLib';
import { rulesFor } from './gemRulesLib';
import type { GemRules } from './gemRulesLib';
import type { GearItem } from './gear';
import type { GemSet } from './offence/gemLoader';
import type { Offence } from './offence/skills';
import { buildRecommendations, defenceGaps, gearStatsForSkill, searchSkills, skillOptions, supportsForSkill, weakestGear } from './recommendations';
import type { RecCharacter } from './recommendations';

const pack = loadPack(JSON.parse(raw10));
const ch = (f: unknown): CharacterLike => f as CharacterLike;
const st = (stat: string, values: number | number[]) => ({ stat, values });
const skill = (name: string, types: string[]): ActiveEntry => ({ effect: name.split(' ').join('') + 'Player', name, types, castTime: 1, levels: {}, sets: [{ label: name, flags: [], stats: [] }] });
const sup = (name: string, requires: string[], stats: ReturnType<typeof st>[] = []): SupportEntry => ({ effect: 'Support' + name.split(' ').join('') + 'Player', name, family: name, requires, excludes: [], adds: [], stats, flags: [] });
const gem = (e: { effect: string; name: string }, support: boolean, tags: string[], req: [number, number, number], weapons: string[] = []): GemEntry => ({ id: 'G/' + e.name, name: e.name, effect: e.effect, support, gemType: '', tags, tier: 1, req, maxLevel: support ? 1 : 20, weapons });

const NOVA = skill('Ice Nova', ['Spell', 'Area', 'Cold']);
const SPARK = skill('Spark', ['Spell', 'Projectile', 'Lightning']);
const SLAM = skill('Boneshatter', ['Attack', 'Melee', 'Physical']);
const CASCADE = sup('Spell Cascade', ['Area'], [st('support_spell_cascade_damage_+%_final', -30)]);
const FORK = sup('Fork', ['Projectile']);
const ECHO = sup('Spell Echo', ['Spell']);
const SKILLS = [NOVA, SPARK, SLAM];
const SUPS = [CASCADE, FORK, ECHO];
const TAGS: Record<string, string[]> = { 'Ice Nova': ['grants_active_skill', 'spell', 'area', 'cold'], Spark: ['spell', 'projectile', 'lightning'], Boneshatter: ['attack', 'melee', 'physical'] };
const STAMP = { schema: 1 as const, source: 's', commit: null, gemsCommit: null, dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f' };
const gems = [
  ...SKILLS.map((s) => gem(s, false, TAGS[s.name], s.name === 'Boneshatter' ? [100, 0, 0] : [0, 0, 100], s.name === 'Boneshatter' ? ['Two Hand Mace'] : [])),
  ...SUPS.map((s) => gem(s, true, ['support', 'spell', 'area'], [0, 0, 100])),
];
const DATA: GemData = { ...STAMP, counts: { gems: gems.length, supports: SUPS.length, skills: SKILLS.length }, prints: {}, supports: SUPS, gems };
const SET: GemSet = { gems: DATA, skills: { ...STAMP, skills: SKILLS }, rules: rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10'), verified: [], errors: [] };

const item = (slot: string, name: string, rarity: string, lines: string[], energyShield = 0): GearItem => ({ slot, name, base: name, rarity, quality: 0, itemLevel: 80, armour: 0, evasion: 0, energyShield, ward: 0, runes: [], corrupted: false, lines: lines.map((text) => ({ text, kind: 'explicit' })) }) as unknown as GearItem;

describe('REC1a defence gaps', () => {
  it('flags uncapped resistances and the weakest max hit, most urgent first', () => {
    const g = defenceGaps(ch(rolow), pack).gaps;
    const ids = g.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['res-fire', 'res-lightning', 'weakest-hit']));
    expect(ids).not.toContain('res-cold');
    expect(g.find((x) => x.id === 'res-lightning')!.priority).toBe('high');
    expect(g.find((x) => x.id === 'weakest-hit')!.title).toContain('Chaos');
    expect(g.every((x) => x.why.length > 10)).toBe(true);
    expect(g[0].priority).toBe('high');
  });
  it('flags a small pool and explains an empty character', () => {
    expect(defenceGaps(ch(cahon), pack).gaps.map((x) => x.id)).toContain('pool');
    expect(defenceGaps({ level: 50 }, pack)).toEqual({ gaps: [], note: expect.any(String) });
  });
});

describe('REC1a weakest gear', () => {
  const gear = [
    item('Ring 1', 'Bare Ring', 'RARE', ['+12 to Dexterity']),
    item('Helmet', 'Good Helm', 'RARE', ['+80 to maximum Life', '+30% to Fire Resistance', '+20% to Cold Resistance']),
    item('Boots', 'Fast Boots', 'RARE', ['+80 to maximum Life', '30% increased Movement Speed', '+10 to Strength']),
    item('Weapon 1', 'Stick', 'RARE', ['+1 to Level']),
    item('Belt', 'Plain Belt', 'RARE', ['+60 to maximum Life', '+10 to Strength', '+25% to Cold Resistance']),
  ];
  it('ranks the weakest slot first with reasons and ignores weapons', () => {
    const w = weakestGear(gear);
    expect(w[0]).toMatchObject({ slot: 'Ring 1', priority: 'high' });
    expect(w[0].reasons.slice(0, 2)).toEqual(['no Life or Energy Shield', 'no resistances']);
    expect(w.map((x) => x.slot)).toEqual(['Ring 1', 'Boots']);
    expect(weakestGear(undefined)).toEqual([]);
  });
});

describe('REC1a gear stats and supports for a skill', () => {
  it('reads the real tags of the skill and groups the stats', () => {
    const nova = gearStatsForSkill(SET, 'Ice Nova');
    const names = nova.stats.map((s) => s.stat);
    expect(names).toContain('% increased Cold Damage');
    expect(names).toContain('% increased Cast Speed');
    expect(names).toContain('% increased Area of Effect');
    expect(names).not.toContain('% increased Attack Speed');
    expect(nova.stats.find((s) => s.stat === '% increased Cold Damage')).toMatchObject({ group: 'weapon', priority: 'high' });
    const slam = gearStatsForSkill(SET, 'Boneshatter').stats.map((s) => s.stat);
    expect(slam).toEqual(expect.arrayContaining(['% increased Attack Speed', 'Weapon: Two Hand Mace']));
    expect(slam).not.toContain('% increased Cast Speed');
    expect(gearStatsForSkill(SET, 'Nope')).toEqual({ found: false, skill: 'Nope', tags: [], stats: [] });
  });
  it('lists the supports that fit, damage first, and marks the linked ones', () => {
    const r = supportsForSkill(SET, 'Ice Nova', ['Spell Echo']);
    expect(r.picks.map((p) => p.name)).toEqual(['Spell Cascade', 'Spell Echo']);
    expect(r.picks.map((p) => [p.priority, p.linked])).toEqual([['high', false], ['low', true]]);
    expect(supportsForSkill(SET, 'Spark', []).picks.map((p) => p.name)).toEqual(['Fork', 'Spell Echo']);
  });
  it('flags a linked support that does not fit, adds no damage or is unknown', () => {
    const r = supportsForSkill(SET, 'Ice Nova', ['Fork', 'Spell Echo', 'Mystery']);
    expect(r.issues.map((i) => i.name)).toEqual(['Fork', 'Mystery']);
    expect(r.issues[0].issue).toContain('does not fit');
  });
});

describe('REC1a the unified view', () => {
  const offence = { main: 2, groups: [{ name: 'Spark', level: 20, supports: ['Fork'], enabled: true }, { name: 'Ice Nova', level: 20, supports: ['Spell Cascade'], enabled: true }, { name: 'Off Skill', level: 1, supports: [], enabled: false }] } as unknown as Offence;
  const c: RecCharacter = { ...(rolow as unknown as RecCharacter), level: 80, mainSkill: 'Ice Nova', offence, gear: [item('Ring 1', 'Bare Ring', 'RARE', ['+12 to Dexterity'])] };
  it('lists the build skills first and then every active gem, and searches them', () => {
    const o = skillOptions(c, SET);
    expect(o.map((x) => x.name + ':' + x.source)).toEqual(['Spark:build', 'Ice Nova:build', 'Boneshatter:gem']);
    expect(o.find((x) => x.main)!.name).toBe('Ice Nova');
    expect(searchSkills(o, 'bone').map((x) => x.name)).toEqual(['Boneshatter']);
  });
  it('defaults to the main skill and updates when another skill is picked', () => {
    const a = buildRecommendations({ character: c, pack, set: SET });
    expect(a.skill).toBe('Ice Nova');
    expect(a.supports!.picks.find((p) => p.name === 'Spell Cascade')!.linked).toBe(true);
    expect(a.gearStats!.stats.map((s) => s.stat)).toContain('% increased Cold Damage');
    expect([a.defence.gaps.length > 0, a.gear[0].slot, a.passives]).toEqual([true, 'Ring 1', null]);
    const b = buildRecommendations({ character: c, pack, set: SET, skill: 'Boneshatter', advice: { status: 'ok', base: 1, candidates: [], reached: 0 } });
    expect(b.gearStats!.stats.map((s) => s.stat)).toContain('Weapon: Two Hand Mace');
    expect(b.supports!.picks).toEqual([]);
    expect(b.passives).toEqual({ status: 'ok', top: [] });
  });
});
