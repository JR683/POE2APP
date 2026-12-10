import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import css from './styles.css?raw';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import { parseGameIndex, trimBases } from './gameDataLib';
import { OffenceBody } from './OffenceView';
import { buildAltView } from './offence/altView';
import { altSkills, loadSkills, skillHit } from './offence/skillMaths';
import type { Offence } from './offence/skills';
import { buildOffenceView } from './offence/view';
import type { WeaponStats } from './offence/weapon';
import type { SkillData, SkillEntry } from './skillDataLib';

const one = loadPack(JSON.parse(raw10));
const set: PackSet = { packs: [{ id: one.id, file: `${one.id}.json`, label: '1.0 (current)', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const pack = set.packs[0].pack;
const bases = trimBases(Object.fromEntries([['Flanged Mace', { domain: 'item', release_state: 'released', name: 'Flanged Mace', item_class: 'One Hand Mace', properties: { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 } }]]));
const index = parseGameIndex(JSON.stringify({ schema: 1, source: 's', fetchedAt: 't', dataPatch: '0.5.5.10', currentPatch: '0.5.5.10', counts: { bases: 1, weapons: 1 }, errors: [] }));
const MACE = ['One Hand Mace', 'Two Hand Mace'];
const entry = (name: string, weapons: string[], mult: number | number[], speed: number, cooldown: number): SkillEntry => ({ name, part: name === 'Forge Hammer' ? 'Impact' : name, weapons, mult, speed, cooldown, uses: 1 });
const skills: SkillData = { schema: 1, source: 's', commit: null, skills: [
  entry('Forge Hammer', MACE, [1.85, 2.04, 2.24, 2.44, 2.64, 2.83, 3.03, 3.21, 3.37, 3.54], -30, 8), entry('Leap Slam', MACE, 1.1, 0, 0), entry('Shred', ['Talisman'], 0.4, 100, 0),
] };
const g = (name: string, level: number, supports: string[], set2 = true) => ({ name, level, supports, enabled: true, set1: true, set2, slot: null, source: null });
const ROLOW: Offence = {
  main: 1, weaponSet: 2, offhand: null,
  groups: [g('Harbinger of Madness', 18, ['Freeze']), g('Forge Hammer', 10, ['Stun II', 'Fiery Death']), g('Leap Slam', 9, [], false), g('Shred', 5, []), g('Raise Shield', 1, [])],
  weapon: { slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20, lines: ['298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'] },
  stats: { AverageHit: 1052.49, Speed: 0, TotalDPS: 0, CombinedDPS: 0, FullDPS: 0 },
};
const CABRA: Offence = { ...ROLOW, stats: { AverageDamage: 5551.457, Speed: 5.2, TotalDPS: 28867.577, CombinedDPS: 28868.143 } };
const body = (o: Offence, sk: SkillData | null = skills, pick: string | null = null) =>
  renderToStaticMarkup(createElement(OffenceBody, { character: { offence: o }, set, game: { bases, index, skills: sk }, initialPick: pick }));
const W = { damage: { physical: { min: 200, max: 300, dps: 0 } }, attackRate: 2 } as unknown as WeaponStats;

describe('O5b other skills on the Offence tab', () => {
  it('works a weapon attack out: multiplier at the gem level, speed change, cooldown limit', () => {
    const f = skillHit(skills.skills[0], 10, W);
    expect([f.mult, f.avgHit, f.freeRate, f.rate, f.dps]).toEqual([3.54, 885, 1.4, 0.125, 110.625]);
    expect(skillHit(skills.skills[0], 99, W).mult).toBe(3.54);
    const l = skillHit(skills.skills[1], 9, W);
    expect([l.avgHit, l.rate, l.dps]).toEqual([275, 2, 550]);
  });
  it('offers only skills that are on, in the weapon set of the main skill, and fit the weapon', () => {
    const list = altSkills(ROLOW, skills, 'One Hand Mace', W);
    expect(list.map((a) => a.hit.name)).toEqual(['Forge Hammer']);
    expect(altSkills(ROLOW, skills, 'Talisman', W).map((a) => a.hit.name)).toEqual(['Shred']);
    expect(altSkills(ROLOW, null, 'One Hand Mace', W)).toEqual([]);
    expect(altSkills(ROLOW, skills, null, W)).toEqual([]);
  });
  it('explains when nothing can be offered, and stays quiet when Path of Building worked the skill out', () => {
    const main = (o: Offence) => buildOffenceView({ offence: o }, bases, index, pack).main;
    expect(buildAltView(main(ROLOW), { offence: ROLOW }, bases, index, pack, null).reason).toContain('Skill data has not been imported yet');
    expect(buildAltView(main(ROLOW), { offence: { ...ROLOW, groups: [ROLOW.groups[0]] } }, bases, index, pack, skills).status).toBe('no-match');
    expect(buildAltView(main(ROLOW), { offence: { ...ROLOW, weapon: null } }, bases, index, pack, skills).status).toBe('no-weapon');
    expect(buildAltView(main(CABRA), { offence: CABRA }, bases, index, pack, skills).status).toBe('none');
  });
  it('shows the offer under the gold box, then the skill numbers and a way back', () => {
    const h = body(ROLOW);
    expect(h).toContain('<b>Path of Building did not work out DPS for Harbinger of Madness.</b>');
    expect(h).toContain('Forge Hammer · ');
    expect(h).not.toContain('Leap Slam · ');
    expect(h).not.toContain('Shred · ');
    const p = body(ROLOW, skills, 'Forge Hammer');
    for (const s of ['Forge Hammer', 'Level 10 · Impact', 'Hit (average)', '947', 'one every 8 s (cooldown)', 'skill and weapon only', '118.4', 'Supports not counted: Stun II, Fiery Death.', '? Unverified', 'Back to Path of Building&#x27;s main skill', 'Cooldown: 8 s allows 0.125 uses a second']) expect(p).toContain(s);
    expect(p).not.toContain('did not work out DPS');
    expect(body(ROLOW, null)).toContain('Skill data has not been imported yet');
    expect(body(CABRA)).not.toContain('off-alt');
  });
  it('reads our own skills file, never throws, and has the CSS', async () => {
    const ok = await loadSkills((async () => ({ ok: true, text: async () => JSON.stringify(skills) })) as unknown as typeof fetch);
    expect(ok?.skills).toHaveLength(3);
    expect(await loadSkills((async () => ({ ok: false })) as unknown as typeof fetch)).toBeNull();
    expect(await loadSkills((async () => { throw new Error('x'); }) as unknown as typeof fetch)).toBeNull();
    for (const s of ['.def .off-alt', '.def .off-btn', '.def .tiles.off-tiles.off-tiles3']) expect(css).toContain(s);
  });
});
