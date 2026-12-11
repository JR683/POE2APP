import { describe, expect, it } from 'vitest';
import { loadCharacter, parsePobXml, saveCharacter } from '../pobImport';
import type { Store } from '../pobImport';
import { cleanOffence, findOffence } from './skills';

const gem = (name: string, id: string, level = 1, on = 'true') => `<Gem enabled="${on}" gemId="Metadata/Items/Gems/${id}" level="${level}" nameSpec="${name}" skillId="${id}Player"/>`;
const mace = [
  'Rarity: UNIQUE', "Sadist's Mercy", 'Flanged Mace', 'Quality: 20', 'Implicits: 2', '{enchant}{rune}Bonded: Adds 6 to 10 Physical Damage to Attacks', 'Grants Skill: Level 18 Harbinger of Madness',
  '{variant:1}10% increased Attack Speed', '{variant:2}20% increased Attack Speed', '298% increased Physical Damage', 'Selected Variant: 2', 'Corrupted',
].join('\n');
const staff = ['Rarity: RARE', 'Demon Bane', 'Voltaic Staff', 'Quality: 0', 'Implicits: 1', 'Grants Skill: Level 3 Lightning Bolt', '74% increased Spell Damage'].join('\n');
const stat = (s: string, v: string) => `<PlayerStat stat="${s}" value="${v}"/>`;
const build = (main: number, set1: string, set2: string) => `<PathOfBuilding2><Build className="Warrior" ascendClassName="Titan" level="80" mainSocketGroup="${main}">
${stat('TotalDPS', '0')}${stat('AverageHit', '1052.5')}${stat('Speed', '0')}${stat('Cooldown', '12')}${stat('Life', '1889')}${stat('Mana', 'nope')}${stat('TotalDPS', '99')}
</Build><Skills activeSkillSet="1"><SkillSet id="1">
<Skill enabled="true" set1="${set1}" set2="${set2}" slot="Weapon 1 Swap" source="Item:14:Sadist&apos;s Mercy, Flanged Mace">${gem('Harbinger of Madness', 'SkillGemHarbinger', 18)}${gem('Freeze', 'SupportGemFreeze')}${gem('Heft', 'SupportGemHeft', 1, 'false')}</Skill>
<Skill enabled="false">${gem('Shred', 'SkillGemShred', 5)}${gem('Rage III', 'SupportGemRage')}</Skill>
</SkillSet></Skills><Items activeItemSet="1"><Item id="4">${mace}</Item><Item id="5">${staff}</Item><ItemSet id="1"><Slot name="Weapon 1" itemId="5"/><Slot name="Weapon 1 Swap" itemId="4"/></ItemSet></Items></PathOfBuilding2>`;

