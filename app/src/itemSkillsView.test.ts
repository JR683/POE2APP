import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import ItemSkillsCard from './ItemSkillsCard';
import { OffenceBody } from './OffenceView';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import { parseGameIndex, trimBases } from './gameDataLib';
import { itemSkillRows } from './offence/itemSkillsView';
import { findOffence } from './offence/skills';
import type { ItemSkill, SkillData } from './skillDataLib';

const gem = (name: string, id: string, level: number) => `<Gem enabled="true" gemId="Metadata/Items/Gems/${id}" level="${level}" nameSpec="${name}" skillId="${id}Player"/>`;
const sk = (attrs: string, ...gems: string[]) => `<Skill ${attrs}>${gems.join('')}</Skill>`;
const xml = `<PathOfBuilding2><Build mainSocketGroup="1"/><Skills activeSkillSet="1"><SkillSet id="1">
${sk('enabled="true" slot="Weapon 1 Swap" source="Item:14:Sadist&apos;s Mercy, Flanged Mace"', gem('Harbinger of Madness', 'SkillGemHarbinger', 3))}
${sk('enabled="true" slot="Weapon 2 Swap" source="Item:2:Nightfall, Tower Shield"', gem('Soaring Midnight', 'SkillGemSoaring', 3))}
${sk('enabled="true" slot="Weapon 2 Swap" source="Item:2:Nightfall, Tower Shield"', gem('Raise Shield', 'SkillGemRaiseShield', 1))}
${sk('enabled="true" source="Default Attack"', gem('Mace Strike', 'SkillGemMaceStrike', 1))}
${sk('enabled="true" slot="Helmet" source="Item:3:Crown of Embers, Iron Circlet"', gem('Fire Wall', 'SkillGemFireWall', 5))}
${sk('enabled="false" slot="Ring 1" source="Item:5:Glass Band, Sapphire Ring"', gem('Ice Nova', 'SkillGemIceNova', 4))}
${sk('enabled="true" slot="Weapon 1 Swap" source="Item:14:Sadist&apos;s Mercy, Flanged Mace"', gem('Harbinger of Madness', 'SkillGemHarbinger', 3))}
${sk('enabled="true"', gem('Forge Hammer', 'SkillGemForgeHammer', 10))}
</SkillSet></Skills></PathOfBuilding2>`;
const is = (p: Partial<ItemSkill> & Pick<ItemSkill, 'name' | 'kind'>): ItemSkill => ({ types: [], label: p.name, castTime: null, attackTime: null, mult: null, cooldown: null, crit: null, uses: null, constants: [], stats: [], ...p });
const data = (itemSkills?: ItemSkill[]): SkillData => ({
  schema: 1, source: 's', commit: 'abc1234', itemSkills,
  skills: [{ name: 'Mace Strike', part: 'Mace Strike', weapons: ['One Hand Mace'], mult: 1, speed: 0, cooldown: 0, uses: 1 }],
});
const ITEMS = [
  is({ name: 'Harbinger of Madness', kind: 'buff', stats: [{ stat: 'secondary_minimum_base_physical_damage', values: [9, 13, 17] }, { stat: 'secondary_maximum_base_physical_damage', values: [14, 19, 26] }] }),
  is({
    name: 'Soaring Midnight', kind: 'attack', attackTime: 1000, mult: [0.5, 0.55, 0.6], cooldown: 4, crit: 10, uses: 1,
    constants: [{ stat: 'projectile_base_number_of_targets_to_pierce', value: 3 }, { stat: 'active_skill_base_physical_damage_%_to_convert_to_cold', value: 50 }, { stat: 'off_hand_minimum_added_physical_damage_per_15_shield_armour', value: 6 }, { stat: 'off_hand_maximum_added_physical_damage_per_15_shield_armour', value: 10 }],
    stats: [{ stat: 'off_hand_weapon_minimum_physical_damage', values: [2, 4, 6] }, { stat: 'off_hand_weapon_maximum_physical_damage', values: [5, 9, 14] }],
  }),
  is({ name: 'Raise Shield', kind: 'block', attackTime: 550, mult: 0.8, crit: 5, constants: [{ stat: 'off_hand_minimum_added_physical_damage_per_5_shield_armour', value: 3 }, { stat: 'off_hand_maximum_added_physical_damage_per_5_shield_armour', value: 4 }] }),
];

