// P11c: maximum resistance lines, skill level lines, the ring pick per paste and the Dashboard's item fingerprint.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import { trimBases } from './gameDataLib';
import { itemKey } from './itemCheck';
import type { LastItem } from './itemCheck';
import { parseItem } from './itemParser';
import { sumLines } from './itemStats';
import { compareWeapon, levelGain } from './itemVsBuild';
import { compareDefence } from './itemVsDefence';
import { loadLastVs, ringPick, sameItem, saveLastVs } from './itemVsView';
import { LastItemBody } from './LastItem';
import type { Offence } from './offence/skills';
import type { SkillData, SkillEntry } from './skillDataLib';

const pack = loadPack(JSON.parse(raw10));
const entry = (name: string, itemClass: string, p: Record<string, unknown>) => [name, { domain: 'item', release_state: 'released', name, item_class: itemClass, tags: [], properties: p }] as const;
const mace = { attack_time: 645, critical_strike_chance: 500, physical_damage_min: 45, physical_damage_max: 67 };
const bases = trimBases(Object.fromEntries([entry('Flanged Mace', 'One Hand Mace', mace), entry('Gold Ring', 'Ring', {})]));
const text = (cls: string, base: string, mods: string[]) => `Item Class: ${cls}\nRarity: Rare\nDoom Grip\n${base}\n--------\nItem Level: 81\n--------\n${mods.join('\n')}\n`;
const mult = Array.from({ length: 40 }, (_, n) => 1 + n / 10);
const skill = (name: string, weapons: string[]): SkillEntry => ({ name, part: name, weapons, mult, speed: 0, cooldown: 0, uses: 1 });
const data = { schema: 1, source: 's', commit: null, skills: [skill('Boneshatter', ['One Hand Mace', 'Two Hand Mace']), skill('Shred', ['Talisman'])] } as SkillData;
const build = (main: string, lines: string[] = []): Offence => ({
  main: 1, weaponSet: 1, offhand: null, groups: [{ name: main, level: 18, supports: [], enabled: true, set1: true, set2: true, slot: null, source: null }],
  weapon: { slot: 'Weapon 1', name: 'Old Mace', base: 'Flanged Mace', rarity: 'RARE', quality: 0, lines }, stats: {},
});
const cmp = (o: Offence, mods: string[]) => compareWeapon({ offence: o, item: parseItem(text('One Hand Maces', 'Flanged Mace', mods), bases), bases, pack, skillData: data });
const character = {
  level: 80, config: { enemyColdPen: 3, enemyFirePen: 3, enemyLightningPen: 3, enemyPhysicalDamage: 965 },
  defence: { Life: 1889, Mana: 890, EnergyShield: 1339, Evasion: 2131, Armour: 16977, FireResist: 67, ColdResist: 75, ColdResistOverCap: 20, LightningResist: 57, ChaosResist: 37 },
  gear: [{ slot: 'Ring 1', name: 'Old Ring', base: 'Gold Ring', rarity: 'RARE', quality: 0, itemLevel: 82, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, lines: [] }],
};

describe('P11c maximum resistances', () => {
  it('reads one, all elemental and all maximum resistance lines', () => {
    const r = sumLines(['+3% to Maximum Fire Resistance', '+2% to all Maximum Elemental Resistances', '+1% to all Maximum Resistances (rune)']);
    expect([r.sums.maxFire, r.sums.maxCold, r.sums.maxLightning, r.sums.maxChaos, r.other.length]).toEqual([6, 3, 3, 1, 0]);
  });
  it('raises the cap, so resistance over the cap now counts', () => {
    const o = compareDefence({ character, item: parseItem(text('Rings', 'Gold Ring', ['+3% to Maximum Cold Resistance']), bases), bases, pack }).options[0];
    expect(o.resists.find((x) => x.type === 'cold')).toMatchObject({ now: 75, next: 78, overNow: 20, overNext: 17, max: 78 });
    expect([o.changed, o.lines[0].note]).toEqual([true, null]);
  });
});

describe('P11c skill levels', () => {
  it('counts attack levels for any weapon attack and melee levels for melee-only skills', () => {
    expect(levelGain(['+3 to Level of all Melee Skills', '+1 to Level of all Attack Skills'], data.skills[0])).toBe(4);
    expect(levelGain(['+3 to Level of all Melee Skills', '+1 to Level of all Attack Skills'], data.skills[1])).toBe(1);
    expect(levelGain(['+2 to Level of all Spell Skills'], data.skills[0])).toBe(0);
  });
  it('names the level and hit multiplier change in the verdict', () => {
    const c = cmp(build('Boneshatter', ['+1 to Level of all Melee Skills']), ['+3 to Level of all Melee Skills']);
    expect(c.verdict.text).toContain('Skill level: Boneshatter goes from level 19 to 21, so its hit multiplier goes from 280% to 300% (not in the weapon numbers above).');
    expect(c.lines.find((l) => l.line.includes('Level of all'))!.note).toBe('skill level: in the verdict when it applies');
    expect(cmp(build('Shred'), ['+3 to Level of all Melee Skills']).verdict.text).not.toContain('Skill level');
  });
});

describe('P11c ring pick and Dashboard key', () => {
  it('forgets the Ring 1 or Ring 2 pick when a new ring is pasted', () => {
    const a = parseItem(text('Rings', 'Gold Ring', ['+10 to Strength']), bases);
    const b = parseItem(text('Rings', 'Gold Ring', ['+10 to Strength']), bases);
    expect([ringPick({ item: a, n: 1 }, a), ringPick({ item: a, n: 1 }, b), ringPick(null, a)]).toEqual([1, null, null]);
  });
  it('pairs the price and build verdicts only for the same paste', () => {
    const a = parseItem(text('Rings', 'Gold Ring', ['+10 to Strength']), bases);
    const b = parseItem(text('Rings', 'Gold Ring', ['+12 to Strength']), bases);
    expect(itemKey(a)).toMatch(/^[0-9a-f]{8}$/);
    expect([itemKey(a) === itemKey(parseItem(text('Rings', 'Gold Ring', ['+10 to Strength']), bases)), itemKey(a) === itemKey(b)]).toEqual([true, false]);
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    saveLastVs(a, { tone: 'better', label: 'Better for your build', headline: 'Safer', text: '' }, s);
    const vs = loadLastVs(s)!;
    expect([vs.key, sameItem(vs, { key: itemKey(b) }), sameItem({}, {})]).toEqual([itemKey(a), false, false]);
    const last: LastItem = { schema: 1, savedAt: 't', name: 'Doom Grip', baseType: 'Gold Ring', rarity: 'rare', itemLevel: 81, verdict: 'check', headline: 'Rare.', price: '', key: itemKey(b) };
    const dash = (l: LastItem) => renderToStaticMarkup(createElement(LastItemBody, { last: l, onNavigate: () => undefined, vs }));
    expect(dash(last)).not.toContain('Better for your build');
    expect(dash({ ...last, key: itemKey(a) })).toContain('Better for your build');
  });
});
