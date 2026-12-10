import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { checkPack, findRule, loadPack } from '../defence/pack';
import { loadCharacter, parsePobXml, saveCharacter } from '../pobImport';
import type { Store } from '../pobImport';
import { cleanOffence, findOffence } from './skills';
import { weaponStats } from './weapon';
import type { WeaponBase } from './weapon';

const one = loadPack(JSON.parse(raw10));
const IDS = ['weapon.local_physical', 'weapon.quality', 'weapon.added_damage', 'weapon.attack_speed', 'weapon.crit', 'weapon.tooltip_dps'];
// Base numbers as RePoE has them (game data brings them in O2): Flanged Mace 45-67, 645 ms, 5%; Wildwood Talisman 67-112, 800 ms, 8%.
const MACE: WeaponBase = { physMin: 45, physMax: 67, attackTimeMs: 645, critPct: 5 };
const WILDWOOD: WeaponBase = { physMin: 67, physMax: 112, attackTimeMs: 800, critPct: 8 };
const SADIST = ['Bonded: Adds 6 to 10 Physical Damage to Attacks', 'Bonded: Adds 6 to 10 Fire damage to Attacks', '+12 to Strength', '298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'];
const SOUL = ['36% increased Physical Damage', 'Bonded: 40% increased effect of Fully Broken Armour', '229% increased Physical Damage', '+152 to Accuracy Rating', 'Leeches 7.18% of Physical Damage as Mana', 'Adds 33 to 57 Cold Damage'];
const w = (lines: string[], quality = 0) => ({ quality, lines });

describe('O1b weapon rules', () => {
  it('both packs carry the six rules as community-tested, sourced from Item.lua and CalcOffence.lua at one commit', () => {
    for (const raw of [raw10, raw05]) {
      expect(checkPack(JSON.parse(raw))).toEqual([]);
      const pk = loadPack(JSON.parse(raw));
      for (const id of IDS) expect([id, findRule(pk, id)?.confidence]).toEqual([id, 'community-tested']);
      for (const [k, f] of [['pob2-item', 'Classes/Item.lua'], ['pob2-offence', 'Modules/CalcOffence.lua']]) expect(pk.refs[k].url).toBe(`https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/0ed218c5477844352ee8b1465ae895a64245a6e1/src/${f}`);
    }
  });
});

describe('O1b weapon numbers against Path of Building', () => {
  it("rolow's Sadist's Mercy: 215 to 320, 1.86 a second, 10.48% critical, 497.6 DPS", () => {
    const s = weaponStats(w(SADIST, 20), MACE, one)!;
    expect([s.damage.physical?.min, s.damage.physical?.max, s.attackRate, s.critChance]).toEqual([215, 320, 1.86, 10.48]);
    expect(s.physicalDps).toBeCloseTo(497.55, 6);
    expect([s.totalDps, s.elementalDps, Object.keys(s.damage)]).toEqual([s.physicalDps, 0, ['physical']]);
    expect(s.notCounted).toEqual(SADIST.slice(0, 2));
    expect([s.ruleIds, s.confidence]).toEqual([['weapon.local_physical', 'weapon.quality', 'weapon.attack_speed', 'weapon.crit', 'weapon.tooltip_dps'], 'community-tested']);
  });
  it("Cabrakankan's Soul Chant: 490.0 + 56.3 = 546.3 DPS, 8% critical, in both packs", () => {
    for (const pk of [one, loadPack(JSON.parse(raw05))]) {
      const s = weaponStats(w(SOUL, 20), WILDWOOD, pk)!;
      expect([s.damage.physical?.min, s.damage.physical?.max, s.damage.cold?.min, s.damage.cold?.max, s.attackRate, s.critChance]).toEqual([293, 491, 33, 57, 1.25, 8]);
      expect([s.physicalDps, s.elementalDps, s.totalDps]).toEqual([490, 56.25, 546.25]);
      expect(s.used.map((u) => u.rule)).toEqual(['weapon.local_physical', 'weapon.local_physical', 'weapon.added_damage']);
      expect(s.notCounted).toEqual([SOUL[1], SOUL[4]]);
    }
  });
  it('a plain weapon is its base; reduced lines take away; lines not local to the weapon are listed, not counted', () => {
    const plain = weaponStats(w([]), MACE, one)!;
    expect([plain.damage.physical?.max, plain.attackRate, plain.critChance, plain.ruleIds.length]).toEqual([67, 1.55, 5, 4]);
    const s = weaponStats(w(['10% reduced Attack Speed', '20% reduced Physical Damage', '50% increased Critical Hit Chance', 'Adds 10 to 20 Physical Damage', 'Adds 5 to 9 Fire Damage to Attacks', '15% increased Attack Speed with Maces']), MACE, one)!;
    expect([s.attackRate, s.damage.physical?.min, s.damage.physical?.max, s.critChance, s.damage.fire]).toEqual([1.4, 44, 70, 7.5, undefined]);
    expect(s.notCounted).toEqual(['Adds 5 to 9 Fire Damage to Attacks', '15% increased Attack Speed with Maces']);
  });
  it('the pack drives the maths, and nothing is guessed', () => {
    const p = JSON.parse(raw10);
    p.rules.find((r: { id: string }) => r.id === 'weapon.attack_speed').params.roundDigits = 1;
    expect(weaponStats(w(['20% increased Attack Speed']), MACE, loadPack(p))?.attackRate).toBe(1.9);
    p.rules = p.rules.filter((r: { id: string }) => r.id !== 'weapon.crit');
    expect(weaponStats(w([]), MACE, loadPack(p))).toBeNull();
    expect(weaponStats(w([]), { ...MACE, attackTimeMs: 0 }, one)).toBeNull();
  });
});