describe('P10d Skills from items', () => {
  it('lists each enabled item or default skill once, in build order, with where it comes from', () => {
    const rows = itemSkillRows(findOffence(xml), data(ITEMS));
    expect(rows.map((r) => [r.name, r.level, r.from])).toEqual([['Harbinger of Madness', '3', "Sadist's Mercy"], ['Soaring Midnight', '3', 'Nightfall'], ['Raise Shield', '1', 'Nightfall'], ['Mace Strike', 'default', 'the game'], ['Fire Wall', '5', 'Crown of Embers']]);
  });
  it('says what a buff is and gives its own hit part at the skill level, without calling it DPS', () => {
    const r = itemSkillRows(findOffence(xml), data(ITEMS))[0];
    expect([r.chip, r.tone]).toEqual(['Damage, not a DPS skill', 'derived']);
    expect(r.text).toBe('A buff or ongoing skill: it does not attack by itself, so it has no damage per second here. Its own hit part is 17 to 26 physical (base, before your modifiers).');
    const low = itemSkillRows(findOffence(xml.replace('level="3" nameSpec="Harbinger', 'level="1" nameSpec="Harbinger')), data(ITEMS))[0];
    expect(low.text).toContain('9 to 14 physical');
  });
  it('gives a shield-throw style attack its numbers and says it is not worked out', () => {
    const r = itemSkillRows(findOffence(xml), data(ITEMS))[1];
    expect([r.chip, r.tone]).toEqual(['Damage, not worked out yet', 'unverified']);
    expect(r.text).toBe('Hits for 0.6 times its base damage. Base 6 to 14 physical, plus 6 to 10 physical per 15 shield armour. 50% of the physical damage is converted to cold. Pierces 3 targets. 4 second cooldown, 10% critical hit chance, 1 second attack time. Not worked out yet.');
  });
  it('calls a block skill a block skill, even though its file also lists an attack', () => {
    const r = itemSkillRows(findOffence(xml), data(ITEMS))[2];
    expect([r.chip, r.tone]).toEqual(['Block skill', 'assumed']);
    expect(r.text).toBe('A block skill: it blocks incoming hits while it is active. It also has a hit part (0.8 times, 5% critical hit chance, plus 3 to 4 physical per 5 shield armour); that is not worked out.');
  });
  it('sends the default attack to the weapon engine, and says so plainly when the data has no numbers', () => {
    const rows = itemSkillRows(findOffence(xml), data(ITEMS));
    expect([rows[3].chip, rows[3].tone]).toEqual(['Damage, weapon attack', 'confirmed']);
    expect(rows[4]).toMatchObject({ chip: 'Not in the skill data', tone: 'assumed' });
    const old = itemSkillRows(findOffence(xml), data());
    expect(old.map((r) => r.chip)).toEqual(['Not in the skill data', 'Not in the skill data', 'Not in the skill data', 'Damage, weapon attack', 'Not in the skill data']);
    expect(itemSkillRows(findOffence(xml), null)[3].chip).toBe('Not in the skill data');
    expect(itemSkillRows(undefined, data(ITEMS))).toEqual([]);
  });
  it('invents nothing: a buff with no damage numbers is just a buff', () => {
    const r = itemSkillRows(findOffence(xml), data([is({ name: 'Harbinger of Madness', kind: 'buff' })]))[0];
    expect([r.chip, r.text]).toEqual(['Buff', 'A buff or ongoing skill: it does not attack by itself, so it has no damage per second here.']);
  });
  it('draws the card with a chip and the plain words under each skill, and nothing when there are no rows', () => {
    const rows = itemSkillRows(findOffence(xml), data(ITEMS));
    const h = renderToStaticMarkup(createElement(ItemSkillsCard, { rows })).replace(/&#x27;/g, "'");
    expect(h).toContain('Skills from items');
    expect(h).toContain('PoB2 skill files');
    expect(h).toContain("<td>Sadist's Mercy</td>");
    expect(h).toContain('<span class="cf cf-derived">Damage, not a DPS skill</span>');
    expect(h).toContain('<small class="iv-under">A block skill');
    expect(renderToStaticMarkup(createElement(ItemSkillsCard, { rows: [] }))).toBe('');
  });
  it('sits on the Offence tab between the main cards and Skills in this build', () => {
    const one = loadPack(JSON.parse(raw10));
    const set: PackSet = { packs: [{ id: one.id, file: `${one.id}.json`, label: '1.0', isDefault: true, patch: one.patch, pack: one }], errors: [] };
    const index = parseGameIndex(JSON.stringify({ schema: 1, source: 's', fetchedAt: 't', dataPatch: '0.5.5.10', currentPatch: '0.5.5.10', counts: { bases: 0 }, errors: [] }));
    const page = (x: string, sk: SkillData | null) => renderToStaticMarkup(createElement(OffenceBody, { character: { offence: findOffence(x) }, set, game: { bases: trimBases({}), index, skills: sk } }));
    const h = page(xml, data(ITEMS));
    expect(h.split('Skills from items')).toHaveLength(2);
    expect(h.indexOf('Weapon:')).toBeLessThan(h.indexOf('Skills from items'));
    expect(h.indexOf('Skills from items')).toBeLessThan(h.indexOf('Skills in this build'));
    expect(page(xml.replace(/ source="[^"]*"/g, ''), data(ITEMS))).not.toContain('Skills from items');
  });
});