describe('O1a skills, weapon and offence stats from the build', () => {
  it('keeps the skill groups: active gem, level, enabled supports, weapon sets and where the skill comes from', () => {
    const o = findOffence(build(1, 'false', 'true'));
    expect(o.main).toBe(1);
    expect(o.groups).toEqual([
      { name: 'Harbinger of Madness', level: 18, supports: ['Freeze'], supportIds: ['Metadata/Items/Gems/SupportGemFreeze'], supportLevels: [1], gemId: 'Metadata/Items/Gems/SkillGemHarbinger', enabled: true, set1: false, set2: true, slot: 'Weapon 1 Swap', source: "Item:14:Sadist's Mercy, Flanged Mace", sourceRarity: null },
      { name: 'Shred', level: 5, supports: ['Rage III'], supportIds: ['Metadata/Items/Gems/SupportGemRage'], supportLevels: [1], gemId: 'Metadata/Items/Gems/SkillGemShred', enabled: false, set1: true, set2: true, slot: null, source: null, sourceRarity: null },
    ]);
  });
  it('keeps support gem levels (O6c); a level that is not a number reads as 1', () => {
    const o = findOffence(build(1, 'false', 'true').replace('level="1" nameSpec="Freeze"', 'level="3" nameSpec="Freeze"'));
    expect(o.groups.map((g) => g.supportLevels)).toEqual([[3], [1]]);
    expect(cleanOffence({ groups: [{ name: 'a', supportLevels: [2, 'x', -1] }] })?.groups[0].supportLevels).toEqual([2, 1, 1]);
  });
  it('takes the main hand weapon of the weapon set the main skill uses, with tags and other variants dropped', () => {
    const o = findOffence(build(1, 'false', 'true'));
    expect(o.weaponSet).toBe(2);
    expect(o.weapon).toEqual({
      slot: 'Weapon 1 Swap', name: "Sadist's Mercy", base: 'Flanged Mace', rarity: 'UNIQUE', quality: 20,
      lines: ['Bonded: Adds 6 to 10 Physical Damage to Attacks', 'Grants Skill: Level 18 Harbinger of Madness', '20% increased Attack Speed', '298% increased Physical Damage', 'Selected Variant: 2'],
    });
    const w = findOffence(build(1, 'true', 'false'));
    expect([w.weaponSet, w.weapon?.slot, w.weapon?.name, w.weapon?.lines]).toEqual([1, 'Weapon 1', 'Demon Bane', ['Grants Skill: Level 3 Lightning Bolt', '74% increased Spell Damage']]);
  });
  it('keeps only the named stats, once each, zeros included, and nothing that is not a number', () => {
    expect(findOffence(build(1, 'false', 'true')).stats).toEqual({ TotalDPS: 0, AverageHit: 1052.5, Speed: 0, Cooldown: 12 });
  });
  it('has no weapon when the slot is empty, and no groups when there are none', () => {
    const o = findOffence('<PathOfBuilding2><Build mainSocketGroup="3"/><Items activeItemSet="1"><ItemSet id="1"><Slot name="Weapon 1" itemId="0"/></ItemSet></Items></PathOfBuilding2>');
    expect([o.main, o.weapon, o.groups, o.stats]).toEqual([3, null, [], {}]);
  });
  it('is part of the imported character, survives saving and loading, and holds no build code or xml', () => {
    const c = parsePobXml(build(1, 'false', 'true'), new Date('2026-12-09T12:00:00Z'));
    expect(c.offence?.groups[0].name).toBe('Harbinger of Madness');
    expect(JSON.stringify(c.offence)).not.toMatch(/[<>]/);
    const mem: Record<string, string> = {};
    const store: Store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => void (mem[k] = v), removeItem: (k) => void delete mem[k] };
    saveCharacter(c, store);
    expect(loadCharacter(store)?.offence).toEqual(c.offence);
  });
  it('cleans a saved character: unknown fields, long text and bad numbers go; a character saved before 0.21.0 has none', () => {
    const o = cleanOffence({ main: 2, weaponSet: 3, code: 'AAAA', groups: [{ name: 'x'.repeat(90), level: 'a', supports: ['Freeze', 5], xml: '<a/>' }, null], weapon: { slot: 'Weapon 1', name: 'W', base: 'B', rarity: 'RARE', quality: 5, lines: ['a', 7, 'y'.repeat(200)], extra: 1 }, stats: { Speed: 1.5, Life: 9, TotalDPS: Infinity } });
    expect(o).toEqual({
      main: 2, weaponSet: 1, groups: [{ name: 'x'.repeat(60), level: 0, supports: ['Freeze'], supportIds: [], supportLevels: [], gemId: null, enabled: true, set1: true, set2: true, slot: null, source: null, sourceRarity: null }],
      weapon: { slot: 'Weapon 1', name: 'W', base: 'B', rarity: 'RARE', quality: 5, lines: ['a', 'y'.repeat(140)] }, offhand: null, stats: { Speed: 1.5 },
    });
    expect([cleanOffence(undefined), cleanOffence({ groups: 'no' })]).toEqual([undefined, undefined]);
  });
});