const item = (id: number, ...rows: string[]) => `<Item id="${id}">${['Rarity: RARE', ...rows].join('\n')}</Item>`;
const dual = (second: string) => `<PathOfBuilding2><Build className="Warrior" level="80" mainSocketGroup="1"/><Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true" set1="true" set2="${second}"><Gem enabled="true" gemId="Metadata/Items/Gems/SkillGemX" level="1" nameSpec="X" skillId="XPlayer"/></Skill></SkillSet></Skills>
<Items activeItemSet="1">${item(4, 'Storm Edge', 'Boot Blade', 'Quality: 10', 'Implicits: 0', '40% increased Physical Damage')}${item(5, 'Dusk Guard', 'Buckler', 'Quality: 0', 'Implicits: 0', '+4% to Block chance', '+30 to maximum Life')}<ItemSet id="1" useSecondWeaponSet="${second}">
<Slot name="Weapon 1" itemId="4"/><Slot name="Weapon 2" itemId="5"/><Slot name="Weapon 1 Swap" itemId="5"/><Slot name="Weapon 2 Swap" itemId="4"/></ItemSet></Items></PathOfBuilding2>`;

describe('O1b the off hand is kept, small', () => {
  it('keeps the off hand of the weapon set the main skill uses, or none', () => {
    const a = findOffence(dual('false'));
    expect([a.weapon?.name, a.offhand?.name, a.offhand?.slot, a.offhand?.base, a.offhand?.lines]).toEqual(['Storm Edge', 'Dusk Guard', 'Weapon 2', 'Buckler', ['+4% to Block chance', '+30 to maximum Life']]);
    const b = findOffence(dual('true'));
    expect([b.weapon?.name, b.offhand?.name, b.offhand?.slot]).toEqual(['Dusk Guard', 'Storm Edge', 'Weapon 2 Swap']);
    expect(findOffence('<PathOfBuilding2><Build mainSocketGroup="1"/></PathOfBuilding2>').offhand).toBeNull();
  });
  it('is part of the saved character, and a character saved before has none', () => {
    const c = parsePobXml(dual('false'), new Date('2026-12-09T12:00:00Z'));
    const mem: Record<string, string> = {};
    const store: Store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => void (mem[k] = v), removeItem: (k) => void delete mem[k] };
    saveCharacter(c, store);
    expect([c.offence?.offhand?.name, loadCharacter(store)?.offence]).toEqual(['Dusk Guard', c.offence]);
    expect(cleanOffence({ groups: [], weapon: null, stats: {} })?.offhand).toBeNull();
  });
});
