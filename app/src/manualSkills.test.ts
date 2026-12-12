// SK1a: in-app skill and support picks, saved per character and merged onto the import.
import { describe, expect, it } from 'vitest';
import type { ActiveEntry, GemEntry, SupportEntry } from './gemDataLib';
import type { GearItem } from './gear';
import { activeChoices, addSetup, charKey, cleanManual, defaultLevel, loadManual, mergeManualSkills, onManualChange, removeSetup, saveManual, setLevel, setMain, supportChoices, toggleSupport } from './manualSkills';
import type { GemSet } from './offence/gemLoader';
import type { Offence } from './offence/skills';
import type { Character, Store } from './pobImport';

const skill = (name: string, types: string[]): ActiveEntry => ({ effect: name.split(' ').join('') + 'Player', name, types, castTime: 1, levels: {}, sets: [{ label: name, flags: [], stats: [] }] });
const sup = (name: string, requires: string[]): SupportEntry => ({ effect: 'Support' + name.split(' ').join('') + 'Player', name, family: name, requires, excludes: [], adds: [], stats: [], flags: [] });
const gem = (e: { effect: string; name: string }, support: boolean, tags: string[]): GemEntry => ({ id: 'G/' + e.name, name: e.name, effect: e.effect, support, gemType: '', tags, tier: 1, req: [0, 0, 0], maxLevel: 20, weapons: [] });
const SKILLS = [skill('Charged Slash', ['Attack', 'Melee']), skill('Sword Slash', ['Attack', 'Melee']), skill('Ice Nova', ['Spell', 'Area'])];
const SUPS = [sup('Heavy Swing', ['Melee']), sup('Spell Echo', ['Spell']), sup('Rage I', ['Attack'])];
const gems = [...SKILLS.map((s) => gem(s, false, ['attack', 'sword'])), ...SUPS.map((s) => gem(s, true, ['support']))];
const SET = { gems: { gems, supports: SUPS }, skills: { skills: SKILLS } } as unknown as GemSet;
const mem = (): Store => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const item = (slot: string, name: string): GearItem => ({ slot, name, base: name, rarity: 'RARE', quality: 0, itemLevel: 1, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: [{ text: 'Adds 1 to 2 Physical Damage' }] }) as unknown as GearItem;
const DUELIST = { schema: 1, source: 's', importedAt: 't', className: 'Duelist', ascendancy: '', level: 14, mainSkill: 'Thorns', gear: [item('Weapon 1', 'Corroded Longsword')] } as Character;
const THORNS = { ...DUELIST, offence: { main: 1, weaponSet: 1, groups: [{ name: 'Thorns', level: 1, supports: [], enabled: true, set1: true, set2: true, slot: 'Body Armour', source: null }], weapon: null, offhand: null, stats: {} } as Offence };

describe('SK1a manual skills', () => {
  it('cleans saved setups: names, levels, five supports, one main', () => {
    const c = cleanManual([{ skill: ' Charged Slash ', level: 99, supports: ['A', 'B', 'C', 'D', 'E', 'F', 'A'] }, { skill: 'Charged Slash' }, { skill: 'Sword Slash', level: 'x', main: true }, 5, null]);
    expect(c).toEqual([{ skill: 'Charged Slash', level: 40, supports: ['A', 'B', 'C', 'D', 'E'], main: false }, { skill: 'Sword Slash', level: 1, supports: [], main: true }]);
    expect(cleanManual([{ skill: 'Ice Nova' }])[0].main).toBe(true);
    expect(cleanManual('junk')).toEqual([]);
  });
  it('saves per class and ascendancy, tells listeners, and clears', () => {
    const store = mem();
    let calls = 0;
    const off = onManualChange(() => calls++);
    saveManual(DUELIST, [{ skill: 'Charged Slash', level: 5, supports: ['Heavy Swing'], main: true }], store);
    expect(charKey(DUELIST)).toBe('Duelist|');
    expect(loadManual({ className: 'Duelist', ascendancy: '' }, store)[0].supports).toEqual(['Heavy Swing']);
    expect(loadManual({ className: 'Witch', ascendancy: '' }, store)).toEqual([]);
    saveManual(DUELIST, [], store);
    expect(loadManual(DUELIST, store)).toEqual([]);
    off();
    saveManual(DUELIST, [], store);
    expect(calls).toBe(2);
    expect(loadManual(null, store)).toEqual([]);
  });
  it('merges picks first with the main skill on top and keeps imported groups', () => {
    const list = [{ skill: 'Sword Slash', level: 3, supports: [], main: false }, { skill: 'Charged Slash', level: 4, supports: ['Heavy Swing', 'Rage I'], main: true }];
    const m = mergeManualSkills(THORNS, list);
    expect(m.mainSkill).toBe('Charged Slash');
    expect(m.offence!.main).toBe(1);
    expect(m.offence!.groups.map((g) => g.name)).toEqual(['Charged Slash', 'Sword Slash', 'Thorns']);
    expect(m.offence!.groups[0]).toMatchObject({ supports: ['Heavy Swing', 'Rage I'], level: 4, enabled: true, source: 'manual' });
    expect(mergeManualSkills(THORNS, [])).toBe(THORNS);
    const bare = mergeManualSkills(DUELIST, list);
    expect(bare.offence!.weapon).toMatchObject({ name: 'Corroded Longsword', lines: ['Adds 1 to 2 Physical Damage'] });
    expect(bare.offence!.groups.length).toBe(2);
  });
  it('offers skill gems by name or tag and fitting supports first', () => {
    expect(activeChoices(SET, 'charged').map((g) => g.name)).toEqual(['Charged Slash']);
    expect(activeChoices(SET, 'sword').length).toBe(3);
    expect(activeChoices(null)).toEqual([]);
    const s = supportChoices(SET, 'Charged Slash', ['Rage I']);
    expect(s.map((x) => [x.name, x.fits])).toEqual([['Heavy Swing', true], ['Spell Echo', false]]);
    expect(supportChoices(SET, 'Charged Slash', [], 'echo').map((x) => x.name)).toEqual(['Spell Echo']);
  });
  it('edits the list: add, level, main, supports up to five, remove', () => {
    let l = addSetup([], 'Charged Slash', defaultLevel(14));
    expect(l[0]).toEqual({ skill: 'Charged Slash', level: 5, supports: [], main: true });
    l = addSetup(l, 'Sword Slash', 1);
    l = setMain(setLevel(l, 'Sword Slash', 7), 'Sword Slash');
    expect(l.map((m) => [m.level, m.main])).toEqual([[5, false], [7, true]]);
    for (const s of ['A', 'B', 'C', 'D', 'E', 'F']) l = toggleSupport(l, 'Charged Slash', s);
    expect(l[0].supports).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(toggleSupport(l, 'Charged Slash', 'A')[0].supports).toEqual(['B', 'C', 'D', 'E']);
    expect(removeSetup(l, 'Sword Slash')).toEqual([{ ...l[0], main: true }]);
  });
});
